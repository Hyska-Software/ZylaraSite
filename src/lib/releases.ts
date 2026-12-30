import 'server-only';

import { cache } from 'react';
import {
  downloadPlatforms,
  fallbackDownloads,
  fallbackReleaseVersion,
  type DownloadArch,
  type DownloadPlatform,
  type LatestRelease,
  type ReleaseFile,
} from '@/lib/site';

/**
 * Fonte da verdade da versão publicada.
 *
 * A cada build/ISR o site pergunta ao GitHub qual é a release estável mais
 * recente e monta os links a partir dos assets **reais** (nome e URL vindos da
 * API), então publicar uma versão no repositório basta para o site atualizar —
 * nada de constante de versão no código.
 *
 * - ISR de 30 min (`RELEASE_TTL`): são 2 requisições/hora, muito abaixo do
 *   limite anônimo do GitHub (60/h por IP).
 * - `GITHUB_TOKEN` é opcional; quando definido, sobe o limite para 5k/h.
 * - `tags: ['github-release']` deixa a porta aberta para um webhook futuro
 *   chamar `revalidateTag('github-release')` e refletir o release na hora.
 * - Qualquer falha (rede, rate limit, asset faltando) cai no fallback pinado em
 *   `@/lib/site`, com warning no log do servidor — a página nunca quebra.
 */

const REPO = 'https://github.com/Hyska-Software/ZylaraAi';
const RELEASE_API = 'https://api.github.com/repos/Hyska-Software/ZylaraAi/releases/latest';
const RELEASE_TTL = 60 * 30;
export const RELEASE_TAG = 'github-release';

type GithubAsset = {
  name?: unknown;
  browser_download_url?: unknown;
  size?: unknown;
};

type GithubRelease = {
  tag_name?: unknown;
  html_url?: unknown;
  published_at?: unknown;
  draft?: unknown;
  prerelease?: unknown;
  assets?: unknown;
  body?: unknown;
};

type ClassifiedAsset = ReleaseFile & { platform: DownloadPlatform; rank: number };

/** Extensões que nunca viram botão de download. */
const IGNORED_EXTENSIONS = ['.txt', '.json', '.yml', '.yaml', '.sig', '.blockmap', '.zip'];

const LINUX_FORMATS = [
  { extension: '.appimage', format: 'AppImage', rank: 1 },
  { extension: '.deb', format: '.deb', rank: 2 },
  { extension: '.rpm', format: '.rpm', rank: 3 },
] as const;

/** `v0.3.9` / `0.3.9` / `1.0.0-beta.1`; tags fora disso são ignoradas. */
const VERSION_PATTERN = /^v?\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/;

/** Cabeçalhos da API do GitHub; `GITHUB_TOKEN` é opcional e sobe o limite. */
function githubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };

  const token = process.env.GITHUB_TOKEN?.trim();
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

function archOf(name: string): DownloadArch {
  return /(?:arm64|aarch64)/i.test(name) ? 'arm64' : 'x64';
}

/**
 * Traduz o nome do artefato em plataforma + formato. Retorna `null` para
 * arquivos auxiliares (checksums, manifesto, assinaturas).
 */
function classifyAsset(name: string): ClassifiedAsset | null {
  const lower = name.toLowerCase();

  if (!lower || IGNORED_EXTENSIONS.some((extension) => lower.endsWith(extension))) return null;

  if (lower.endsWith('.exe') && lower.includes('windows')) {
    return { platform: 'windows', format: '.exe', arch: archOf(name), file: name, url: '', rank: 0 };
  }

  if (lower.endsWith('.dmg') && lower.includes('macos')) {
    return { platform: 'macos', format: '.dmg', arch: archOf(name), file: name, url: '', rank: 0 };
  }

  if (lower.includes('linux')) {
    const match = LINUX_FORMATS.find((format) => lower.endsWith(format.extension));
    if (match) {
      return {
        platform: 'linux',
        format: match.format,
        arch: archOf(name),
        file: name,
        url: '',
        rank: match.rank,
      };
    }
  }

  return null;
}

/**
 * Converte o JSON da API em `LatestRelease`; `null` quando não dá para confiar.
 * Releases parciais são válidas: a plataforma sem asset fica com `files: []`.
 */
