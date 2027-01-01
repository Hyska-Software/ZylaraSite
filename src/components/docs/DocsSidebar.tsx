'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { DocsChrome } from '@/content/docs/types';
import { Link, usePathname } from '@/i18n/navigation';
import { AgentIcon } from '@/components/agents/AgentIcon';
import { SearchTrigger } from '@/components/search/SearchTrigger';
import { cn } from '@/lib/cn';
import type { DocsNavGroup } from '@/lib/docs';

type SidebarProps = {
  groups: readonly DocsNavGroup[];
  chrome: DocsChrome;
  repoUrl: string;
};

const groupIcons = [
  'launcher',
  'assistant',
  'engineer',
  'coder',
  'designer',
  'archivist',
  'guardian',
] as const;
export function DocsSidebar({ groups, chrome, repoUrl }: SidebarProps) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const pathname = usePathname();
  const scrollContainer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const group = groups.find((group) => group.pages.some((page) => page.href === pathname));
    if (!group) return;
    setCollapsed((current) => {
      if (!current.has(group.id)) return current;
      const next = new Set(current);
      next.delete(group.id);
      return next;
    });
    const frame = requestAnimationFrame(() => {
      const container = scrollContainer.current;
      const active = container?.querySelector('[aria-current="page"]');
      if (!container || !active) return;
      const top = active.getBoundingClientRect().top - container.getBoundingClientRect().top;
      if (top < 135 || top > container.clientHeight - 44)
        container.scrollTop += top - container.clientHeight / 2;
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname, groups]);

  function toggle(id: string) {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <aside className="border-border hidden border-r lg:block">
      <div
        ref={scrollContainer}
        className="sticky top-16 flex max-h-[calc(100dvh-4rem)] scrollbar-none flex-col gap-5 overflow-y-auto pr-5 pb-10"
      >
        <div className="bg-background sticky top-0 z-10 space-y-4 pt-7 pb-1">
          <div className="flex items-center justify-between">
            <Link
              href="/docs"
              className="hover:text-accent-ink text-lg font-semibold tracking-tight"
            >
              {chrome.label}
            </Link>
            <a
              href={repoUrl}
              target="_blank"
              rel="noreferrer noopener"
              aria-label={chrome.repository}
              className="ui-menu-item ui-menu-item-muted focus-visible:outline-accent inline-flex size-8 items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <GitHubIcon />
            </a>
          </div>
          {pathname !== '/docs' && <SearchTrigger variant="docs" />}
        </div>

        <nav aria-label={chrome.nav} className="flex flex-col gap-4">
          {groups.map((group, index) => {
            const open = !collapsed.has(group.id);

            return (
              <div key={group.id}>
                <button
                  type="button"
                  onClick={() => toggle(group.id)}
                  aria-expanded={open}
                  className="group focus-visible:outline-accent flex w-full cursor-pointer items-center gap-2 rounded-xl px-1.5 py-1.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  <AgentIcon id={groupIcons[index] ?? 'scout'} size={24} />
                  <span className="group-hover:text-accent-ink mr-auto text-sm font-semibold transition-colors">
                    {group.label}
                  </span>
                  <ChevronIcon
                    className={cn(
                      'text-foreground-muted transition-transform duration-200',
                      open && 'rotate-180',
                    )}
                  />
                </button>

                {open ? (
                  <ul className="border-border mt-1 ml-4 flex flex-col gap-0.5 border-l pl-2">
                    {group.pages.map((page) => (
                      <NavLink
                        key={page.slug}
                        href={page.href}
                        title={page.title}
                        active={page.href === pathname}
                      />
                    ))}
                  </ul>
                ) : null}
              </div>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}

/** Versão móvel para telas pequenas: um botão com a página atual e a lista. */
export function DocsMobileNav({ groups, chrome }: Omit<SidebarProps, 'repoUrl'>) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const panelId = useId();
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent | FocusEvent) {
      if (!wrap.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, [open]);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <div
      ref={wrap}
      className="lg:hidden"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((value) => !value)}
        className="ui-btn-capsule ui-btn-motion focus-visible:outline-accent inline-flex h-10 w-fit items-center gap-2 rounded-2xl px-3 text-xs focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <MenuIcon />
        <span>{open ? chrome.closeMenu : chrome.menu}</span>
        <ChevronIcon className={cn('text-foreground-muted', open && 'rotate-180')} />
      </button>

      {open ? (
        <nav
          id={panelId}
          aria-label={chrome.nav}
          className="ui-popover absolute inset-x-0 top-full flex max-h-[calc(100dvh-9rem)] flex-col gap-4 overflow-y-auto overscroll-contain p-4"
        >
          {groups.map((group, index) => (
            <div key={group.id} className="flex flex-col gap-1">
              <p className="flex items-center gap-2 px-1 text-sm font-semibold">
                <AgentIcon id={groupIcons[index] ?? 'scout'} size={24} />
                {group.label}
              </p>
              <ul className="flex flex-col gap-0.5">
                {group.pages.map((page) => (
                  <li key={page.slug}>
                    <Link
                      onClick={() => setOpen(false)}
                      href={page.href}
                      aria-current={page.href === pathname ? 'page' : undefined}
                      className="ui-menu-item ui-menu-item-muted focus-visible:outline-accent block px-2 py-1.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
                    >
                      {page.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      ) : null}
    </div>
  );
}

function NavLink({ href, title, active }: { href: string; title: string; active: boolean }) {
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'ui-menu-item ui-menu-item-muted focus-visible:outline-accent flex items-center gap-2 px-2 py-1.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-[-2px]',
          active && 'font-medium',
        )}
      >
        <span className="min-w-0 text-pretty">{title}</span>
      </Link>
    </li>
  );
}

function MenuIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2.5 5h11M2.5 11h11" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function ChevronIcon({ className }: { className?: string }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
      className={cn('shrink-0 transition-transform duration-150', className)}
    >
      <path
        d="M3.5 5.5 7 9l3.5-3.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.4 7.4 0 0 1 2-.27c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}
