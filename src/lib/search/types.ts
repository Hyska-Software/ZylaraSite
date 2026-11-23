/**
 * Contrato JSON da busca, compartilhado por build, servidor e navegador.
 *
 * Os tipos descrevem exatamente o que `scripts/build-search-index.mjs` publica
 * em `public/search/`: o catálogo (leve, para os resultados instantâneos) e o
 * índice vetorial (pesado, baixado só quando a pessoa consulta de verdade).
 */

/** Trecho publicado no índice: texto curto + vetor quantizado em base64. */
export type SearchChunkJson = {
  slug: string;
  /** Âncora do título da seção (`''` no trecho de abertura). */
  anchor: string;
  /** Título da página, para agrupar resultados da mesma página. */
  title: string;
  /** Título da seção dentro da página. */
  heading: string;
  /** Seção do `nav.json` a que a página pertence. */
  group: string;
  text: string;
  vector: string;
};

export type SearchIndexJson = {
  version: number;
  locale: string;
  dimensions: number;
  vocab: string[];
  idf: number[];
  projectionScale: number;
  projection: string;
  chunks: SearchChunkJson[];
};

/** Entrada do catálogo: o suficiente para um resultado aparecer sem baixar o índice. */
export type SearchCatalogEntry = {
  href: string;
  title: string;
  summary: string;
  group: string;
};

export type SearchCatalogJson = {
  version: number;
  locale: string;
  docs: SearchCatalogEntry[];
  site: SearchCatalogEntry[];
};

/** Resultado já pronto para a lista da paleta. */
export type SearchHit = {
  href: string;
  title: string;
  /** Título da seção; ausente quando o resultado é a página inteira. */
  heading?: string;
  summary: string;
  group: string;
  kind: 'docs' | 'site';
};

/** Fonte citada por uma resposta gerada. */
export type AnswerCitation = {
  /** Índice usado no texto (`[1]`). */
  n: number;
  href: string;
  title: string;
  heading: string;
};

/** Eventos do stream de `/api/search/answer` (SSE, `data:` com JSON). */
export type AnswerEvent =
  | { type: 'meta'; model: string; citations: AnswerCitation[] }
  | { type: 'delta'; text: string }
  | { type: 'done'; reason: string }
  | { type: 'error'; code: 'rate_limited' | 'unconfigured' | 'upstream' | 'bad_request' }
  | { type: 'insufficient'; suggestions: string[] };
