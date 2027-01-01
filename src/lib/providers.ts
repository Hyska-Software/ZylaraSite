import type { ProviderIconName } from '@/components/brand/provider-glyphs';

export type Brand = { key: ProviderIconName; name: string };

/** Ordem de exibição — a mesma da seção de modelos. */
export const brands: Brand[] = [
  { key: 'deepseek', name: 'DeepSeek' },
  { key: 'google', name: 'Gemini' },
  { key: 'openai', name: 'GPT' },
  { key: 'anthropic', name: 'Claude' },
  { key: 'zai', name: 'GLM' },
  { key: 'qwen', name: 'Qwen' },
  { key: 'kimi', name: 'Kimi' },
  { key: 'minimax', name: 'MiniMax' },
  { key: 'grok', name: 'Grok' },
  { key: 'mistral', name: 'Mistral' },
  { key: 'hunyuan', name: 'Hunyuan' },
  { key: 'nvidia', name: 'Nemotron' },
  { key: 'xiaomimimo', name: 'MiMo' },
  { key: 'longcat', name: 'LongCat' },
  { key: 'stepfun', name: 'StepFun' },
  { key: 'meta', name: 'Muse' },
];

/** Primeiro grupo de marcas visível antes de expandir a lista. */
export const heroBrands = brands.slice(0, 6);