export function parseRelease(payload: unknown): LatestRelease | null {
  if (!payload || typeof payload !== 'object') return null;

  const release = payload as GithubRelease;
  if (release.draft === true || release.prerelease === true) return null;

  const tag = typeof release.tag_name === 'string' ? release.tag_name.trim() : '';
  if (!VERSION_PATTERN.test(tag)) return null;
  const version = tag.replace(/^v/, '');
  const tagName = `v${version}`;

  const assets = Array.isArray(release.assets) ? (release.assets as GithubAsset[]) : [];
  const files: Record<DownloadPlatform, ClassifiedAsset[]> = {
    windows: [],
    macos: [],
    linux: [],
  };
  let checksumsUrl = '';

  for (const asset of assets) {
    const name = typeof asset.name === 'string' ? asset.name : '';
    const url = typeof asset.browser_download_url === 'string' ? asset.browser_download_url : '';
    if (!name || !url) continue;

    if (name === 'SHA256SUMS.txt') {
      checksumsUrl = url;
      continue;
    }

    const classified = classifyAsset(name);
    if (!classified) continue;

    const size = typeof asset.size === 'number' && asset.size > 0 ? asset.size : undefined;
    files[classified.platform].push({ ...classified, url, ...(size ? { size } : {}) });
  }

  // Plataformas sem asset ficam com `files: []` e o site mostra "indisponível
  // nesta versão" no lugar do download. Só descartamos a release quando nenhum
  // instalador foi reconhecido — aí não existe nada para baixar.
  if (downloadPlatforms.every((platform) => files[platform].length === 0)) return null;

  const downloads = {
    windows: { files: sortFiles(files.windows) },
    macos: { files: sortFiles(files.macos) },
    linux: { files: sortFiles(files.linux) },
  } satisfies LatestRelease['downloads'];

  return {
    version,
    tag: tagName,
    notesUrl:
      typeof release.html_url === 'string' && release.html_url
        ? release.html_url
        : `${REPO}/releases/tag/${tagName}`,
    checksumsUrl: checksumsUrl || `${REPO}/releases/download/${tagName}/SHA256SUMS.txt`,
    publishedAt: typeof release.published_at === 'string' ? release.published_at : null,
    downloads,
    source: 'github',
  };
}

/** Formato preferido primeiro (`AppImage` → `.deb` → `.rpm`) e x64 antes de arm64. */
function sortFiles(files: ClassifiedAsset[]): ReleaseFile[] {
  return [...files]
    .sort((a, b) => a.rank - b.rank || a.file.localeCompare(b.file))
    .map(({ format, arch, file, url, size }) => ({
      format,
      arch,
      file,
      url,
      ...(size ? { size } : {}),
    }));
}

/** Último release conhecido: usado quando o GitHub não responde. */
export function fallbackRelease(): LatestRelease {
  return {
    version: fallbackReleaseVersion,
    tag: `v${fallbackReleaseVersion}`,
    notesUrl: `${REPO}/releases/tag/v${fallbackReleaseVersion}`,
    checksumsUrl: `${REPO}/releases/download/v${fallbackReleaseVersion}/SHA256SUMS.txt`,
    publishedAt: null,
    downloads: fallbackDownloads,
    source: 'fallback',
  };
}

async function fetchLatestRelease(): Promise<LatestRelease> {
  const headers = githubHeaders();

  try {
    const response = await fetch(RELEASE_API, {
      headers,
      next: { revalidate: RELEASE_TTL, tags: [RELEASE_TAG] },
    });

    if (!response.ok) {
      console.warn(
        `[releases] GitHub respondeu ${response.status} em ${RELEASE_API}; servindo v${fallbackReleaseVersion}.`,
      );
      return fallbackRelease();
    }

    const release = parseRelease(await response.json());
    if (!release) {
      console.warn(
        `[releases] release mais recente sem instaladores reconhecidos; servindo v${fallbackReleaseVersion}.`,
      );
      return fallbackRelease();
    }

    return release;
  } catch (error) {
    console.warn(
      `[releases] falha ao consultar o GitHub (${String(error)}); servindo v${fallbackReleaseVersion}.`,
    );
    return fallbackRelease();
  }
}

/** Deduplica as chamadas dentro do mesmo render (página + hero + rodapé). */
export const getLatestRelease = cache(fetchLatestRelease);

export type ReleaseHistoryItem = {
  version: string;
  tag: string;
  notesUrl: string;
  publishedAt: string | null;
  /** Markdown das notas da versão como publicado no GitHub; vazio no fallback. */
  body: string;
};

