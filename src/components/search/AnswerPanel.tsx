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
        <p className="text-xs text-danger">{labels.error}</p>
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
                    className="ui-btn-capsule ui-btn-motion inline-flex h-8 items-center rounded-2xl px-3 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
          <p className="text-xs font-medium text-foreground-muted">{labels.sources}</p>
          <ul className="flex flex-col gap-0.5">
            {state.citations.map((citation) => (
              <li key={`${citation.n}-${citation.href}`}>
                <Link
                  href={citation.href}
                  onClick={onNavigate}
                  className="ui-menu-item ui-menu-item-muted flex items-start gap-2 px-2 py-1.5 text-xs focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
                >
                  <span className="mt-px font-mono text-2xs text-foreground-muted">
                    [{citation.n}]
                  </span>
                  <span className="min-w-0 truncate">
                    {citation.title}
                    {citation.heading !== citation.title ? (
                      <span className="text-foreground-muted"> · {citation.heading}</span>
                    ) : null}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-3">
        <p className="text-2xs text-foreground-muted">{labels.disclaimer}</p>
        {busy ? (
          <button
            type="button"
            onClick={onStop}
            className="ui-btn-ghost ui-btn-capsule-hover ui-btn-motion inline-flex h-8 shrink-0 items-center rounded-2xl px-2.5 font-mono text-2xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {labels.stop}
          </button>
        ) : null}
      </div>
    </div>
  );
}
