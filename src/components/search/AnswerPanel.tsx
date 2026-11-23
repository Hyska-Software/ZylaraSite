import { Link } from '@/i18n/navigation';
import type { AnswerCitation } from '@/lib/search/types';

/** Estado da resposta gerada, do clique até o fim do stream. */
export type AnswerState = {
  status:
    | 'idle'
    | 'loading'
    | 'streaming'
    | 'ready'
    | 'error'
    | 'limited'
    | 'unavailable'
    | 'insufficient'
    | 'aborted';
  text: string;
  citations: AnswerCitation[];
  suggestions?: string[];
};

/**
 * Resposta gerada sobre a documentação.
 *
 * Sem Markdown de propósito: o modelo é instruído a responder em texto corrido,
 * e o que a pessoa lê é o mesmo que ele escreveu. As fontes aparecem como
 * links numerados, iguais aos marcadores `[n]` do texto.
 */
export function AnswerPanel({
  state,
  labels,
  onStop,
  onNavigate,
  onSuggestion,
}: {
  state: AnswerState;
  labels: {
    thinking: string;
    sources: string;
    rateLimited: string;
    unavailable: string;
    insufficient: string;
    error: string;
    stop: string;
    disclaimer: string;
  };
  onStop: () => void;
  onNavigate: () => void;
  onSuggestion: (value: string) => void;
}) {
  const busy = state.status === 'loading' || state.status === 'streaming';

  return (
    <div className="flex flex-col gap-3 px-4 pt-3 pb-4">
      {busy && !state.text ? (
        <p className="text-xs text-foreground-muted">{labels.thinking}</p>
      ) : null}

      {state.text ? (
        <p
          role="log"
          aria-live="polite"
          aria-busy={state.status === 'streaming'}
          className="text-sm leading-relaxed whitespace-pre-wrap text-foreground"
        >
          {state.text}
        </p>
      ) : null}

      {state.status === 'limited' ? (
        <p className="text-xs text-foreground-muted">{labels.rateLimited}</p>
      ) : null}

      {state.status === 'unavailable' ? (
        <p className="text-xs text-foreground-muted">{labels.unavailable}</p>
      ) : null}

      {state.status === 'error' ? (
        <p className="text-xs text-foreground-muted">{labels.error}</p>
      ) : null}

      {state.status === 'insufficient' ? (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-foreground-muted">{labels.insufficient}</p>
          {state.suggestions && state.suggestions.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5">
              {state.suggestions.map((suggestion) => (
                <li key={suggestion}>
                  <button
                    type="button"
                    onClick={() => onSuggestion(suggestion)}
                    className="rounded-full border border-border bg-surface-raised px-2.5 py-1 text-xs text-foreground-muted transition-colors duration-150 hover:border-border-strong hover:text-foreground"
                  >
                    {suggestion}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {state.citations.length > 0 ? (
        <div className="flex flex-col gap-1.5 border-t border-border pt-3">
          <p className="text-2xs tracking-[0.12em] text-foreground-subtle uppercase">
            {labels.sources}
          </p>
          <ul className="flex flex-col gap-1">
            {state.citations.map((citation) => (
              <li key={`${citation.n}-${citation.href}`}>
                <Link
                  href={citation.href}
                  onClick={onNavigate}
                  className="flex items-start gap-2 rounded-lg px-1.5 py-1 text-xs text-foreground-muted transition-colors duration-150 hover:bg-surface-hover hover:text-foreground"
                >
                  <span className="mt-px font-mono text-2xs text-foreground-subtle">
                    [{citation.n}]
                  </span>
                  <span className="min-w-0 truncate">
                    {citation.title}
                    {citation.heading !== citation.title ? (
                      <span className="text-foreground-subtle"> · {citation.heading}</span>
                    ) : null}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-3">
        <p className="text-2xs text-foreground-subtle">{labels.disclaimer}</p>
        {busy ? (
          <button
            type="button"
            onClick={onStop}
            className="shrink-0 rounded-md px-1.5 py-1 font-mono text-2xs text-foreground-subtle transition-colors duration-150 hover:text-foreground"
          >
            {labels.stop}
          </button>
        ) : null}
      </div>
    </div>
  );
}
