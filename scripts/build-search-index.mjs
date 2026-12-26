#!/usr/bin/env node
/**
 * Gera o índice da busca do site em `public/search/`.
 *
 * O site é pré-renderizado, então o índice nasce no build: cada idioma publicado
 * em `messages/` ganha dois arquivos — o catálogo (títulos e resumos, leve) e o
 * índice vetorial (trechos com vetor quantizado, baixado só quando alguém
 * consulta). Nada é mantido à mão: o acervo de `user-docs/` e os catálogos de
 * mensagens são a fonte, e `nav.json` segue sendo a árvore da documentação.
 *
 * Uso:
 *   node scripts/build-search-index.mjs           # escreve public/search/
 *   node scripts/build-search-index.mjs --check   # valida sem escrever
 *
 * O modo `--check` é o que roda em `npm run check`: confere cobertura (toda
 * página do `nav.json` virou trecho), orçamento de bytes e uma tabela de
 * consultas de exemplo por idioma — se o ranking piorar, o build acusa.
 */

import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  buildIndex,
  chunksFromMarkdown,
  decodeIndex,
  rankQuery,
  vocabularyCoverage,
} from '../src/lib/search/core.mjs';

const ROOT = process.cwd();
const DOCS_ROOT = join(ROOT, 'user-docs');
const MESSAGES_ROOT = join(ROOT, 'messages');
const OUTPUT_DIR = join(ROOT, 'public', 'search');

const DEFAULT_LOCALE = 'en';
const INDEX_BUDGET = 600_000;
const CATALOG_BUDGET = 60_000;
const SITE_TEXT_LIMIT = 1400;

const checkOnly = process.argv.includes('--check');

/** Consultas de referência: se o top 3 errar a página, o índice regrediu. */
const SAMPLES = {
  en: [
    ['install on windows', 'installation'],
    ['connect an api key', 'models-and-providers'],
    ['approval permissions', 'permissions-and-approvals'],
  ],
  'pt-BR': [
    ['instalar no windows', 'installation'],
    ['chave de api', 'models-and-providers'],
    ['permissoes de aprovacao', 'permissions-and-approvals'],
  ],
  'zh-CN': [
    ['安装', 'installation'],
    ['权限', 'permissions-and-approvals'],
  ],
};

/** Páginas de marketing que entram na busca ao lado da documentação. */
const SITE_PAGES = [
  { namespace: 'ProductPage', href: '/product', labelKey: 'product' },
  { namespace: 'FeaturesPage', href: '/features', labelKey: 'features' },
  { namespace: 'HowItWorksPage', href: '/how-it-works', labelKey: 'workflow' },
  { namespace: 'WhyZylaraPage', href: '/why-zylara', labelKey: 'positioning' },
  { namespace: 'PricingPage', href: '/pricing', labelKey: 'pricing' },
  { namespace: 'DownloadPage', href: '/download', labelKey: 'download' },
  { namespace: 'FaqPage', href: '/faq', labelKey: 'faq' },
  { namespace: 'ChangelogPage', href: '/changelog', labelKey: 'changelog' },
];

const failures = [];

function fail(message) {
  failures.push(message);
}

function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

function readJsonOrNull(file) {
  try {
    return readJson(file);
  } catch {
    return null;
  }
}

/** Idiomas publicados: um catálogo de mensagens por idioma. */
function locales() {
  return readdirSync(MESSAGES_ROOT)
    .filter((file) => file.endsWith('.json'))
    .map((file) => file.slice(0, -'.json'.length))
    .sort();
}

/**
 * Navegação do idioma, com a mesma regra de `src/lib/docsContent.ts`: a árvore
 * do inglês manda na ordem e no conjunto; o `nav.json` local só traduz.
 */
function navSections(locale) {
  const base = readJson(join(DOCS_ROOT, 'nav.json'));
  if (locale === DEFAULT_LOCALE) return base.sections;

  const overlay = readJsonOrNull(join(DOCS_ROOT, locale, 'nav.json'));

  return base.sections.map((section, index) => {
    const translated = overlay?.sections?.[index];
    return {
      title: translated?.title?.trim() || section.title,
      items: (section.items ?? []).map((item) => {
        const match = translated?.items?.find((candidate) => candidate.slug === item.slug);
        return {
          slug: item.slug,
          title: match?.title?.trim() || item.title,
          description: match?.description?.trim() || item.description,
        };
      }),
    };
  });
}

