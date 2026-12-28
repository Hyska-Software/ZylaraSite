import { hasLocale } from 'next-intl';
import { NextResponse } from 'next/server';

import { routing, type Locale } from '@/i18n/routing';
import {
  answerEvents,
  buildMessages,
  citationsFor,
  retrieve,
  suggestions,
} from '@/lib/search/answer';
import { answerConfig } from '@/lib/search/config';
import { allowAnswer, readAnswer, writeAnswer } from '@/lib/search/limit';
import type { AnswerEvent } from '@/lib/search/types';

/**
 * Resposta gerada sobre a documentação.
 *
 * Entrada: `{ q, locale }`. Saída: SSE com eventos de `AnswerEvent`.
 *
 * Garantias:
 * - a chave do provedor nunca sai do servidor;
 * - a consulta não é registrada em log (só o status do provedor, em caso de erro);
 * - limites por IP e teto diário por instância antes de qualquer chamada paga;
 * - quando a recuperação é fraca, a resposta é `insufficient` e o modelo não é
 *   chamado — melhor sugerir páginas do que inventar.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const MAX_QUERY_CHARS = 200;
const encoder = new TextEncoder();

function sse(event: AnswerEvent): Uint8Array {
  return encoder.encode(`data: ${JSON.stringify(event)}\n\n`);
}

function clientKey(request: Request): string {
  // Proxies append the real client to the right of X-Forwarded-For; taking the
  // first entry would let clients spoof the rate-limit key.
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const hops = forwarded
      .split(',')
      .map((hop) => hop.trim())
      .filter(Boolean);
    const last = hops[hops.length - 1];
    if (last) return last;
  }
  return request.headers.get('x-real-ip')?.trim() || 'anon';
}

/** Rejeita chamadas disparadas por outro site (o endpoint é público e pago). */
function sameOrigin(request: Request): boolean {
  const secFetchSite = request.headers.get('sec-fetch-site')?.trim();
  if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'none') {
    return false;
  }

  const origin = request.headers.get('origin');
  if (!origin) {
    return secFetchSite === 'same-origin' || secFetchSite === 'none';
  }

  try {
    const parsed = new URL(origin);
    return (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      parsed.host === request.headers.get('host')
    );
  } catch {
    return false;
  }
}

const STREAM_HEADERS = {
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-store, no-transform',
  'X-Accel-Buffering': 'no',
};

function streamFrom(events: AsyncGenerator<AnswerEvent>, onFinish: (text: string) => void) {
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      let text = '';

      try {
        for await (const event of events) {
          if (event.type === 'delta') text += event.text;
          controller.enqueue(sse(event));
        }
      } catch {
        try {
          controller.enqueue(sse({ type: 'error', code: 'upstream' }));
        } catch {
          // Cliente já desconectou: não há para quem enfileirar.
        }
      } finally {
        onFinish(text);
        try {
          controller.close();
        } catch {
          // Idem.
        }
      }
    },
  });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    return NextResponse.json({ type: 'error', code: 'bad_request' }, { status: 403 });
  }

  const config = answerConfig();
  if (!config) {
    return NextResponse.json({ type: 'error', code: 'unconfigured' }, { status: 503 });
  }

  const contentLength = Number(request.headers.get('content-length') ?? '');
  if (Number.isFinite(contentLength) && contentLength > 8 * 1024) {
    return NextResponse.json({ type: 'error', code: 'bad_request' }, { status: 413 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ type: 'error', code: 'bad_request' }, { status: 400 });
  }

  const body = payload as { q?: unknown; locale?: unknown };
  const query = typeof body.q === 'string' ? body.q.trim() : '';
  const locale = typeof body.locale === 'string' ? body.locale : '';

  if (!query || query.length > MAX_QUERY_CHARS || !hasLocale(routing.locales, locale)) {
    return NextResponse.json({ type: 'error', code: 'bad_request' }, { status: 400 });
  }

  if (!allowAnswer(clientKey(request), config.dailyMax)) {
    return NextResponse.json({ type: 'error', code: 'rate_limited' }, { status: 429 });
  }

  const chunks = retrieve(locale as Locale, query);
  if (chunks.length < 2) {
    return NextResponse.json(
      { type: 'insufficient', suggestions: suggestions(locale as Locale) },
      { status: 200 },
    );
  }

  const citations = citationsFor(chunks);
  const cacheKey = `${locale}:${query.toLowerCase()}`;
  const cached = readAnswer(cacheKey);

  if (cached) {
    const replay = async function* replayAnswer(): AsyncGenerator<AnswerEvent> {
      yield { type: 'meta', model: config.model, citations };
      yield { type: 'delta', text: cached };
      yield { type: 'done', reason: 'cache' };
    };

    return new Response(streamFrom(replay(), () => {}), { headers: STREAM_HEADERS });
  }

  const events = answerEvents({
    config,
    messages: buildMessages(locale as Locale, query, chunks),
    citations,
    locale: locale as Locale,
    query,
    signal: request.signal,
  });

  const stream = streamFrom(events, (text) => {
    if (text.trim()) writeAnswer(cacheKey, text);
  });

  return new Response(stream, { headers: STREAM_HEADERS });
}
