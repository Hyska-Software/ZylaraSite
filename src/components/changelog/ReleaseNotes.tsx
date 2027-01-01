import type { DocBlock, DocList } from '@/content/docs/types';
import { DocListView, DocTable } from '@/components/docs/DocBlocks';
import { DocsCode } from '@/components/docs/DocsCode';
import { DocsInline } from '@/components/docs/DocsInline';

/**
 * Corpo Markdown das notas de versão do changelog.
 *
 * Recebe os blocos tipados de `parseMarkdownBlocks` e reaproveita os mesmos
 * renderizadores inline/lista/tabela/código da documentação — sem HTML cru.
 * Os títulos conservam o id do Markdown, inclusive quando traduzidos.
 */
export function ReleaseNotes({
  blocks,
  copyLabel,
  copiedLabel,
}: {
  blocks: readonly DocBlock[];
  copyLabel: string;
  copiedLabel: string;
}) {
  return (
    <div className="flex flex-col gap-4">
      {blocks.map((block, index) => (
        <ReleaseNoteBlock
          key={index}
          block={block}
          copyLabel={copyLabel}
          copiedLabel={copiedLabel}
        />
      ))}
    </div>
  );
}

function ReleaseNoteBlock({
  block,
  copyLabel,
  copiedLabel,
}: {
  block: DocBlock;
  copyLabel: string;
  copiedLabel: string;
}) {
  switch (block.type) {
    case 'h2':
      return (
        <h2 id={block.id} className="mt-6 text-2xl font-semibold tracking-tighter first:mt-0">
          {block.text}
        </h2>
      );

    case 'h3':
      return (
        <h3 id={block.id} className="mt-6 text-xl font-semibold tracking-tight first:mt-0">
          {block.text}
        </h3>
      );

    case 'p':
      return (
        <p className="text-foreground-muted text-base">
          <DocsInline nodes={block.content} />
        </p>
      );

    case 'list':
      return <ChangeList list={block.list} />;

    case 'table':
      return <DocTable block={block} />;

    case 'code':
      return (
        <DocsCode
          tabs={[{ label: block.lang || 'text', code: block.code }]}
          copyLabel={copyLabel}
          copiedLabel={copiedLabel}
        />
      );

    case 'slot':
      // Notas de versão não têm diretivas do acervo de docs.
      return null;
  }
}

/** Os destaques do GitHub começam com um título em negrito. Listas comuns mantêm o formato original. */
function ChangeList({ list }: { list: DocList }) {
  if (
    list.ordered ||
    !list.items.some((item) => item.content[0]?.t === 'strong' && item.content.length > 1)
  )
    return <DocListView list={list} />;
  return (
    <ul className="divide-border border-border divide-y border-y">
      {list.items.map((item, index) => {
        const [first, ...rest] = item.content;
        const nested = item.children && <DocListView list={item.children} nested />;
        if (first?.t !== 'strong' || !rest.length)
          return (
            <li key={index} className="py-4 text-base leading-relaxed">
              <DocsInline nodes={item.content} />
              {nested}
            </li>
          );
        return (
          <li key={index}>
            <details className="group">
              <summary className="hover:text-accent-ink group-open:text-accent-ink flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-base font-medium [&::-webkit-details-marker]:hidden">
                <span>
                  <DocsInline
                    nodes={first.c.map((node, i) =>
                      node.t === 'text' && i === first.c.length - 1
                        ? { ...node, v: node.v.replace(/[:：]\s*$/, '') }
                        : node,
                    )}
                  />
                </span>
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  aria-hidden="true"
                  className="text-foreground-muted shrink-0 transition-transform group-open:rotate-45"
                >
                  <path
                    d="M8 2v12M2 8h12"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
              </summary>
              <div className="text-foreground/85 pb-5 text-base leading-[1.85]">
                <DocsInline nodes={rest} />
                {nested}
              </div>
            </details>
          </li>
        );
      })}
    </ul>
  );
}
