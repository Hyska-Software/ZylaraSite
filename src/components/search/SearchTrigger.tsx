'use client';

import { useTranslations } from 'next-intl';

import { useSearch } from '@/components/search/SearchProvider';
import { cn } from '@/lib/cn';

/** O mesmo atalho abre a busca da barra lateral e da entrada dos guias. */
export function SearchTrigger({
  variant = 'header',
  className,
}: {
  variant?: 'header' | 'docs' | 'guide';
  className?: string;
}) {
  const t = useTranslations('Search');
  const { open } = useSearch();

  return (
    <button
      type="button"
      onClick={() => open()}
      aria-keyshortcuts="Control+K Meta+K"
      className={cn(
        'text-foreground-muted hover:text-foreground focus-visible:outline-accent flex items-center gap-2 text-xs transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2',
        variant === 'guide'
          ? 'ui-field min-h-12 w-full cursor-pointer px-4 text-sm!'
          : variant === 'docs'
            ? 'ui-field h-10 w-full cursor-pointer px-3'
            : 'ui-btn-capsule ui-btn-motion h-9 px-3',
        className,
      )}
    >
      <SearchGlyph />
      <span className="truncate">{variant === 'guide' ? t('placeholder') : t('label')}</span>
      <kbd
        aria-hidden="true"
        className="bg-background text-2xs text-foreground-muted ml-auto hidden shrink-0 rounded-md px-1.5 py-0.5 font-mono sm:block"
      >
        {t('keycap')}
      </kbd>
    </button>
  );
}

function SearchGlyph() {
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
