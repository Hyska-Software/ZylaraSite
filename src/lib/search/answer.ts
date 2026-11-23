import 'server-only';

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Locale } from '@/i18n/routing';
import { decodeIndex, rankQuery, vocabularyCoverage } from '@/lib/search/core.mjs';
import type { AnswerCitation, AnswerEvent } from '@/lib/search/types';
import type { AnswerConfig } from '@/lib/search/config';

/**
 * Recuperação e geração das respostas com IA.
 *
 * A recuperação usa **o mesmo índice** que o navegador baixa: a consulta vira
 * vetor com `rankQuery` e os trechos saem ordenados por similaridade. Assim não
 * existe um segundo índice para manter em sincronia, e o que a resposta cita é
 * exatamente o que a busca mostra.
 *
 * O modelo é instruído a responder só com os trechos, citando `[n]`. A resposta
 * chega em stream para a pessoa ver o texto aparecendo e poder parar no meio.
 */

const EXCERPT_LIMIT = 620;
const RETRIEVE_LIMIT = 6;
const MIN_SCORE = 0.2;
const MAX_QUERY_CHARS = 200;

type LoadedIndex = ReturnType<typeof decodeIndex>;

const indexes = new Map<string, LoadedIndex | null>();

/** Lê `public/search/index.<locale>.json` (gerado no build) e decodifica uma vez. */
export function loadIndexFromDisk(locale: Locale): LoadedIndex | null {
  const cached = indexes.get(locale);
  if (cached !== undefined) return cached;

  try {
    const file = join(process.cwd(), 'public', 'search', `index.${locale}.json`);
    const decoded = decodeIndex(JSON.parse(readFileSync(file, 'utf8')));
    indexes.set(locale, decoded);
    return decoded;
  } catch (error) {
    console.warn(
      `[search] índice de ${locale} indisponível (${String(error)}); rode \`npm run prebuild\`.`,
    );
    indexes.set(locale, null);
    return null;
  }
}

export type RetrievedChunk = {
  href: string;
  title: string;
  heading: string;
  text: string;
};

function hrefOf(slug: string, anchor: string): string {
  if (slug.startsWith('/')) return slug;
  const path = slug ? `/docs/${slug}` : '/docs';
  return anchor ? `${path}#${anchor}` : path;
}

/** Trechos mais próximos da consulta, um por destino. */
export function retrieve(locale: Locale, query: string, limit = RETRIEVE_LIMIT): RetrievedChunk[] {
  const index = loadIndexFromDisk(locale);
  if (!index) return [];

  // Nenhum termo da pergunta existe em página nenhuma: é outro assunto, não uma
  // pergunta mal formulada. O modelo não é chamado.
  if (vocabularyCoverage(index, query, locale) === 0) return [];

  const seen = new Set<string>();
  const chunks: RetrievedChunk[] = [];

  for (const ranked of rankQuery(index, query.slice(0, MAX_QUERY_CHARS), locale, limit * 3)) {
    if (ranked.score < MIN_SCORE) break;

    const chunk = index.chunks[ranked.position];
    if (!chunk) continue;

    const href = hrefOf(chunk.slug, chunk.anchor);
    if (seen.has(href)) continue;
    seen.add(href);

    chunks.push({
      href,
      title: chunk.title,
      heading: chunk.heading,
      text: chunk.text,
    });

    if (chunks.length >= limit) break;
  }

  return chunks;
}

export function citationsFor(chunks: readonly RetrievedChunk[]): AnswerCitation[] {
  return chunks.map((chunk, index) => ({
    n: index + 1,
    href: chunk.href,
    title: chunk.title,
    heading: chunk.heading,
  }));
}

/** Sugestões para quando a pergunta não tem base na documentação. */
export function suggestions(locale: Locale): string[] {
  const index = loadIndexFromDisk(locale);
  if (!index) return [];

  const titles: string[] = [];
  for (const chunk of index.chunks) {
    if (!titles.includes(chunk.title)) titles.push(chunk.title);
    if (titles.length === 3) break;
  }
  return titles;
}