/** Caminho interno das notas de versão (sem prefixo de idioma). */
export function releaseNotesPath(tag: string): string {
  return `/changelog/${tag}`;
}

/**
 * Normaliza `0.22.7`/`v0.22.7` para a tag canônica `v0.22.7`; tags fora do
 * padrão de versão retornam `null` para nunca virarem consulta ao histórico.
 */
export function normalizeReleaseTag(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const tag = trimmed.startsWith('v') ? trimmed : `v${trimmed}`;
  return VERSION_PATTERN.test(tag) ? tag : null;
}

const RELEASE_HISTORY_API = `${RELEASE_API.replace('/releases/latest', '')}/releases?per_page=20`;

function fallbackHistory(): ReleaseHistoryItem[] {
  const release = fallbackRelease();
  return [
    {
      version: release.version,
      tag: release.tag,
      notesUrl: release.notesUrl,
      publishedAt: release.publishedAt,
      body: '',
    },
  ];
}

/**
 * Versões estáveis publicadas, das mais novas para as mais antigas.
 *
 * Alimenta a página `/changelog`. Só entram releases estáveis com tag de
 * versão válida; qualquer falha de rede devolve a release pinada para o build
 * não quebrar offline.
 */
async function fetchReleaseHistory(): Promise<ReleaseHistoryItem[]> {
  const headers = githubHeaders();

  try {
    const response = await fetch(RELEASE_HISTORY_API, {
      headers,
      next: { revalidate: RELEASE_TTL, tags: [RELEASE_TAG] },
    });

    if (!response.ok) {
      console.warn(
        `[releases] histórico respondeu ${response.status} em ${RELEASE_HISTORY_API}; servindo a versão pinada.`,
      );
      return fallbackHistory();
    }

    const payload: unknown = await response.json();
    if (!Array.isArray(payload)) return fallbackHistory();

    const releases: ReleaseHistoryItem[] = [];

    for (const entry of payload) {
      if (!entry || typeof entry !== 'object') continue;
      const release = entry as GithubRelease;
      if (release.draft === true || release.prerelease === true) continue;

      const rawTag = typeof release.tag_name === 'string' ? release.tag_name.trim() : '';
      if (!VERSION_PATTERN.test(rawTag)) continue;

      const version = rawTag.replace(/^v/, '');
      const tag = `v${version}`;
      releases.push({
        version,
        tag,
        notesUrl:
          typeof release.html_url === 'string' && release.html_url
            ? release.html_url
            : `${REPO}/releases/tag/${tag}`,
        publishedAt: typeof release.published_at === 'string' ? release.published_at : null,
        body: typeof release.body === 'string' ? release.body : '',
      });
    }

    return releases.length > 0 ? releases : fallbackHistory();
  } catch (error) {
    console.warn(`[releases] falha ao listar o histórico (${String(error)}); servindo a versão pinada.`);
    return fallbackHistory();
  }
}

export const getReleaseHistory = cache(fetchReleaseHistory);

const RELEASE_TAGS_API = 'https://api.github.com/repos/Hyska-Software/ZylaraAi/releases/tags';

function parseReleaseNotes(release: GithubRelease, tag: string): ReleaseHistoryItem | null {
  if (release.draft === true || release.prerelease === true) return null;

  const rawTag = typeof release.tag_name === 'string' ? release.tag_name.trim() : '';
  const version = rawTag.replace(/^v/, '');
  if (`v${version}` !== tag) return null;

  return {
    version,
    tag,
    notesUrl:
      typeof release.html_url === 'string' && release.html_url
        ? release.html_url
        : `${REPO}/releases/tag/${tag}`,
    publishedAt: typeof release.published_at === 'string' ? release.published_at : null,
    body: typeof release.body === 'string' ? release.body : '',
  };
}

async function fetchReleaseByTag(tag: string): Promise<ReleaseHistoryItem | null> {
  let response: Response;

  try {
    response = await fetch(`${RELEASE_TAGS_API}/${tag}`, {
      headers: githubHeaders(),
      next: { revalidate: RELEASE_TTL, tags: [RELEASE_TAG] },
    });
  } catch (error) {
    throw new Error(`[releases] falha ao consultar a versão ${tag}: ${String(error)}`);
  }

  if (response.status === 404) return null;

  if (!response.ok) {
    throw new Error(`[releases] GitHub respondeu ${response.status} ao consultar a versão ${tag}.`);
  }

  const payload: unknown = await response.json();
  if (!payload || typeof payload !== 'object') return null;
  return parseReleaseNotes(payload as GithubRelease, tag);
}

