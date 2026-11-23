import type { AnswerEvent } from '@/lib/search/types';

/**
 * Leitor de SSE da resposta gerada.
 *
 * O navegador já entrega o corpo como stream; aqui só separamos os eventos por
 * linha em branco e ignoramos o que não for `data:`. Evento corrompido é
 * descartado — o texto seguinte continua chegando.
 */
export async function readAnswerStream(
  response: Response,
  onEvent: (event: AnswerEvent) => void,
): Promise<void> {
  const reader = response.body?.getReader();
  if (!reader) return;

  const decoder = new TextDecoder();
  let buffer = '';

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split('\n\n');
    buffer = events.pop() ?? '';

    for (const event of events) {
      const line = event.trim();
      if (!line.startsWith('data:')) continue;

      try {
        onEvent(JSON.parse(line.slice(5).trim()) as AnswerEvent);
      } catch {
        // Evento parcial ou comentário do provedor: segue.
      }
    }
  }
}