/** Markdown da página no idioma, caindo no inglês quando a tradução não existe. */
function pageSource(locale, slug) {
  const file = slug === '' ? 'index.md' : `${slug}.md`;
  const roots = locale === DEFAULT_LOCALE ? [DOCS_ROOT] : [join(DOCS_ROOT, locale), DOCS_ROOT];

  for (const root of roots) {
    try {
      return readFileSync(join(root, file), 'utf8');
    } catch {
      continue;
    }
  }
  return null;
}

/** Caminho canônico de uma página (mesma regra de `docPath` em `src/lib/docs.ts`). */
function docPath(slug) {
  return slug ? `/docs/${slug}` : '/docs';
}

/** Achata os textos de um namespace de mensagens, ignorando metadados de SEO. */
function collectStrings(value, out) {
  if (typeof value === 'string') {
    out.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out);
    return;
  }
  if (!value || typeof value !== 'object') return;

  for (const [key, child] of Object.entries(value)) {
    if (/^meta/i.test(key)) continue;
    collectStrings(child, out);
  }
}

/** Textos das páginas de marketing, incluindo cada grupo do FAQ com sua âncora. */
function siteEntries(messages) {
  const nav = messages.Nav ?? {};
  const entries = [];

  for (const page of SITE_PAGES) {
    const namespace = messages[page.namespace];
    if (!namespace || typeof namespace !== 'object') continue;

    const parts = [];
    collectStrings(namespace, parts);

    entries.push({
      href: page.href,
      title: typeof namespace.title === 'string' ? namespace.title : page.namespace,
      summary: typeof namespace.subtitle === 'string' ? namespace.subtitle : '',
      group: typeof nav[page.labelKey] === 'string' ? nav[page.labelKey] : page.namespace,
      anchor: '',
      text: parts.join(' ').slice(0, SITE_TEXT_LIMIT),
    });
  }

  const faq = messages.FaqPage;
  if (faq && Array.isArray(faq.groups)) {
    for (const group of faq.groups) {
      if (!group || typeof group.id !== 'string') continue;
      const parts = [];
      collectStrings(group.items ?? [], parts);

      entries.push({
        href: `/faq#${group.id}`,
        title: `${faq.title ?? 'FAQ'} — ${group.label ?? group.id}`.trim(),
        summary: typeof group.items?.[0]?.question === 'string' ? group.items[0].question : '',
        group: typeof nav.faq === 'string' ? nav.faq : 'FAQ',
        anchor: group.id,
        text: parts.join(' ').slice(0, SITE_TEXT_LIMIT),
      });
    }
  }

  return entries;
}

/** Monta catálogo, trechos e índice de um idioma, em memória. */
function buildLocale(locale) {
  const sections = navSections(locale);
  const messages = readJson(join(MESSAGES_ROOT, `${locale}.json`));

  const docsCatalog = [];
  const chunks = [];
  const slugs = [];

  for (const section of sections) {
    for (const item of section.items) {
      const source = pageSource(locale, item.slug);
      if (source === null) {
        fail(`${locale}: ${item.slug} está no nav.json e não tem Markdown`);
        continue;
      }

      slugs.push(item.slug);
      docsCatalog.push({
        href: docPath(item.slug),
        title: item.title,
        summary: item.description,
        group: section.title,
      });

      for (const chunk of chunksFromMarkdown(source, { slug: item.slug, title: item.title })) {
        chunks.push({
          slug: item.slug,
          title: item.title,
          group: section.title,
          anchor: chunk.anchor,
          heading: chunk.heading,
          text: chunk.text,
        });
      }
    }
  }

  const site = siteEntries(messages);
  const siteCatalog = [];

  for (const entry of site) {
    siteCatalog.push({
      href: entry.href,
      title: entry.title,
      summary: entry.summary,
      group: entry.group,
    });

    chunks.push({
      // `slug` começando por `/` marca conteúdo de site: não é documentação e
      // o caminho final é o próprio href, sem `/docs/`.
      slug: entry.href,
      title: entry.title,
      group: entry.group,
      // O href de site já carrega a âncora (`/faq#code`); manter `anchor` vazio
      // evita montar `#hash` na frente de um caminho que já tem um.
      anchor: '',
      heading: entry.title,
      text: entry.text,
    });
  }

  const catalog = {
    version: 1,
    locale,
    docs: docsCatalog,
    site: siteCatalog,
  };

  return { locale, catalog, chunks, index: buildIndex(chunks, locale), slugs };
}

