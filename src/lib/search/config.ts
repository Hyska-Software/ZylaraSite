import { readEnv, readNumber } from '@/lib/env';

/**
 * Configuração das respostas com IA.
 *
 * Um único adaptador: qualquer endpoint compatível com `/chat/completions`
 * (OpenAI, Azure, OpenRouter, Groq, Ollama). Sem chave, o recurso inteiro
 * desaparece — nada de aba vazia ou botão que responde 500.
 *
 * A leitura é feita no servidor. O layout do idioma usa `answerEnabled()` para
 * decidir se a paleta mostra a aba "Perguntar": o valor é resolvido no build,
 * então trocar a chave exige um novo deploy (documentado na página da busca).
 */

export type AnswerConfig = {
  baseUrl: string;
  apiKey: string;
  model: string;
  /** Teto de respostas geradas por instância, por dia. */
  dailyMax: number;
};

const DEFAULT_BASE_URL = 'https://api.openai.com/v1';
const DEFAULT_MODEL = 'gpt-4o-mini';

export function answerConfig(): AnswerConfig | null {
  const apiKey = readEnv('AI_SEARCH_API_KEY');
  if (!apiKey) return null;

  return {
    baseUrl: (readEnv('AI_SEARCH_BASE_URL') ?? DEFAULT_BASE_URL).replace(/\/+$/, ''),
    apiKey,
    model: readEnv('AI_SEARCH_MODEL') ?? DEFAULT_MODEL,
    dailyMax: readNumber('AI_SEARCH_DAILY_MAX', 500),
  };
}

export function answerEnabled(): boolean {
  return answerConfig() !== null;
}
