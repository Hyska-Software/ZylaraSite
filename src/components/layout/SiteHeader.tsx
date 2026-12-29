'use client';

import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { AccountLink } from '@/components/account/AccountLink';
import { Logo } from '@/components/brand/Logo';
import { LocaleSwitcher } from '@/components/layout/LocaleSwitcher';
import { ButtonLink, ExternalButtonLink, IconButton } from '@/components/ui/Button';
import { Link, usePathname } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { DURATION, EASE_SWIFT } from '@/lib/motion';
import { site } from '@/lib/site';

/**
 * Links principais do site.
 *
 * Product, Pricing e Changelog apontam para as rotas que serão criadas em
 * `/product`, `/pricing` e `/changelog`; Docs mantém o destino atual. Como essas
 * rotas ainda não existem, só Docs recebe prefetch (evita 404 em cada página).
 * Os rótulos vivem em `messages/*` (`Nav.product`, `Nav.pricing`, `Nav.docs`,
 * `Nav.changelog`, `Nav.console`) para acompanhar o idioma ativo. Console leva
 * o usuário ao console de créditos e cobrança (`/billing`).
 */
const NAV_ITEMS = [
  { key: 'product', href: '/product' },
  { key: 'pricing', href: '/pricing' },
  { key: 'docs', href: '/docs' },
  { key: 'changelog', href: '/changelog' },
  { key: 'console', href: '/billing' },
] as const;

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Cabeçalho do site: marca à esquerda, navegação principal centralizada e ações
 * à direita (GitHub, conta e Download). O seletor de idioma fica no canto
 * direito da barra, fora do container central; a faixa que ele ocupa é
 * reservada pelas ações (`sm:locale-rail-clearance`). O tema é fixo em escuro;
 * não há seletor de tema. No mobile, a navegação abre em um painel sobreposto
 * com os mesmos links e os controles de idioma/GitHub/conta.
 */
export function SiteHeader() {
  const t = useTranslations('Nav');
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  const closeMenu = useCallback(() => {
    setOpen(false);
  }, []);

  // Esc fecha, Tab fica contido no painel e o foco volta ao gatilho.
  useEffect(() => {
    if (!open) return;

    const panel = panelRef.current;
    const focusables = () =>
      Array.from(
        panel?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])') ?? [],
      ).filter((element) => element.offsetParent !== null);

    focusables()[0]?.focus();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
        return;
      }
      if (event.key !== 'Tab') return;

      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  // Trocar de página/idioma fecha o painel.
  useEffect(() => {
    setOpen(false);
  }, [pathname, locale]);

  // Ao cruzar o breakpoint desktop o painel deixa de existir; fecha o estado.
  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)');
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) setOpen(false);
    };
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-border bg-background/90 backdrop-blur-md [container-type:inline-size]">
        <div className="container-page relative grid h-16 grid-cols-[auto_1fr_auto] items-center gap-3 sm:gap-4 lg:grid-cols-[1fr_auto_1fr]">
          <Link
            href="/"
            aria-label="Zylara"
            className="justify-self-start rounded-xl transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <Logo />
          </Link>

          <nav aria-label={t('mainNav')} className="hidden justify-center lg:flex">
            <ul className="flex items-center gap-1">
              {NAV_ITEMS.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      prefetch={item.href === '/docs'}
                      aria-current={active ? 'page' : undefined}
                      className="ui-menu-item inline-flex h-9 items-center rounded-2xl px-3.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      {t(item.key)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="flex items-center justify-end justify-self-end gap-1.5 sm:gap-2 sm:locale-rail-clearance">
            <span className="hidden sm:inline-flex">
              <ExternalButtonLink href={site.repoUrl} variant="ghost" size="md">
                <GitHubIcon />
                <span>{t('github')}</span>
              </ExternalButtonLink>
            </span>

            <AccountLink className="hidden sm:inline-flex" />

            <ButtonLink
              href="/download"
              variant="primary"
              size="md"
              aria-current={pathname === '/download' ? 'page' : undefined}
            >
              {t('download')}
            </ButtonLink>

            <IconButton
              ref={triggerRef}
              variant="ghost"
              size="md"
              aria-expanded={open}
              aria-controls={panelId}
              aria-label={open ? t('closeMenu') : t('openMenu')}
              onClick={() => setOpen((value) => !value)}
              className="lg:hidden"
            >
              {open ? <CloseIcon /> : <MenuIcon />}
            </IconButton>
          </div>
        </div>

        {/* Utilitário do canto: o seletor de idioma sai do container central e
            fica ancorado à direita da barra, fora do conteúdo principal. */}
        <div className="pointer-events-none absolute right-0 top-0 hidden h-16 items-center pr-3 sm:flex md:pr-4">
          <LocaleSwitcher className="pointer-events-auto" bordered={false} align="end" />
        </div>

        <AnimatePresence initial={false}>
          {open ? (
            <motion.div
              key="mobile-nav"
              id={panelId}
              ref={panelRef}
              initial={reduced ? false : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={{ duration: reduced ? 0 : DURATION.menuIn, ease: EASE_SWIFT }}
              className="absolute inset-x-0 top-full z-50 max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-border bg-background shadow-float lg:hidden"
            >
              <nav aria-label={t('mobileNav')} className="container-page flex flex-col py-4">
                <ul className="flex flex-col gap-1">
                  {NAV_ITEMS.map((item) => {
                    const active = isActive(pathname, item.href);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          prefetch={item.href === '/docs'}
                          onClick={closeMenu}
                          aria-current={active ? 'page' : undefined}
                          className="ui-menu-item flex h-11 items-center rounded-2xl px-3 text-base font-medium focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
                        >
                          {t(item.key)}
                        </Link>
                      </li>
                    );
                  })}
                </ul>

                <div className="mt-4 flex items-center gap-2 border-t border-border pt-4">
                  <LocaleSwitcher bordered={false} side="top" align="start" />
                  <ExternalButtonLink
                    href={site.repoUrl}
                    variant="secondary"
                    size="md"
                    className="flex-1"
                  >
                    <GitHubIcon />
                    <span>{t('github')}</span>
                  </ExternalButtonLink>
                </div>

                <AccountLink variant="full" className="mt-2" />
              </nav>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </header>

      {/* Backdrop fica fora do header (backdrop-filter criaria um containing
          block para `fixed`) e cobre só a área abaixo da barra. */}
      {open ? (
        <button
          type="button"
          aria-hidden="true"
          tabIndex={-1}
          onClick={() => {
            setOpen(false);
            triggerRef.current?.focus();
          }}
          className="fixed inset-0 top-16 z-40 cursor-default bg-background/70 backdrop-blur-sm lg:hidden"
        />
      ) : null}
    </>
  );
}

function MenuIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path d="M3 6h12M3 12h12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path
        d="M4.5 4.5l9 9m0-9l-9 9"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className="shrink-0">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.4 7.4 0 0 1 2-.27c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}
