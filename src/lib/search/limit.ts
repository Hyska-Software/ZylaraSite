/**
 * Limites e cache em memória para `/api/search/answer`.
 *
 * É um projeto sem banco: o contador vive no processo. Em uma função serverless
 * cada instância tem o seu, então o limite real é `por janela × instâncias` —
 * suficiente para conter abuso casual e manter o custo previsível. Para um teto
 * global de verdade, troque `Map` por um Redis (Upstash) neste arquivo: o resto
 * do código só chama `allowAnswer`/`readAnswer`/`writeAnswer`.
 */

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 10;
const MAX_TRACKED_CLIENTS = 5000;

const CACHE_TTL_MS = 15 * 60 * 1000;
const CACHE_LIMIT = 120;

type Client = { hits: number[] };

const clients = new Map<string, Client>();
const answers = new Map<string, { at: number; text: string }>();

let day = new Date().toISOString().slice(0, 10);
let dayCount = 0;

function rollDay() {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) {
    day = today;
    dayCount = 0;
  }
}

/** `true` quando a consulta pode gerar uma resposta. */
export function allowAnswer(key: string, dailyMax: number): boolean {
  rollDay();
  if (dayCount >= dailyMax) return false;

  const now = Date.now();
  const client = clients.get(key) ?? { hits: [] };
  client.hits = client.hits.filter((at) => now - at < WINDOW_MS);

  if (client.hits.length >= MAX_PER_WINDOW) {
    clients.set(key, client);
    return false;
  }

  client.hits.push(now);
  clients.set(key, client);
  dayCount += 1;

  // Poda simples: sem isso o mapa cresce indefinidamente em um processo longo.
  if (clients.size > MAX_TRACKED_CLIENTS) {
    for (const [candidate, value] of clients) {
      if (value.hits.every((at) => now - at >= WINDOW_MS)) clients.delete(candidate);
      if (clients.size <= MAX_TRACKED_CLIENTS / 2) break;
    }
  }

  return true;
}

export function readAnswer(key: string): string | null {
  const cached = answers.get(key);
  if (!cached) return null;
  if (Date.now() - cached.at > CACHE_TTL_MS) {
    answers.delete(key);
    return null;
  }
  return cached.text;
}

export function writeAnswer(key: string, text: string): void {
  if (!text.trim()) return;
  if (answers.size >= CACHE_LIMIT) {
    const oldest = answers.keys().next();
    if (!oldest.done) answers.delete(oldest.value);
  }
  answers.set(key, { at: Date.now(), text });
}
