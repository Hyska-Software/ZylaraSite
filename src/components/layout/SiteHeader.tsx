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

export function SiteHeader() {
  const t = useTranslations('Nav');
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState<string | null>(null);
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
      <header className="sticky top-0 z-50 px-2 pt-2 sm:px-5">
        <div className="ring-border ring-1 ring-inset bg-surface/90 relative mx-auto flex h-14 max-w-[76rem] items-center justify-between gap-2 rounded-3xl pr-2 pl-4 shadow-sm backdrop-blur-xl sm:pr-2.5 sm:pl-5">
          <Link
            href="/"
            aria-label="Zylara"
            className="focus-visible:outline-accent inline-flex shrink-0 rounded-xl transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <Logo size={28} />
          </Link>

          <nav aria-label={t('mainNav')} className="hidden lg:flex">
            <ul
              className="flex items-center gap-1"
              onMouseLeave={() => setHighlight(null)}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setHighlight(null);
              }}
            >
              {NAV_ITEMS.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      prefetch={item.href === '/docs'}
                      aria-current={active ? 'page' : undefined}
                      onMouseEnter={() => setHighlight(item.href)}
                      onFocus={() => setHighlight(item.href)}
                      className="text-foreground-muted hover:text-foreground focus-visible:outline-accent aria-[current=page]:text-accent-ink relative isolate inline-flex h-9 items-center rounded-2xl px-3 text-sm font-medium transition-colors focus-visible:outline-2 xl:px-4"
                    >
                      {(highlight ? highlight === item.href : active) && (
                        <motion.span
                          aria-hidden="true"
                          layoutId="site-nav-highlight"
                          className={`absolute inset-0 -z-10 rounded-2xl ring-1 ring-inset ${active ? 'bg-accent-soft ring-accent/20' : 'bg-surface-hover ring-border'}`}
                          transition={{ duration: reduced ? 0 : DURATION.menuIn, ease: EASE_SWIFT }}
                        />
                      )}
                      {t(item.key)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="flex shrink-0 items-center gap-1">
            <span className="border-border hidden items-center border-r pr-2 lg:inline-flex">
              <ExternalButtonLink
                href={site.repoUrl}
                variant="ghost"
                size="md"
                className="w-9 !px-0"
                aria-label={t('github')}
              >
                <GitHubIcon />
              </ExternalButtonLink>
              <LocaleSwitcher bordered={false} align="end" />
            </span>

            <div className="hidden lg:flex">
              <AccountLink />
            </div>

            <ButtonLink
              href="/download"
              variant="primary"
              className="group"
              size="md"
              aria-current={pathname === '/download' ? 'page' : undefined}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="hidden motion-safe:transition-transform motion-safe:group-hover:translate-y-0.5 sm:block"
              >
                <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />
              </svg>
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
              <span aria-hidden="true" className="relative block size-5">
                {[false, true].map((bottom) => (
                  <motion.span
                    key={String(bottom)}
                    initial={false}
                    animate={{
                      y: open ? 0 : bottom ? 3 : -3,
                      rotate: open ? (bottom ? -45 : 45) : 0,
                    }}
                    transition={{ duration: reduced ? 0 : DURATION.menuIn, ease: EASE_SWIFT }}
                    className="absolute top-[9px] left-0.5 h-0.5 w-4 rounded-full bg-current"
                  />
                ))}
              </span>
            </IconButton>
          </div>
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
              className="ring-border ring-1 ring-inset bg-surface-raised shadow-float absolute inset-x-2 top-full z-50 mx-auto mt-2 max-h-[calc(100dvh-5rem)] max-w-lg overflow-y-auto overscroll-contain rounded-3xl lg:hidden"
            >
              <nav aria-label={t('mobileNav')} className="flex flex-col p-3">
                <ul className="flex flex-col gap-1">
                  {NAV_ITEMS.map((item, index) => {
                    const active = isActive(pathname, item.href);
                    return (
                      <motion.li
                        key={item.href}
                        initial={reduced ? false : { opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{
                          duration: reduced ? 0 : DURATION.menuIn,
                          delay: reduced ? 0 : index * 0.035,
                          ease: EASE_SWIFT,
                        }}
                      >
                        <Link
                          href={item.href}
                          prefetch={item.href === '/docs'}
                          onClick={closeMenu}
                          aria-current={active ? 'page' : undefined}
                          className="ui-menu-item focus-visible:outline-accent flex h-12 items-center justify-between rounded-2xl px-3 text-base font-medium focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
                        >
                          {t(item.key)}
                          <svg
                            width="18"
                            height="18"
                            viewBox="0 0 18 18"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                            className={active ? 'text-accent' : 'text-foreground-subtle'}
                          >
                            <path d="m7 5 4 4-4 4" />
                          </svg>
                        </Link>
                      </motion.li>
                    );
                  })}
                </ul>

                <div className="border-border mt-4 flex items-center gap-2 border-t pt-4">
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
          className="bg-background/70 fixed inset-0 top-16 z-40 cursor-default backdrop-blur-sm lg:hidden"
        />
      ) : null}
    </>
  );
}

function GitHubIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.4 7.4 0 0 1 2-.27c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}
