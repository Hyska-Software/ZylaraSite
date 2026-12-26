'use client';

import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent as ReactPointerEvent, ReactElement } from 'react';
import { Link, usePathname } from '@/i18n/navigation';
import { localeLabels, locales, type Locale } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import { DURATION, EASE_SWIFT } from '@/lib/motion';

/** Atraso para atravessar o respiro entre o gatilho e o painel sem fechar. */
const CLOSE_DELAY = 140;

type Props = {
  className?: string;
  /** Borda no gatilho: páginas legais sim, navbar não (lá o item vive do hover). */
  bordered?: boolean;
  /** Lado do gatilho em que o painel se alinha; na navbar ele encosta à direita. */
  align?: 'start' | 'end';
  /** Abre acima do gatilho — usado no menu mobile, preso ao rodapé do painel. */
  side?: 'bottom' | 'top';
};

/**
 * Seletor de idioma em dropdown, com a bandeira e o nome de cada idioma.
 *
 * O gatilho usa a cápsula neutra do design system (`.ui-btn-ghost`,
 * `.ui-btn-capsule-hover` e `.ui-btn-motion`): sem borda em repouso, fundo só no
 * hover e seta que gira ao abrir. O painel usa `.ui-popover`, com hairline inset
 * e elevação.
 *
 * Acessibilidade: abre no hover (só ponteiro de mouse), no clique e por teclado
 * (ArrowDown/ArrowUp já com o foco no idioma atual), fecha com Esc devolvendo o
 * foco ao gatilho, e ArrowUp/Down/Home/End percorrem as opções. Cada opção é um
 * `Link` do next-intl, que mantém o caminho atual — trocar o idioma não sai da
 * página. Sair com o foco fecha o painel.
 */
