/**
 * Núcleo da busca do site.
 *
 * Módulo ESM puro (com JSDoc no lugar de TypeScript) porque o mesmo código roda
 * em dois lugares: no Node, durante o `prebuild`, para gerar o índice; e no
 * navegador, para transformar a consulta em vetor e ranquear os trechos. Não há
 * dependência de runtime aqui — só `btoa`/`atob`, que existem nos dois.
 *
 * Pipeline do índice:
 *
 * 1. `chunksFromMarkdown` corta cada página em trechos de seção (`##`/`###`),
 *    com a âncora que o site já usa nos títulos.
 * 2. `buildIndex` monta TF-IDF (com radical de 5 letras) e reduz a matriz de
 *    termos por uma SVD truncada por iteração simultânea: o resultado é um
 *    espaço de 64 dimensões onde "instalar" e "instalação" ficam perto sem
 *    compartilhar token.
 * 3. `encodeIndex` quantiza tudo em int8 + base64, que é o que vai para
 *    `public/search/index.<locale>.json`.
 *
 * `rankQuery` faz o caminho de volta: consulta → TF-IDF → projeção → cosseno.
 * Nenhuma consulta sai do navegador, o que mantém a busca útil offline e sem
 * chave de API.
 */

export const INDEX_VERSION = 1;

/** Dimensões do espaço semântico. 64 cabe em int8 e gzipa bem. */
export const DIMENSIONS = 64;

/** Teto de termos no vocabulário: limita o tamanho da matriz de projeção. */
export const VOCAB_LIMIT = 1200;

/** Trecho maior que isso é truncado: o texto existe para o resumo do resultado. */
export const MAX_CHUNK_CHARS = 420;

/** Trecho menor que isso é ruído (só um título, uma nota de uma linha). */
export const MIN_CHUNK_CHARS = 40;

const MAX_TERMS_PER_CHUNK = 40;
const SVD_ITERATIONS = 8;

const CJK = /[\u3400-\u9fff\uf900-\ufaff]/;

/**
 * Palavras vazias por idioma, já sem acento (o `normalize` roda antes).
 * Lista curta de propósito: o IDF do índice já rebaixa o que aparece em tudo,
 * e uma lista longa come termos técnicos que o acervo usa como assunto.
 */
const STOPWORDS = {
  en: new Set(
    (
      'a an and are as at be been but by can do does for from had has have how i if in into is it its ' +
      'not of on or our so than that the their them then there these they this to was we were what ' +
      'when where which who why will with you your'
    ).split(' '),
  ),
  'pt-BR': new Set(
    (
      'a ao aos aquela aquele as ate bem com como da das de do dos e ela ele em entre era essa esse ' +
      'esta este eu foi ha isso isto ja mais mas me mesmo meu na nao nas nem no nos o os ou para pela ' +
      'pelo por porque qual que quem sao se sem ser seu sua tambem tem tu um uma voce'
    ).split(' '),
  ),
  'zh-CN': new Set('的 了 和 是 在 我 有 就 不 人 都 一 上 也 很 到 说 要 去 你 会 着 看 好 这 那'.split(' ')),
};