/**
 * Versão específica para a página de notas do changelog.
 *
 * Primeiro procura no histórico já carregado (que traz o `body` na mesma
 * resposta da lista); se a tag for mais antiga que as 20 últimas, consulta a
 * release pelo tag. `404` vira `null`; falha de rede/limite lança erro para o
 * ISR manter a última página boa em vez de trocá-la por um 404 falso.
 */
export const getReleaseByTag = cache(async (rawTag: string): Promise<ReleaseHistoryItem | null> => {
  const tag = normalizeReleaseTag(rawTag);
  if (!tag) return null;

  const history = await getReleaseHistory();
  const known = history.find((item) => item.tag === tag);
  if (known) return known;

  return fetchReleaseByTag(tag);
});

/** Build de teste publicado como pré-release no GitHub. */
export type BetaRelease = {
  version: string;
  tag: string;
  notesUrl: string;
  publishedAt: string | null;
  files: ReleaseFile[];
};

const RELEASES_API = `${RELEASE_API.replace('/releases/latest', '')}/releases?per_page=20`;
const BETA_TTL = 60 * 10;

/**
 * Pré-releases do repositório, das mais novas para as mais antigas.
 *
 * Só entram builds completos: mesma validação de nome e de versão da release
 * estável, mais `prerelease: true` e `draft: false`. Qualquer falha devolve
 * lista vazia — a área de conta mostra "nenhum build" em vez de quebrar.
 */
async function fetchBetaReleases(): Promise<BetaRelease[]> {
  const headers = githubHeaders();

  try {
    const response = await fetch(RELEASES_API, {
      headers,
      next: { revalidate: BETA_TTL, tags: [RELEASE_TAG] },
    });

    if (!response.ok) {
      console.warn(`[releases] lista de pré-releases respondeu ${response.status}.`);
      return [];
    }

    const payload: unknown = await response.json();
    if (!Array.isArray(payload)) return [];

    const releases: BetaRelease[] = [];

    for (const entry of payload) {
      if (!entry || typeof entry !== 'object') continue;
      const release = entry as GithubRelease;
      if (release.draft === true || release.prerelease !== true) continue;

      const rawTag = typeof release.tag_name === 'string' ? release.tag_name.trim() : '';
      if (!VERSION_PATTERN.test(rawTag)) continue;

      const version = rawTag.replace(/^v/, '');
      const tag = `v${version}`;
      const candidates: { rank: number; file: ReleaseFile }[] = [];

      for (const asset of Array.isArray(release.assets) ? (release.assets as GithubAsset[]) : []) {
        const name = typeof asset.name === 'string' ? asset.name : '';
        const url = typeof asset.browser_download_url === 'string' ? asset.browser_download_url : '';
        if (!name || !url || name === 'SHA256SUMS.txt') continue;

        const classified = classifyAsset(name);
        if (!classified) continue;

        const size = typeof asset.size === 'number' && asset.size > 0 ? asset.size : undefined;
        candidates.push({
          rank: classified.rank,
          file: {
            format: classified.format,
            arch: classified.arch,
            file: name,
            url,
            ...(size ? { size } : {}),
          },
        });
      }

      if (candidates.length === 0) continue;

      releases.push({
        version,
        tag,
        notesUrl:
          typeof release.html_url === 'string' && release.html_url
            ? release.html_url
            : `${REPO}/releases/tag/${tag}`,
        publishedAt: typeof release.published_at === 'string' ? release.published_at : null,
        files: candidates
          .sort((left, right) => left.rank - right.rank || left.file.file.localeCompare(right.file.file))
          .map((candidate) => candidate.file),
      });
    }

    return releases;
  } catch (error) {
    console.warn(`[releases] falha ao listar pré-releases (${String(error)}).`);
    return [];
  }
}

export const getBetaReleases = cache(fetchBetaReleases);

/**
 * Asset de build de teste, para o proxy de download autenticado.
 *
 * O nome precisa existir de verdade na lista publicada: é o que impede a rota
 * de virar um proxy de URL arbitrária em nome do GitHub.
 */
export async function findBetaAsset(tag: string, file: string): Promise<ReleaseFile | null> {
  const releases = await getBetaReleases();
  const release = releases.find((candidate) => candidate.tag === tag);
  return release?.files.find((asset) => asset.file === file) ?? null;
}