export function LocaleSwitcher({
  className,
  bordered = true,
  align = 'start',
  side = 'bottom',
}: Props) {
  const t = useTranslations('Nav');
  const reduced = useReducedMotion();
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef<number | null>(null);
  const focusOnOpen = useRef(false);
  const menuId = useId();

  const cancelClose = useCallback(() => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }, []);

  const scheduleClose = useCallback(() => {
    cancelClose();
    closeTimer.current = window.setTimeout(() => setOpen(false), CLOSE_DELAY);
  }, [cancelClose]);

  const openMenu = useCallback(() => {
    cancelClose();
    setOpen(true);
  }, [cancelClose]);

  const options = useCallback(
    () => Array.from(panelRef.current?.querySelectorAll<HTMLAnchorElement>('a[href]') ?? []),
    [],
  );

  // Teclado: o painel abre já no idioma atual, que é o ponto de partida óbvio.
  useEffect(() => {
    if (!open || !focusOnOpen.current) return;
    focusOnOpen.current = false;
    const links = options();
    (links.find((link) => link.getAttribute('aria-current') === 'true') ?? links[0])?.focus();
  }, [open, options]);

  // Esc fecha de qualquer ponto do painel e devolve o foco ao gatilho.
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

  useEffect(() => () => cancelClose(), [cancelClose]);

  // Trocar de idioma (ou de página) fecha o painel.
  useEffect(() => {
    setOpen(false);
  }, [pathname, locale]);

  // No toque não há hover: só o ponteiro de mouse abre ao passar por cima, o que
  // evita o vai-e-vem de abrir no mouseenter e fechar no clique do mesmo toque.
  function onPointerEnter(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'mouse') openMenu();
  }

  function onPointerLeave(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'mouse') scheduleClose();
  }

  function onTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    focusOnOpen.current = true;
    openMenu();
  }

  function onPanelKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const links = options();
    if (links.length === 0) return;
    const current = links.findIndex((link) => link === document.activeElement);

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      links[(current + 1) % links.length]?.focus();
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      links[(current - 1 + links.length) % links.length]?.focus();
      return;
    }
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      links[event.key === 'Home' ? 0 : links.length - 1]?.focus();
    }
  }

  return (
    <div
      ref={rootRef}
      className={cn('relative', className)}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onBlur={(event) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
        setOpen(false);
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`${t('switchLanguage')}: ${localeLabels[locale].label}`}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={onTriggerKeyDown}
        className={cn(
          'ui-btn-capsule-hover ui-btn-motion inline-flex h-9 items-center gap-2 rounded-2xl px-2.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
          bordered ? 'ui-btn-outline' : 'ui-btn-ghost',
          open && 'ui-btn-active',
        )}
      >
        <LocaleFlag locale={locale} />
        <span className="font-medium tracking-wide">{localeLabels[locale].short}</span>
        <LocaleChevron className={open ? 'rotate-180' : undefined} />
      </button>

      <AnimatePresence initial={false}>
        {open ? (
          <div
            className={cn(
              'absolute z-50 w-56',
              side === 'top' ? 'bottom-full pb-2' : 'top-full pt-2',
              align === 'end' ? 'right-0' : 'left-0',
            )}
          >
            <motion.div
              ref={panelRef}
              id={menuId}
              initial={reduced ? false : { opacity: 0, y: side === 'top' ? 6 : -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: side === 'top' ? 6 : -6 }}
              transition={{ duration: reduced ? 0 : DURATION.menuIn, ease: EASE_SWIFT }}
              onKeyDown={onPanelKeyDown}
              className="ui-popover p-1.5"
            >
              <ul>
                {locales.map((value) => {
                  const active = value === locale;
                  const meta = localeLabels[value];

                  return (
                    <li key={value}>
                      <Link
                        href={pathname}
                        locale={value}
                        hrefLang={meta.htmlLang}
                        lang={meta.htmlLang}
                        aria-current={active ? 'true' : undefined}
                        onClick={() => setOpen(false)}
                        className={cn(
                          'ui-menu-item flex items-center gap-2.5 px-2.5 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent',
                          active && 'font-medium',
                        )}
                      >
                        <LocaleFlag locale={value} />
                        <span className="flex-1">{meta.label}</span>
                        {active ? <CheckIcon /> : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/**
 * Bandeira em SVG, não emoji: o Windows não desenha emoji de bandeira (sai
 * "US"/"BR" em letras), então o mapa de caracteres regionais não serve aqui.
 * Os desenhos são simplificados — listras e estrelas do lado americano,
 * losango e círculo do brasileiro, estrela grande e quatro pequenas do chinês —
 * para continuarem legíveis a 20×14px.
 *
 * `Record<Locale, …>` é proposital: acrescentar um idioma em `routing.ts` sem
 * desenhar a bandeira quebra o `typecheck`, em vez de cair no desenho errado.
 */
const flags: Record<Locale, () => ReactElement> = {
  en: UsFlag,
  'pt-BR': BrazilFlag,
  'zh-CN': ChinaFlag,
};

function LocaleFlag({ locale }: { locale: Locale }) {
  const Flag = flags[locale];

  return (
    <span
      className="inline-flex shrink-0 overflow-hidden rounded-[3px] ring-1 ring-border ring-inset"
    >
      <svg viewBox="0 0 20 14" width="20" height="14" aria-hidden="true" className="block">
        <Flag />
      </svg>
    </span>
  );
}

/** Estrela de cinco pontas; `inner` é a razão do raio interno das oficiais. */
function Star({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  const points = Array.from({ length: 10 }, (_, index) => {
    const radius = index % 2 === 0 ? r : r * 0.42;
    const angle = (Math.PI / 5) * index - Math.PI / 2;
    return `${(cx + radius * Math.cos(angle)).toFixed(2)},${(cy + radius * Math.sin(angle)).toFixed(2)}`;
  }).join(' ');

  return <polygon points={points} fill="#ffde00" />;
}

function ChinaFlag() {
  return (
    <>
      <rect width="20" height="14" fill="#de2910" />
      <Star cx={5} cy={5} r={2.8} />
      <Star cx={8.4} cy={2.5} r={0.95} />
      <Star cx={9.6} cy={4.4} r={0.95} />
      <Star cx={9.6} cy={6.4} r={0.95} />
      <Star cx={8.4} cy={8.1} r={0.95} />
    </>
  );
}

function UsFlag() {
  // 13 listras nas proporções oficiais; o encontrão de 0.01 evita emenda visível.
  const stripe = 14 / 13;

  return (
    <>
      <rect width="20" height="14" fill="#ffffff" />
      {[0, 2, 4, 6, 8, 10, 12].map((index) => (
        <rect key={index} y={index * stripe} width="20" height={stripe + 0.01} fill="#b22234" />
      ))}
      <rect width="8" height={stripe * 7} fill="#3c3b6e" />
      {[
        [1.7, 1.8],
        [4.2, 1.8],
        [6.7, 1.8],
        [2.95, 3.6],
        [5.45, 3.6],
        [1.7, 5.4],
        [4.2, 5.4],
        [6.7, 5.4],
      ].map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={0.55} fill="#ffffff" />
      ))}
    </>
  );
}

function BrazilFlag() {
  return (
    <>
      <rect width="20" height="14" fill="#009c3b" />
      <polygon points="10,2 17.6,7 10,12 2.4,7" fill="#ffdf00" />
      <circle cx="10" cy="7" r="2.6" fill="#002776" />
      <path
        d="M7.75 8.1Q10 5.6 12.35 6.35"
        fill="none"
        stroke="#ffffff"
        strokeWidth="0.55"
        strokeLinecap="round"
      />
    </>
  );
}

function LocaleChevron({ className }: { className?: string }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
      className={cn('shrink-0 transition-transform duration-150', className)}
    >
      <path
        d="M3 4.75 6 7.75l3-3"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
      className="shrink-0 text-accent"
    >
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
