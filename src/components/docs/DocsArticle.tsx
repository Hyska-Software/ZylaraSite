import type { DocBlock, DocPage, DocsChrome } from '@/content/docs/types';
import { DocListView, DocTable } from '@/components/docs/DocBlocks';
import { DocsCode } from '@/components/docs/DocsCode';
import { DocsInline } from '@/components/docs/DocsInline';
import { DocsInstallers } from '@/components/docs/DocsInstallers';
import { DocsToc } from '@/components/docs/DocsToc';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import type { DocsPageLink, DocsTocItem } from '@/lib/docs';
import type { LatestRelease } from '@/lib/site';

/**
 * Corpo de uma página da documentação.
 *
 * Três colunas na tela larga: navegação (no layout), prosa com largura de
 * leitura (`max-w-3xl`) e índice "Nesta página". Em telas menores o índice vira
 * um bloco recolhível acima do texto — nunca some, só muda de lugar.
 *
 * Os blocos vêm do Markdown do acervo (`user-docs/`); este componente é o único
 * lugar que decide tipografia, espaçamento e tokens, então uma página nova não
 * precisa de CSS próprio.
 */
export function DocsArticle({
  page,
  toc,
  chrome,
  release,
  previous,
  next,
}: {
  page: DocPage;
  toc: readonly DocsTocItem[];
  chrome: DocsChrome;
  /** Só é resolvida quando a página tem um bloco `:::downloads`. */
  release?: LatestRelease | null;
  previous?: DocsPageLink;
  next?: DocsPageLink;
}) {
  const sections = groupBlocks(page.blocks);
  const Heading = page.slug ? 'h1' : 'h2';

  return (
    <div className="grid grid-cols-1 gap-8 pb-20 xl:grid-cols-[minmax(0,1fr)_13rem] 2xl:gap-14">
      <article className="max-w-3xl min-w-0 [overflow-wrap:anywhere]">
        {page.slug && (
          <div className="text-foreground-muted mb-6 flex items-center gap-2 text-sm">
            <Link href="/docs" className="hover:text-accent-ink">
              {chrome.nav}
            </Link>
            <span aria-hidden="true">/</span>
            <span>{page.title}</span>
          </div>
        )}
        <Heading
          className={cn(
            'font-semibold tracking-tighter',
            page.slug ? 'text-3xl md:text-4xl' : 'text-2xl md:text-3xl',
          )}
        >
          {page.title}
        </Heading>
        {page.slug && page.description ? (
          <p className="text-foreground/80 mt-4 text-lg">{page.description}</p>
        ) : null}

        {toc.length > 1 ? (
          <details className="ui-info-card group mt-8 px-3 py-2.5 xl:hidden">
            <summary className="text-foreground focus-visible:outline-accent flex cursor-pointer list-none items-center justify-between gap-3 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-[-2px] [&::-webkit-details-marker]:hidden">
              {chrome.onThisPage}
              <ChevronIcon className="text-foreground-muted transition-transform duration-150 group-open:rotate-180" />
            </summary>
            <DocsToc items={toc} label={chrome.onThisPage} className="mt-3 pb-1" />
          </details>
        ) : null}

        {sections.map((section, index) => (
          <div key={section.heading?.id ?? `intro-${index}`}>
            {section.heading ? (
              <section aria-labelledby={section.heading.id} className="mt-12">
                <h2
                  id={section.heading.id}
                  className="text-foreground text-2xl font-semibold tracking-tight max-lg:scroll-mt-14"
                >
                  <a href={`#${section.heading.id}`} className="group hover:text-accent-ink">
                    {section.heading.text}
                    <span
                      aria-hidden="true"
                      className="text-accent ml-2 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
                    >
                      #
                    </span>
                  </a>
                </h2>
                <div className="mt-4 flex flex-col gap-4">
                  {section.body.map((block, blockIndex) => (
                    <DocBlockView
                      key={blockIndex}
                      block={block}
                      chrome={chrome}
                      release={release}
                    />
                  ))}
                </div>
              </section>
            ) : (
              <div className="mt-8 flex flex-col gap-4">
                {section.body.map((block, blockIndex) => (
                  <DocBlockView key={blockIndex} block={block} chrome={chrome} release={release} />
                ))}
              </div>
            )}
          </div>
        ))}

        <DocsPager chrome={chrome} previous={previous} next={next} />
      </article>

      <div className="hidden xl:block">
        <DocsToc
          items={toc}
          label={chrome.onThisPage}
          className="sticky top-24 max-h-[calc(100dvh-8rem)] overflow-y-auto"
        />
      </div>
    </div>
  );
}