const SYSTEM_PROMPTS: Record<Locale, string> = {
  en: [
    'You answer questions about Zylara, a local-first AI desktop app, using ONLY the numbered excerpts provided.',
    'Rules: answer in English; at most 6 short sentences; no Markdown and no lists;',
    'end the sentences that use an excerpt with its number in square brackets, like [2];',
    'if the excerpts do not answer the question, say so in one sentence and stop.',
  ].join(' '),
  'pt-BR': [
    'Você responde dúvidas sobre o Zylara, um app de IA local-first para desktop, usando SOMENTE os trechos numerados fornecidos.',
    'Regras: responda em português do Brasil; no máximo 6 frases curtas; sem Markdown e sem listas;',
    'termine com o número do trecho entre colchetes, como [2], nas frases que usam a fonte;',
    'se os trechos não responderem, diga isso em uma frase e pare.',
  ].join(' '),
  'zh-CN': [
    '你根据提供的编号片段回答关于 Zylara（本地优先的 AI 桌面应用）的问题，只能使用这些片段。',
    '规则：用简体中文回答；最多 6 个短句；不要 Markdown，不要列表；',
    '使用某个片段的句子末尾加上方括号编号，例如 [2]；',
    '如果片段无法回答，用一句话说明并停止。',
  ].join(' '),
};

type Message = { role: 'system' | 'user'; content: string };

export function buildMessages(
  locale: Locale,
  query: string,
  chunks: readonly RetrievedChunk[],
): Message[] {
  const excerpts = chunks
    .map((chunk, index) => {
      const where = chunk.heading && chunk.heading !== chunk.title ? ` › ${chunk.heading}` : '';
      return `[${index + 1}] ${chunk.title}${where}\n${chunk.text.slice(0, EXCERPT_LIMIT)}`;
    })
    .join('\n\n');

  return [
    { role: 'system', content: SYSTEM_PROMPTS[locale] },
    { role: 'user', content: `Excerpts:\n\n${excerpts}\n\nQuestion: ${query}` },
  ];
}

/**
 * Consome o stream do provedor e devolve eventos da nossa API.
 *
 * O provedor fala SSE com `choices[0].delta.content`; aqui isso é traduzido para
 * os eventos de `AnswerEvent` que o componente do site entende. Linha parcial é
 * bufferizada: chunk de rede pode cortar o JSON no meio.
 */
export async function* answerEvents(options: {
  config: AnswerConfig;
  messages: Message[];
  citations: AnswerCitation[];
  locale: Locale;
  query: string;
  signal: AbortSignal;
}): AsyncGenerator<AnswerEvent> {
  const { config, messages, citations, signal } = options;

  yield { type: 'meta', model: config.model, citations };

  let upstream: Response;
  try {
    upstream = await fetch(`${config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        stream: true,
        temperature: 0.2,
        max_tokens: 600,
        messages,
      }),
      signal,
    });
  } catch {
    yield { type: 'error', code: 'upstream' };
    return;
  }

  if (!upstream.ok || !upstream.body) {
    console.warn(`[search] provedor de IA respondeu ${upstream.status}`);
    yield { type: 'error', code: 'upstream' };
    return;
  }

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;

        const payload = trimmed.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;

        try {
          const parsed = JSON.parse(payload) as {
            choices?: { delta?: { content?: unknown } }[];
          };
          const delta = parsed.choices?.[0]?.delta?.content;
          if (typeof delta === 'string' && delta) yield { type: 'delta', text: delta };
        } catch {
          // Linha incompleta ou evento que não é conteúdo: segue o stream.
        }
      }
    }
  } catch {
    if (!signal.aborted) yield { type: 'error', code: 'upstream' };
    return;
  }

  yield { type: 'done', reason: signal.aborted ? 'aborted' : 'stop' };
}
