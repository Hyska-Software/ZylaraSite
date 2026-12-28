import { createHmac, timingSafeEqual } from 'node:crypto';

import { revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';

import { RELEASE_TAG } from '@/lib/releases';

/**
 * Webhook de releases do GitHub.
 *
 * Publicar uma versão altera `/releases/latest`, mas a resposta fica no Data
 * Cache por 30 min (`RELEASE_TTL`). Este endpoint invalida a tag e faz a nova
 * versão aparecer na próxima requisição, sem redeploy.
 *
 * A assinatura HMAC do corpo (`x-hub-signature-256`) é obrigatória: sem ela
 * qualquer pessoa poderia forçar invalidações no site.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function signatureMatches(body: string, header: string, secret: string): boolean {
  const expected = `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`;
  const expectedBuffer = Buffer.from(expected);
  const receivedBuffer = Buffer.from(header);

  return (
    expectedBuffer.length === receivedBuffer.length &&
    timingSafeEqual(expectedBuffer, receivedBuffer)
  );
}

export async function POST(request: Request) {
  const secret = process.env.GITHUB_WEBHOOK_SECRET?.trim();
  if (!secret) {
    console.warn('[revalidate] GITHUB_WEBHOOK_SECRET não definida; webhook ignorado.');
    return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  }

  const contentLength = Number(request.headers.get('content-length') ?? '');
  if (Number.isFinite(contentLength) && contentLength > 1024 * 1024) {
    return NextResponse.json({ error: 'payload_too_large' }, { status: 413 });
  }
  const body = await request.text();
  if (body.length > 1024 * 1024) {
    return NextResponse.json({ error: 'payload_too_large' }, { status: 413 });
  }
  const signature = request.headers.get('x-hub-signature-256');
  if (!signature || !signatureMatches(body, signature, secret)) {
    return NextResponse.json({ error: 'invalid_signature' }, { status: 401 });
  }

  // Qualquer action de `release` pode mudar o que `/releases/latest` devolve
  // (publicar, editar, despublicar, apagar), então todas invalidam a tag.
  if (request.headers.get('x-github-event') !== 'release') {
    return NextResponse.json({ ignored: 'event' });
  }

  revalidateTag(RELEASE_TAG);
  console.info(`[revalidate] tag ${RELEASE_TAG} invalidada por webhook de release.`);

  return NextResponse.json({ revalidated: true, tag: RELEASE_TAG });
}