/** Texto comparável: minúsculo e sem acento ("Introdução" = "introducao"). */
export function normalize(value) {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

/**
 * Âncora de um título — a MESMA regra de `src/lib/docsMarkdown.ts`, porque o
 * resultado da busca leva direto para `#ancora` na página renderizada.
 */
export function headingId(value) {
  return value
    .replace(/[`*_[\]]/g, '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Radical barato: derruba sufixos comuns de português e inglês sem dicionário.
 *
 * `model`/`models`, `install`/`installing`/`installation` e `configurar`/
 * `configuração` caem no mesmo radical. Abaixo de 6 letras não mexe: cortar
 * "api" ou "gui" perderia o termo inteiro.
 */
export function stem(token) {
  return token.length < 6 ? token : token.slice(0, 5);
}

/**
 * Palavras do texto, normalizadas e com radical, para o índice e a consulta.
 *
 * Em chinês a "palavra" é o próprio trecho: sem separador, o `split` devolveria
 * a frase inteira. Por isso cada ideograma vira um termo e cada par vizinho
 * também (bigrama), que é o mínimo para "安装" casar com "安装包".
 */
export function tokenize(value, locale) {
  const stopwords = STOPWORDS[locale] ?? STOPWORDS.en;
  const out = [];

  for (const word of normalize(value).split(/[^\p{L}\p{N}]+/u)) {
    if (!word) continue;

    if (CJK.test(word)) {
      const chars = Array.from(word);
      for (let index = 0; index < chars.length; index += 1) {
        const char = chars[index];
        if (char && !stopwords.has(char)) out.push(char);
        const next = chars[index + 1];
        if (char && next) out.push(char + next);
      }
      continue;
    }

    if (word.length < 2 || stopwords.has(word)) continue;
    out.push(stem(word));
  }

  return out;
}

/** Remove o frontmatter do Markdown e devolve só o corpo. */
export function stripFrontmatter(source) {
  const match = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/.exec(source);
  return match ? source.slice(match[0].length) : source;
}

/** Achata a marcação inline em texto: links viram o rótulo, `**` e `` ` `` somem. */
function cleanInline(value) {
  return value
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(^|\W)[*_]([^*_]+)[*_](?=\W|$)/g, '$1$2')
    .replace(/<[^>]+>/g, ' ')
    // Sobras de cerca aninhada (`` `x` ``) e de ênfase quebrada: num índice de
    // busca o marcador só atrapalha o resumo do resultado.
    .replace(/[`*]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Corta uma página em trechos pesquisáveis.
 *
 * Cada `##`/`###` abre um trecho, com a âncora correspondente; o texto antes do
 * primeiro título vira um trecho "de abertura" sem âncora. Cercas de código e
 * diretivas `:::` (que só existem para o site preencher) ficam de fora: são
 * longas, ruidosas e o leitor as encontra pelo título da seção.
 *
 * @param {string} source Markdown da página.
 * @param {{ slug: string; title: string; group?: string }} meta
 * @returns {{ anchor: string; heading: string; text: string }[]}
 */
export function chunksFromMarkdown(source, meta) {
  const lines = stripFrontmatter(source).split(/\r?\n/);
  const chunks = [];
  const usedIds = new Set();

  let heading = meta.title;
  let anchor = '';
  let parts = [];
  let inFence = false;
  let inDirective = false;

  const flush = () => {
    const text = cleanInline(parts.join(' '));
    if (text.length >= MIN_CHUNK_CHARS) {
      chunks.push({ anchor, heading, text: text.slice(0, MAX_CHUNK_CHARS) });
    }
    parts = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();

    if (/^```/.test(trimmed)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    if (/^:::\s*$/.test(trimmed)) {
      inDirective = false;
      continue;
    }
    if (/^:::[a-z][a-z0-9-]*/.test(trimmed)) {
      inDirective = true;
      continue;
    }
    if (inDirective) continue;

    if (!trimmed) continue;

    const headingMatch = /^(#{2,3})\s+(.*)$/.exec(trimmed);
    if (headingMatch) {
      flush();
      const text = (headingMatch[2] ?? '').trim();
      const base = headingId(text);
      let id = base;
      let suffix = 2;
      while (usedIds.has(id)) {
        id = `${base}-${suffix}`;
        suffix += 1;
      }
      usedIds.add(id);
      heading = text;
      anchor = id;
      continue;
    }

    // `#` é o título da página (já vem do frontmatter) e `####` fica no trecho.
    if (/^#\s+/.test(trimmed)) continue;

    if (trimmed.startsWith('|')) {
      if (/^\|?[\s:|-]+\|?$/.test(trimmed)) continue;
      parts.push(trimmed.replace(/\|/g, ' '));
      continue;
    }

    parts.push(trimmed.replace(/^[-*]\s+/, '').replace(/^\d+\.\s+/, ''));
  }

  flush();
  return chunks;
}

/** PRNG determinístico: o índice precisa sair idêntico em toda máquina. */
function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function seedFor(locale) {
  let hash = 2166136261;
  for (let index = 0; index < locale.length; index += 1) {
    hash ^= locale.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

const toBase64 = (bytes) => {
  let binary = '';
  const step = 0x8000;
  for (let index = 0; index < bytes.length; index += step) {
    binary += String.fromCharCode(...bytes.subarray(index, index + step));
  }
  return btoa(binary);
};

const fromBase64 = (value) => new Int8Array(Uint8Array.from(atob(value), (char) => char.charCodeAt(0)).buffer);

/** Multiplica a matriz esparsa de trechos (linhas por termo) por uma densa. */
function multiplyRows(rows, matrix, vocabularySize, dimensions) {
  const out = new Float64Array(rows.length * dimensions);

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const base = index * dimensions;
    for (const [term, weight] of row) {
      const offset = term * dimensions;
      for (let dimension = 0; dimension < dimensions; dimension += 1) {
        out[base + dimension] += weight * matrix[offset + dimension];
      }
    }
  }

  return out;
}

/** `rowsᵀ · dense` — leva o espaço dos trechos de volta ao espaço do vocabulário. */
function multiplyTransposed(rows, dense, vocabularySize, dimensions) {
  const out = new Float64Array(vocabularySize * dimensions);

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const base = index * dimensions;
    for (const [term, weight] of row) {
      const offset = term * dimensions;
      for (let dimension = 0; dimension < dimensions; dimension += 1) {
        out[offset + dimension] += weight * dense[base + dimension];
      }
    }
  }

  return out;
}

/** Gram-Schmidt nas colunas: mantém a iteração simultânea ortogonal. */
function orthonormalize(matrix, rows, dimensions) {
  for (let column = 0; column < dimensions; column += 1) {
    for (let previous = 0; previous < column; previous += 1) {
      let dot = 0;
      for (let row = 0; row < rows; row += 1) {
        dot += matrix[row * dimensions + column] * matrix[row * dimensions + previous];
      }
      for (let row = 0; row < rows; row += 1) {
        matrix[row * dimensions + column] -= dot * matrix[row * dimensions + previous];
      }
    }

    let norm = 0;
    for (let row = 0; row < rows; row += 1) {
      const value = matrix[row * dimensions + column];
      norm += value * value;
    }
    norm = Math.sqrt(norm) || 1;

    for (let row = 0; row < rows; row += 1) {
      matrix[row * dimensions + column] /= norm;
    }
  }
}

/**
 * Monta o índice de um idioma a partir dos trechos já extraídos.
 *
 * @param {{ slug: string; title: string; group?: string; anchor: string; heading: string; text: string }[]} chunks
 * @param {string} locale
 */
export function buildIndex(chunks, locale) {
  const counts = chunks.map((chunk) => {
    const map = new Map();
    // O título da seção entra duas vezes: um trecho cuja seção é "Instalação"
    // deve ganhar de outro que só cita a palavra no meio do parágrafo.
    const tokens = [
      ...tokenize(chunk.heading, locale),
      ...tokenize(chunk.heading, locale),
      ...tokenize(chunk.text, locale),
    ];

    for (const token of tokens) map.set(token, (map.get(token) ?? 0) + 1);
    return map;
  });

  const total = chunks.length || 1;
  const documentFrequency = new Map();
  for (const map of counts) {
    for (const term of map.keys()) {
      documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1);
    }
  }

  const vocabulary = [...documentFrequency.entries()]
    .sort((left, right) => {
      const leftScore = left[1] * Math.log(1 + total / left[1]);
      const rightScore = right[1] * Math.log(1 + total / right[1]);
      return rightScore - leftScore || left[0].localeCompare(right[0]);
    })
    .slice(0, VOCAB_LIMIT)
    .map(([term]) => term);

  const termIndex = new Map(vocabulary.map((term, index) => [term, index]));
  const idf = vocabulary.map((term) =>
    Math.round(Math.log(1 + total / (documentFrequency.get(term) ?? 1)) * 10000) / 10000,
  );

  /** @type {Map<number, number>[]} */
  const rows = counts.map((map) => {
    const row = new Map();
    for (const [term, frequency] of map) {
      const index = termIndex.get(term);
      if (index === undefined) continue;
      row.set(index, (1 + Math.log(frequency)) * (idf[index] ?? 0));
    }

    // Só os termos mais fortes da linha: representa o trecho e mantém a SVD barata.
    const kept = [...row.entries()].sort((left, right) => right[1] - left[1]).slice(0, MAX_TERMS_PER_CHUNK);
    const keptRow = new Map(kept);
    let norm = 0;
    for (const weight of keptRow.values()) norm += weight * weight;
    norm = Math.sqrt(norm) || 1;

    for (const [term, weight] of keptRow) keptRow.set(term, weight / norm);
    return keptRow;
  });

  const vocabularySize = vocabulary.length || 1;
  const random = seededRandom(seedFor(locale));
  const projection = new Float64Array(vocabularySize * DIMENSIONS);
  for (let index = 0; index < projection.length; index += 1) {
    projection[index] = random() * 2 - 1;
  }

  for (let iteration = 0; iteration < SVD_ITERATIONS; iteration += 1) {
    const chunkSpace = multiplyRows(rows, projection, vocabularySize, DIMENSIONS);
    const next = multiplyTransposed(rows, chunkSpace, vocabularySize, DIMENSIONS);
    orthonormalize(next, vocabularySize, DIMENSIONS);
    projection.set(next);
  }

  const chunkSpace = multiplyRows(rows, projection, vocabularySize, DIMENSIONS);
  let maxProjection = 0;
  for (const value of projection) maxProjection = Math.max(maxProjection, Math.abs(value));
  const projectionScale = maxProjection || 1;

  const quantize = (value, scale) => Math.max(-127, Math.min(127, Math.round((value / scale) * 127)));
  const projectionBytes = new Uint8Array(projection.length);
  for (let index = 0; index < projection.length; index += 1) {
    projectionBytes[index] = quantize(projection[index], projectionScale) & 0xff;
  }

  return {
    version: INDEX_VERSION,
    locale,
    dimensions: DIMENSIONS,
    vocab: vocabulary,
    idf,
    projectionScale,
    projection: toBase64(projectionBytes),
    chunks: chunks.map((chunk, index) => {
      const base = index * DIMENSIONS;
      let norm = 0;
      for (let dimension = 0; dimension < DIMENSIONS; dimension += 1) {
        norm += (chunkSpace[base + dimension] ?? 0) ** 2;
      }
      norm = Math.sqrt(norm) || 1;

      const bytes = new Uint8Array(DIMENSIONS);
      for (let dimension = 0; dimension < DIMENSIONS; dimension += 1) {
        bytes[dimension] = Math.round(((chunkSpace[base + dimension] ?? 0) / norm) * 127) & 0xff;
      }

      return {
        slug: chunk.slug,
        anchor: chunk.anchor,
        title: chunk.title,
        heading: chunk.heading,
        group: chunk.group ?? '',
        text: chunk.text,
        vector: toBase64(bytes),
      };
    }),
  };
}

/** Volta do JSON publicado para as estruturas com que o ranking trabalha. */
export function decodeIndex(json) {
  return {
    version: json.version,
    locale: json.locale,
    dimensions: json.dimensions,
    idf: json.idf,
    termIndex: new Map(json.vocab.map((term, index) => [term, index])),
    vocab: json.vocab,
    projectionScale: json.projectionScale,
    projection: fromBase64(json.projection),
    chunks: json.chunks.map((chunk) => ({
      slug: chunk.slug,
      anchor: chunk.anchor,
      title: chunk.title,
      heading: chunk.heading,
      group: chunk.group,
      text: chunk.text,
      vector: fromBase64(chunk.vector),
    })),
  };
}

/**
 * Termo do vocabulário mais próximo: exato e, se faltar, por prefixo de 4.
 * Sem isto, uma palavra fora do vocabulário (nome próprio, versão, sigla)
 * simplesmente não pontuaria e a consulta inteira poderia zerar.
 */
function findTerm(index, term) {
  const exact = index.termIndex.get(term);
  if (exact !== undefined) return exact;
  if (term.length < 4) return undefined;

  const prefix = term.slice(0, 4);
  for (let candidate = 0; candidate < index.vocab.length; candidate += 1) {
    if ((index.vocab[candidate] ?? '').startsWith(prefix)) return candidate;
  }
  return undefined;
}

/**
 * Fração dos termos da consulta que existem no vocabulário do índice.
 *
 * Serve para separar "pergunta sobre outro assunto" de "pergunta que o acervo
 * cobre com outras palavras": o espaço semântico sempre devolve alguma
 * similaridade, então a decisão de não responder precisa de um sinal lexical.
 * Zero significa que nenhum termo da consulta aparece em página nenhuma.
 */
export function vocabularyCoverage(index, query, locale) {
  const terms = tokenize(query, locale);
  if (terms.length === 0) return 0;

  const matches = terms.filter((term) => index.termIndex.has(term)).length;
  return matches / terms.length;
}

/**
 * Ranqueia os trechos para uma consulta.
 *
 * @param {ReturnType<typeof decodeIndex>} index
 * @param {string} query
 * @param {string} locale
 * @param {number} [limit]
 */
export function rankQuery(index, query, locale, limit = 8) {
  const terms = tokenize(query, locale).slice(0, 16);
  if (terms.length === 0) return [];

  const weights = new Map();
  for (const term of terms) {
    const position = findTerm(index, term);
    if (position === undefined) continue;
    weights.set(position, (weights.get(position) ?? 0) + 1);
  }
  if (weights.size === 0) return [];

  let norm = 0;
  for (const [term, frequency] of weights) {
    const weight = (1 + Math.log(frequency)) * (index.idf[term] ?? 0);
    weights.set(term, weight);
    norm += weight * weight;
  }
  norm = Math.sqrt(norm) || 1;

  const projected = new Float64Array(index.dimensions);
  for (const [term, weight] of weights) {
    const offset = term * index.dimensions;
    const scaled = weight / norm / index.projectionScale;
    for (let dimension = 0; dimension < index.dimensions; dimension += 1) {
      projected[dimension] += scaled * (index.projection[offset + dimension] ?? 0);
    }
  }

  let projectedNorm = 0;
  for (const value of projected) projectedNorm += value * value;
  projectedNorm = Math.sqrt(projectedNorm);
  if (!projectedNorm) return [];

  const queryWords = terms.map((term) => term.slice(0, Math.min(5, term.length)));

  return index.chunks
    .map((chunk, position) => {
      let dot = 0;
      for (let dimension = 0; dimension < index.dimensions; dimension += 1) {
        dot += (projected[dimension] ?? 0) * ((chunk.vector[dimension] ?? 0) / 127);
      }
      const similarity = dot / projectedNorm;

      // Bônus de termo literal: cosseno no espaço reduzido erra siglas e nomes.
      const text = normalize(`${chunk.heading} ${chunk.text}`);
      let bonus = 0;
      for (const word of queryWords) {
        if (word.length >= 3 && text.includes(word)) bonus += 0.03;
      }

      return { position, score: similarity + Math.min(bonus, 0.12) };
    })
    .filter((hit) => hit.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, limit);
}

/** Resumo curto com o primeiro termo da consulta no meio. */
export function snippet(text, query, width = 150) {
  const lower = text.toLowerCase();
  const words = query
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length >= 3);

  let at = -1;
  for (const word of words) {
    const position = lower.indexOf(word);
    if (position >= 0 && (at < 0 || position < at)) at = position;
  }

  if (at < 0) {
    return text.length > width ? `${text.slice(0, width).trim()}…` : text;
  }

  const start = Math.max(0, at - 40);
  const fragment = text.slice(start, start + width).trim();
  return `${start > 0 ? '…' : ''}${fragment}${start + width < text.length ? '…' : ''}`;
}