type Section = { heading?: { id: string; text: string }; body: DocBlock[] };

/** Agrupa o fluxo do Markdown em seções `##`: o que vem antes é a abertura. */
function groupBlocks(blocks: readonly DocBlock[]): Section[] {
  const sections: Section[] = [];
  let current: Section = { body: [] };

  for (const block of blocks) {
    if (block.type === 'h2') {
      sections.push(current);
      current = { heading: { id: block.id, text: block.text }, body: [] };
      continue;
    }

    current.body.push(block);
  }

  sections.push(current);
  return sections.filter((section) => section.heading || section.body.length > 0);
}

function DocBlockView({
  block,
  chrome,
  release,
}: {
  block: DocBlock;
  chrome: DocsChrome;
  release?: LatestRelease | null;
}) {
  switch (block.type) {
    case 'h3':
      return (
        <h3
          id={block.id}
          className="text-foreground mt-4 text-lg font-semibold tracking-tight max-lg:scroll-mt-14"
        >
          {block.text}
        </h3>
      );

    case 'p':
      return (
        <p className="text-foreground/85 text-[1rem] leading-[1.8]">
          <DocsInline nodes={block.content} />
        </p>
      );

    case 'list':
      return <DocListView list={block.list} />;

    case 'table':
      return <DocTable block={block} />;

    case 'code':
      return (
        <DocsCode
          tabs={[{ label: block.lang || 'text', code: block.code }]}
          copyLabel={chrome.copy}
          copiedLabel={chrome.copied}
        />
      );

    case 'slot':
      // Sem release (fetch falhou no build), o bloco simplesmente não aparece:
      // melhor do que um card vazio ou com link inventado.
      if (block.name === 'downloads' && release) {
        return <DocsInstallers release={release} chrome={chrome} />;
      }
      return null;
  }
}

function DocsPager({
  chrome,
  previous,
  next,
}: {
  chrome: DocsChrome;
  previous?: DocsPageLink;
  next?: DocsPageLink;
}) {
  if (!previous && !next) return null;

  return (
    <nav
      aria-label={chrome.pagination}
      className="border-border mt-12 flex flex-col gap-3 border-t pt-6 sm:flex-row sm:justify-between"
    >
      {previous ? <PagerLink item={previous} label={chrome.previous} direction="previous" /> : null}
      {next ? <PagerLink item={next} label={chrome.next} direction="next" /> : null}
    </nav>
  );
}

function PagerLink({
  item,
  label,
  direction,
}: {
  item: DocsPageLink;
  label: string;
  direction: 'previous' | 'next';
}) {
  return (
    <Link
      href={item.href}
      className={cn(
        'group hover:text-accent-ink focus-visible:outline-accent flex min-w-0 flex-col gap-1 py-2 focus-visible:outline-2 focus-visible:outline-offset-2',
        direction === 'next' ? 'sm:ml-auto sm:items-end sm:text-right' : 'sm:items-start',
      )}
    >
      <span className="text-foreground-muted inline-flex items-center gap-1.5 text-xs font-medium">
        {direction === 'previous' ? <ArrowIcon /> : null}
        {label}
        {direction === 'next' ? <ArrowIcon className="rotate-180" /> : null}
      </span>
      <span className="text-base font-medium">{item.title}</span>
    </Link>
  );
}

function ArrowIcon({ className }: { className?: string }) {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
      className={cn('shrink-0', className)}
    >
      <path
        d="M7.5 2.5 4 6l3.5 3.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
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
      className={cn('shrink-0', className)}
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
