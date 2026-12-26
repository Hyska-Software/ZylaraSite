'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useId, useRef, useState } from 'react';

import { AnswerPanel, type AnswerState } from '@/components/search/AnswerPanel';
import { useRouter } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import { mergeHits, searchLexical, searchSemantic } from '@/lib/search/client';
import { readAnswerStream } from '@/lib/search/stream';
import type { SearchHit } from '@/lib/search/types';

const IDLE_ANSWER: AnswerState = { status: 'idle', text: '', citations: [] };

/**
 * Paleta de busca do site.
 *
 * `<dialog>` nativo: foco preso, `Esc` e `::backdrop` vêm do navegador. A lista
 * aparece com a busca lexical (catálogo de 6 KB) e é substituída pela versão
 * semântica quando o índice termina de baixar — nunca fica vazia no meio do
 * caminho, e sem rede ainda funciona com a camada lexical.
 *
 * `Ctrl/Cmd+Enter` (ou o botão "Perguntar") troca a lista por uma resposta
 * gerada, com as fontes numeradas.
 */
export function SearchDialog({
  open,
  seed,
  answerEnabled,
  onClose,
}: {
  open: boolean;
  seed: string;
  answerEnabled: boolean;
  onClose: () => void;
}) {
  const t = useTranslations('Search');
  const locale = useLocale() as Locale;
  const router = useRouter();

  const [query, setQuery] = useState(seed);
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [active, setActive] = useState(0);
  const [mode, setMode] = useState<'results' | 'answer'>('results');
  const [answer, setAnswer] = useState<AnswerState>(IDLE_ANSWER);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const listId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) dialog.showModal();
      setQuery(seed);
      setMode('results');
      setAnswer(IDLE_ANSWER);
      setActive(0);
      inputRef.current?.focus();
      return;
    }

    controllerRef.current?.abort();
    if (dialog.open) dialog.close();
  }, [open, seed]);

  useEffect(() => {
    if (!open) return;

    const trimmed = query.trim();
    if (!trimmed) {
      setHits([]);
      setActive(0);
      return;
    }

    let cancelled = false;
    let timer = 0;

    // Camada 1: título e resumo, sem esperar índex nenhum.
    const lexical = searchLexical(trimmed, locale).then((local) => {
      if (!cancelled) {
        setHits(mergeHits(local, [], 12));
        setActive(0);
      }
      return local;
    });

    // Camada 2: trechos, quando o índice chega (uma requisição por sessão).
    timer = window.setTimeout(() => {
      void Promise.all([lexical, searchSemantic(trimmed, locale)]).then(([local, semantic]) => {
        if (cancelled || semantic.length === 0) return;
        setHits(mergeHits(local, semantic, 12));
      });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, open, locale]);

  const go = useCallback(
    (href: string) => {
      onClose();
      router.push(href);
    },
    [onClose, router],
  );

  const ask = useCallback(async () => {
    const trimmed = query.trim();
    if (!trimmed || !answerEnabled) return;

    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setMode('answer');
    setAnswer({ status: 'loading', text: '', citations: [] });

    try {
      const response = await fetch('/api/search/answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: trimmed, locale }),
        signal: controller.signal,
      });

      if (!(response.headers.get('content-type') ?? '').includes('text/event-stream')) {
        const payload = (await response.json().catch(() => null)) as {
          type?: string;
          suggestions?: string[];
        } | null;

        if (response.status === 429) {
          setAnswer({ status: 'limited', text: '', citations: [] });
        } else if (response.status === 503) {
          setAnswer({ status: 'unavailable', text: '', citations: [] });
        } else if (payload?.type === 'insufficient') {
          setAnswer({
            status: 'insufficient',
            text: '',
            citations: [],
            suggestions: payload.suggestions ?? [],
          });
        } else {
          setAnswer({ status: 'error', text: '', citations: [] });
        }
        return;
      }

      await readAnswerStream(response, (event) => {
        if (controllerRef.current !== controller) return;

        if (event.type === 'meta') {
          setAnswer((current) => ({ ...current, status: 'streaming', citations: event.citations }));
        } else if (event.type === 'delta') {
          setAnswer((current) => ({
            ...current,
            status: 'streaming',
            text: current.text + event.text,
          }));
        } else if (event.type === 'done') {
          setAnswer((current) => ({ ...current, status: 'ready' }));
        } else if (event.type === 'error') {
          setAnswer({ status: 'error', text: '', citations: [] });
        }
      });

      if (controllerRef.current !== controller) return;

      setAnswer((current) =>
        current.status === 'streaming' ? { ...current, status: 'ready' } : current,
      );
    } catch {
      // Uma pergunta nova já tomou o lugar desta: o abort da anterior não pode
      // escrever por cima do estado dela.
      if (controllerRef.current !== controller) return;

      setAnswer((current) =>
        controller.signal.aborted
          ? { ...current, status: 'aborted' }
          : { status: 'error', text: '', citations: [] },
      );
    }
  }, [answerEnabled, locale, query]);

  function onInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      void ask();
      return;
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (mode === 'answer' || hits.length === 0) return;
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((index) => (index + step + hits.length) % hits.length);
      return;
    }

    if (event.key === 'Enter') {
      const target = hits[active];
      if (mode === 'answer' || !target) return;
      event.preventDefault();
      go(target.href);
    }
  }

  function stop() {
    controllerRef.current?.abort();
  }

  function backToResults() {
    stop();
    setMode('results');
    inputRef.current?.focus();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-label={t('open')}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
      className="ui-popover m-auto w-[min(38rem,calc(100vw-2rem))] p-0 text-foreground backdrop:bg-background/70 backdrop:backdrop-blur-sm"
    >
      <div className="flex items-center gap-2 border-b border-border p-3">
        <div className="ui-field min-w-0 flex-1 px-3">
          <SearchIcon />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={mode === 'results'}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={mode === 'results' && hits[active] ? `${listId}-${active}` : undefined}
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setMode('results');
              setActive(0);
            }}
            onKeyDown={onInputKeyDown}
            placeholder={t('placeholder')}
            className="h-full min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-foreground-muted"
          />
        </div>
        <button
          type="button"
          onClick={onClose}
          className="ui-btn-ghost ui-btn-capsule-hover ui-btn-motion inline-flex h-9 shrink-0 items-center rounded-2xl px-2.5 font-mono text-2xs text-foreground-muted transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Esc
        </button>
      </div>

      <div id={listId} className="scrollbar-none max-h-[26rem] overflow-y-auto">
        {mode === 'answer' ? (
          <AnswerPanel
            state={answer}
            labels={{
              thinking: t('thinking'),
              sources: t('sources'),
              rateLimited: t('rateLimited'),
              unavailable: t('unavailable'),
              insufficient: t('insufficient'),
              error: t('error'),
              stop: t('stop'),
              disclaimer: t('disclaimer'),
            }}
            onStop={stop}
            onNavigate={onClose}
            onSuggestion={(suggestion) => {
              setQuery(suggestion);
              setMode('results');
            }}
          />
        ) : hits.length > 0 ? (
          <ul role="listbox" aria-label={t('open')} className="list-none p-2">
            {hits.map((hit, index) => (
              <li
                key={hit.href}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                onMouseMove={() => setActive(index)}
                onClick={() => go(hit.href)}
                className={cn(
                  'ui-menu-item flex cursor-pointer list-none flex-col gap-0.5 px-2.5 py-2 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent',
                  index === active ? 'font-medium' : 'ui-menu-item-muted',
                )}
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate text-sm">
                    {hit.title}
                    {hit.heading ? (
                      <span className="text-foreground-muted"> · {hit.heading}</span>
                    ) : null}
                  </span>
                  <span className="shrink-0 text-2xs text-foreground-muted">
                    {hit.group}
                  </span>
                </span>
                <span className="line-clamp-2 text-xs text-foreground-muted">{hit.summary}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 py-8 text-center text-xs text-foreground-muted">
            {query.trim() ? t('empty') : t('hint')}
          </p>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-border px-3 py-2">
        <span className="text-2xs text-foreground-muted">{t('keyboardHint')}</span>

        {answerEnabled ? (
          mode === 'answer' ? (
            <button
              type="button"
              onClick={backToResults}
              className="ui-btn-ghost ui-btn-capsule-hover ui-btn-motion inline-flex h-8 shrink-0 items-center rounded-2xl px-2.5 text-xs text-foreground-muted transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {t('back')}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void ask()}
              disabled={!query.trim()}
              className="ui-btn-subtle ui-btn-motion inline-flex h-8 shrink-0 items-center rounded-2xl px-2.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-50"
            >
              {t('ask')}
            </button>
          )
        ) : null}
      </div>
    </dialog>
  );
}

function SearchIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle cx="7" cy="7" r="4.25" stroke="currentColor" strokeWidth="1.4" />
      <path d="m10.25 10.25 3 3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}
