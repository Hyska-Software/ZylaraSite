import { NextResponse } from 'next/server';

import { auth } from '@/auth';
import { readEnv, readFlag } from '@/lib/env';
import { findBetaAsset } from '@/lib/releases';

/**
 * Entrega autenticada de um build de teste.
 *
 * Dois modos, escolhidos pelo ambiente:
 *
 * - repositório público (padrão): 302 para o asset do GitHub. O link direto é
 *   público de qualquer forma, então o proxy não fingiria proteção.
 * - `GITHUB_RELEASES_PRIVATE=1`: o servidor busca o asset com `GITHUB_TOKEN` e
 *   repassa o stream. Aí o build não vaza, porque a URL do GitHub exige token.
 *
 * Em ambos, a autorização é a sessão e o par `tag`/`file` precisa existir na
 * lista de pré-releases — sem isso a rota seria um proxy aberto.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TAG_PATTERN = /^v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const FILE_PATTERN = /^[A-Za-z0-9._-]{1,140}$/;

export async function GET(
  _request: Request,
  context: { params: Promise<{ tag: string; file: string }> },
) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const { tag, file } = await context.params;
  let decodedFile: string;
  try {
    decodedFile = decodeURIComponent(file);
  } catch {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  if (!TAG_PATTERN.test(tag) || !FILE_PATTERN.test(decodedFile)) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  const asset = await findBetaAsset(tag, decodedFile);
  if (!asset) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  const token = readEnv('GITHUB_TOKEN');

  if (!readFlag('GITHUB_RELEASES_PRIVATE') || !token) {
    return NextResponse.redirect(asset.url, 302);
  }

  const upstream = await fetch(asset.url, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/octet-stream' },
    cache: 'no-store',
    redirect: 'follow',
  });

  if (!upstream.ok || !upstream.body) {
    console.warn(`[account] asset ${asset.file} respondeu ${upstream.status}.`);
    return NextResponse.json({ error: 'upstream' }, { status: 502 });
  }

  return new Response(upstream.body, {
    headers: {
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${asset.file}"`,
      'Cache-Control': 'no-store',
    },
  });
}
