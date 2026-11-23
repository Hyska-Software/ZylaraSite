/**
 * Busca local do navegador.
 *
 * Duas camadas, nesta ordem:
 *
 * 1. **Catálogo** (leve): casa a consulta com título, resumo e grupo de cada
 *    página. É o comportamento da busca antiga, mantido como piso — aparece
 *    antes do índice terminar de baixar e continua funcionando se ele falhar.
 * 2. **Índice vetorial** (pesado): ranqueia trechos de seção pelo espaço
 *    semântico gerado no build.
 *
 * As duas listas são fundidas por *reciprocal rank fusion*: quem aparece bem nas
 * duas sobe; quem só existe em uma entra atrás. Nada sai da máquina.
 */

import type { Locale } from '@/i18n/routing';
import { decodeIndex, normalize, rankQuery, snippet, tokenize } from '@/lib/search/core.mjs';
import type { SearchCatalogJson, SearchHit, SearchIndexJson } from '@/lib/search/types';

type DecodedIndex = ReturnType<typeof decodeIndex>;

const INDEX_VERSION = 1;
const RRF_K = 60;
const MAX_PER_PAGE = 2;

const catalogCache = new Map<string, Promise<SearchCatalogJson | null>>();
const indexCache = new Map<string, Promise<DecodedIndex | null>>();

async function fetchJson<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(path, { cache: 'force-cache' });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    // Offline, bloqueado por extensão, índice ainda não publicado: a busca cai
    // para a camada lexical em vez de mostrar erro.
    return null;
  }
}

export function loadCatalog(locale: Locale): Promise<SearchCatalogJson | null> {
  const cached = catalogCache.get(locale);
  if (cached) return cached;

  const pending = fetchJson<SearchCatalogJson>(`/search/catalog.${locale}.json`).then((catalog) =>
    catalog && catalog.version === INDEX_VERSION ? catalog : null,
  );
  catalogCache.set(locale, pending);
  return pending;
}

export function loadIndex(locale: Locale): Promise<DecodedIndex | null> {
  const cached = indexCache.get(locale);
  if (cached) return cached;

  const pending = fetchJson<SearchIndexJson>(`/search/index.${locale}.json`).then((index) => {
    if (!index || index.version !== INDEX_VERSION) return null;
    try {
      return decodeIndex(index);
    } catch {
      return null;
    }
  });
  indexCache.set(locale, pending);
  return pending;
}

/** Caminho final de um trecho: documentação (`/docs/<slug>`) ou página do site. */
function hrefOf(slug: string, anchor: string): string {
  if (slug.startsWith('/')) return slug;
  const path = slug ? `/docs/${slug}` : '/docs';
  return anchor ? `${path}#${anchor}` : path;
}

/** Resultados por título/resumo — instantâneos, sem depender do índice. */
export async function searchLexical(query: string, locale: Locale): Promise<SearchHit[]> {
  const tokens = tokenize(query, locale);
  if (tokens.length === 0) return [];

  const catalog = await loadCatalog(locale);
  if (!catalog) return [];

  const scored: { hit: SearchHit; score: number }[] = [];

  for (const entry of [...catalog.docs, ...catalog.site]) {
    const title = normalize(entry.title);
    const summary = normalize(entry.summary);
    const group = normalize(entry.group);

    let score = 0;
    for (const token of tokens) {
      if (title.includes(token)) score += 3;
      else if (summary.includes(token)) score += 1.5;
      else if (group.includes(token)) score += 0.5;
    }

    if (score === 0) continue;

    scored.push({
      score,
      hit: {
        href: entry.href,
        title: entry.title,
        summary: entry.summary,
        group: entry.group,
        kind: entry.href.startsWith('/docs') ? 'docs' : 'site',
      },
    });
  }

  return scored.sort((left, right) => right.score - left.score).map((entry) => entry.hit);
}

/** Resultados por trecho: só depois que o índice chega (uma requisição). */
export async function searchSemantic(
  query: string,
  locale: Locale,
  limit = 12,
): Promise<SearchHit[]> {
  const index = await loadIndex(locale);
  if (!index) return [];

  const perPage = new Map<string, number>();
  const hits: SearchHit[] = [];

  for (const ranked of rankQuery(index, query, locale, limit * 2)) {
    const chunk = index.chunks[ranked.position];
    if (!chunk) continue;

    const seen = perPage.get(chunk.slug) ?? 0;
    if (seen >= MAX_PER_PAGE) continue;
    perPage.set(chunk.slug, seen + 1);

    const heading = chunk.heading && chunk.heading !== chunk.title ? chunk.heading : undefined;

    hits.push({
      href: hrefOf(chunk.slug, chunk.anchor),
      title: chunk.title,
      ...(heading ? { heading } : {}),
      summary: snippet(chunk.text, query),
      group: chunk.group,
      kind: chunk.slug.startsWith('/') ? 'site' : 'docs',
    });

    if (hits.length >= limit) break;
  }

  return hits;
}

/** Funde as duas listas por posição recíproca, sem repetir destino. */
export function mergeHits(
  lexical: readonly SearchHit[],
  semantic: readonly SearchHit[],
  limit = 12,
): SearchHit[] {
  const merged = new Map<string, { hit: SearchHit; score: number }>();

  const add = (hit: SearchHit, rank: number) => {
    const key = hit.href;
    const current = merged.get(key);
    const score = 1 / (RRF_K + rank);
    if (current) {
      current.score += score;
      // O trecho semântico traz o resumo da seção: prefira-o ao resumo da página.
      if (hit.summary.length > current.hit.summary.length) current.hit = { ...current.hit, ...hit };
      return;
    }
    merged.set(key, { hit, score });
  };

  lexical.forEach((hit, rank) => add(hit, rank));
  semantic.forEach((hit, rank) => add(hit, rank));

  return [...merged.values()]
    .sort((left, right) => right.score - left.score)
    .slice(0, limit)
    .map((entry) => entry.hit);
}
