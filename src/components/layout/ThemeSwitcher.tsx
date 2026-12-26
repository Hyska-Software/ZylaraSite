'use client';

import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { cn } from '@/lib/cn';
import { DURATION, EASE_SWIFT } from '@/lib/motion';
import { defaultThemeMode, themes, type ThemeMode, type ThemeName } from '@/lib/theme';

const STORAGE_KEY = 'zylara-theme';
const MODES: ThemeMode[] = ['light', 'dark', 'system'];

function isThemeMode(value: string | null): value is ThemeMode {
  return value === 'light' || value === 'dark' || value === 'system';
}

function systemTheme(): ThemeName {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function resolveTheme(mode: ThemeMode): ThemeName {
  return mode === 'system' ? systemTheme() : mode;
}

function applyTheme(mode: ThemeMode) {
  const resolved = resolveTheme(mode);
  const root = document.documentElement;

  root.classList.toggle('dark', resolved === 'dark');
  root.style.colorScheme = resolved;
  root.dataset.theme = resolved;
  root.dataset.themeMode = mode;

  const background = themes[resolved].background;
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    meta.content = background;
  }
}

/**
 * Seletor de tema do site (Claro / Escuro / Sistema).
 *
 * O tema inicial é aplicado antes da pintura pelo script inline do layout;
 * este componente só lê a preferência persistida, escuta o `prefers-color-scheme`
 * no modo Sistema e grava a escolha em `localStorage`.
 */
export function ThemeSwitcher({
  className,
  showLabel = false,
  side = 'bottom',
  align = 'end',
}: {
  className?: string;
  showLabel?: boolean;
  side?: 'bottom' | 'top';
  align?: 'start' | 'end';
}) {
  const t = useTranslations('Theme');
  const reduced = useReducedMotion();
  const [mode, setMode] = useState<ThemeMode>(defaultThemeMode);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  // Lê a escolha persistida e aplica já no primeiro efeito do client.
  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(STORAGE_KEY);
    } catch {
      // localStorage bloqueado: mantém o padrão do sistema.
    }
    const next: ThemeMode = isThemeMode(stored) ? stored : defaultThemeMode;
    setMode(next);
    applyTheme(next);
  }, []);

  // No modo Sistema, acompanha a mudança do SO em tempo real.
  useEffect(() => {
    if (mode !== 'system') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme('system');
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [mode]);

  const options = useCallback(
    () => Array.from(panelRef.current?.querySelectorAll<HTMLButtonElement>('button[role="menuitemradio"]') ?? []),
    [],
  );

  // Abre pelo teclado já com o foco na opção atual.
  useEffect(() => {
    if (!open) return;
    const selected = options().find((button) => button.getAttribute('aria-checked') === 'true');
    selected?.focus();
  }, [open, options]);

  // Esc fecha de qualquer lugar do painel e devolve o foco ao gatilho.
  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  function choose(next: ThemeMode) {
    setMode(next);
    setOpen(false);
    applyTheme(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Sem persistência, a escolha continua valendo nesta aba.
    }
    triggerRef.current?.focus();
  }

  function onTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    setOpen(true);
  }

  function onPanelKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const buttons = options();
    if (buttons.length === 0) return;
    const current = buttons.findIndex((button) => button === document.activeElement);

    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      event.preventDefault();
      buttons[(current + 1) % buttons.length]?.focus();
      return;
    }
    if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      event.preventDefault();
      buttons[(current - 1 + buttons.length) % buttons.length]?.focus();
      return;
    }
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      buttons[event.key === 'Home' ? 0 : buttons.length - 1]?.focus();
    }
  }

  const label = t(mode);

  return (
    <div
      ref={rootRef}
      className={cn('relative', className)}
      onBlur={(event) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
        setOpen(false);
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`${t('switch')}: ${label}`}
        title={`${t('switch')}: ${label}`}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={onTriggerKeyDown}
        className={cn(
          'ui-btn-ghost ui-btn-capsule-hover ui-btn-motion inline-flex h-9 items-center justify-center gap-2 rounded-2xl text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
          showLabel ? 'w-full justify-start px-3' : 'w-9 px-0',
          open && 'ui-btn-active',
        )}
      >
        <ModeIcon mode={mode} />
        {showLabel ? <span>{label}</span> : null}
      </button>

      <AnimatePresence initial={false}>
        {open ? (
          <div
            className={cn(
              'absolute z-50 w-44',
              side === 'top' ? 'bottom-full pb-2' : 'top-full pt-2',
              align === 'end' ? 'right-0' : 'left-0',
            )}
          >
            <motion.div
              ref={panelRef}
              id={menuId}
              role="menu"
              aria-label={t('label')}
              initial={reduced ? false : { opacity: 0, y: side === 'top' ? 6 : -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: side === 'top' ? 6 : -6 }}
              transition={{ duration: reduced ? 0 : DURATION.menuIn, ease: EASE_SWIFT }}
              onKeyDown={onPanelKeyDown}
              className="ui-popover p-1.5"
            >
              {MODES.map((value) => {
                const active = value === mode;
                return (
                  <button
                    key={value}
                    type="button"
                    role="menuitemradio"
                    aria-checked={active}
                    onClick={() => choose(value)}
                    className={cn(
                      'ui-menu-item flex h-9 w-full items-center gap-2.5 px-2.5 text-left text-sm focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent',
                      active && 'font-medium',
                    )}
                  >
                    <ModeIcon mode={value} />
                    <span className="flex-1">{t(value)}</span>
                    {active ? <CheckIcon /> : null}
                  </button>
                );
              })}
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function ModeIcon({ mode }: { mode: ThemeMode }) {
  if (mode === 'light') {
    return (
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="shrink-0">
        <circle cx="8" cy="8" r="2.85" stroke="currentColor" strokeWidth="1.35" />
        <path
          d="M8 1.75v1.4M8 12.85v1.4M1.75 8h1.4M12.85 8h1.4M3.58 3.58l.99.99M11.43 11.43l.99.99M12.42 3.58l-.99.99M4.57 11.43l-.99.99"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (mode === 'dark') {
    return (
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="shrink-0">
        <path
          d="M13.2 10.3A5.5 5.5 0 0 1 5.7 2.8a5.5 5.5 0 1 0 7.5 7.5Z"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="shrink-0">
      <rect x="2" y="2.75" width="12" height="8.25" rx="1.5" stroke="currentColor" strokeWidth="1.35" />
      <path d="M5.5 13.25h5M8 11v2.25" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true" className="shrink-0 text-accent">
      <path
        d="M2.25 6.25 4.75 8.75 9.75 3.25"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
