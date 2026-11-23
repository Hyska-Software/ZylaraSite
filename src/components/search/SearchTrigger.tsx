'use client';

import { useTranslations } from 'next-intl';

import { useSearch } from '@/components/search/SearchProvider';
import { cn } from '@/lib/cn';

/**
 * Botão que abre a paleta.
 *
 * Dois lugares, um comportamento: `docs` reproduz a pílula que a documentação
 * já tinha no topo da coluna, e `header` é a versão compacta da navbar. Os
 * rótulos vêm do namespace `Search`; quem quiser trocar o texto mexe em um
 * lugar só, nos três catálogos.
 */
export function SearchTrigger({
  variant = 'header',
  className,
}: {
  variant?: 'header' | 'docs';
  className?: string;
}) {
  const t = useTranslations('Search');
  const { open } = useSearch();

  return (
    <button
      type="button"
      onClick={() => open()}
      aria-label={t('open')}
      aria-keyshortcuts="Control+K Meta+K"
      className={cn(
        'flex items-center gap-2 rounded-full border border-border bg-surface-raised text-xs text-foreground-muted transition-colors duration-150 hover:border-border-strong hover:text-foreground',
        variant === 'docs' ? 'h-9 w-full px-3 lg:ml-auto lg:w-56' : 'h-8 px-3',
        className,
      )}
    >
      <SearchGlyph />
      <span className="truncate">{t('label')}</span>
      <kbd className="ml-auto hidden shrink-0 font-mono text-2xs text-foreground-subtle sm:block">
        {t('keycap')}
      </kbd>
    </button>
  );
}

function SearchGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="shrink-0">
      <circle cx="7" cy="7" r="4.25" stroke="currentColor" strokeWidth="1.4" />
      <path d="m10.25 10.25 3 3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}