function validate(locale, { catalog, chunks, index, slugs }) {
  if (chunks.length < slugs.length) {
    fail(`${locale}: ${chunks.length} trechos para ${slugs.length} páginas`);
  }

  const covered = new Set(chunks.map((chunk) => chunk.slug));
  for (const slug of slugs) {
    if (!covered.has(slug)) fail(`${locale}: ${slug || 'index'} ficou sem trecho no índice`);
  }

  for (const chunk of chunks) {
    if (/\*\*|`/.test(chunk.text)) {
      fail(`${locale}: marcação sobrando no trecho de "${chunk.heading}"`);
      break;
    }
  }

  const indexBytes = Buffer.byteLength(JSON.stringify(index));
  const catalogBytes = Buffer.byteLength(JSON.stringify(catalog));
  if (indexBytes > INDEX_BUDGET) {
    fail(`${locale}: índice com ${indexBytes} bytes estoura o orçamento de ${INDEX_BUDGET}`);
  }
  if (catalogBytes > CATALOG_BUDGET) {
    fail(`${locale}: catálogo com ${catalogBytes} bytes estoura o orçamento de ${CATALOG_BUDGET}`);
  }

  const decoded = decodeIndex(index);
  for (const [query, expected] of SAMPLES[locale] ?? []) {
    const hits = rankQuery(decoded, query, locale, 3).map((hit) => decoded.chunks[hit.position]?.slug ?? '');
    if (!hits.includes(expected)) {
      fail(`${locale}: "${query}" deveria trazer ${expected} no top 3 — veio ${hits.join(', ') || 'nada'}`);
    }

    if (vocabularyCoverage(decoded, query, locale) === 0) {
      fail(`${locale}: "${query}" não casa com o vocabulário do índice (a resposta recusaria)`);
    }
  }

  // Assunto que o acervo não cobre: a rota de resposta precisa reconhecer isso
  // e sugerir páginas em vez de chamar o modelo.
  if (vocabularyCoverage(decoded, 'zzqx vbbn mnoq', locale) !== 0) {
    fail(`${locale}: consulta fora do acervo casou com o vocabulário do índice`);
  }

  return { indexBytes, catalogBytes, chunks: chunks.length, pages: slugs.length };
}

const published = locales();
if (published.length === 0) {
  console.error('Nenhum catálogo em messages/; nada para indexar.');
  process.exit(1);
}

if (!checkOnly) {
  mkdirSync(OUTPUT_DIR, { recursive: true });
}

const report = [];

for (const locale of published) {
  const built = buildLocale(locale);
  const stats = validate(locale, built);
  report.push({ locale, ...stats });

  if (checkOnly) continue;

  writeFileSync(join(OUTPUT_DIR, `catalog.${locale}.json`), `${JSON.stringify(built.catalog)}\n`);
  writeFileSync(join(OUTPUT_DIR, `index.${locale}.json`), `${JSON.stringify(built.index)}\n`);
}

if (!checkOnly) {
  writeFileSync(
    join(OUTPUT_DIR, 'manifest.json'),
    `${JSON.stringify({
      version: 1,
      generatedAt: new Date().toISOString(),
      locales: report.map(({ locale, chunks, pages, indexBytes }) => ({ locale, chunks, pages, indexBytes })),
    })}\n`,
  );
}

for (const entry of report) {
  console.log(
    `${entry.locale.padEnd(6)} ${String(entry.pages).padStart(3)} páginas · ` +
      `${String(entry.chunks).padStart(4)} trechos · ` +
      `índice ${(entry.indexBytes / 1024).toFixed(0)} KB · catálogo ${(entry.catalogBytes / 1024).toFixed(0)} KB`,
  );
}

if (failures.length) {
  console.error(`\nÍndice da busca falhou (${failures.length} problemas):`);
  for (const message of failures) console.error(`  ${message}`);
  process.exit(1);
}

console.log(
  checkOnly
    ? `\nÍndice validado (${published.join(', ')}).`
    : `\nÍndice publicado em public/search/ (${published.join(', ')}).`,
);
