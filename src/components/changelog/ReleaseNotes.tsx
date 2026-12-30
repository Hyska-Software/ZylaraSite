import type { DocBlock } from '@/content/docs/types';
import { DocListView, DocTable } from '@/components/docs/DocBlocks';
import { DocsCode } from '@/components/docs/DocsCode';
import { DocsInline } from '@/components/docs/DocsInline';

/**
 * Corpo Markdown das notas de versão do changelog.
 *
 * Recebe os blocos tipados de `parseMarkdownBlocks` e reaproveita os mesmos
 * renderizadores inline/lista/tabela/código da documentação — sem HTML cru.
 * Títulos ganham `id` e `scroll-mt` para a navegação rápida da página.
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
        <h2
          id={block.id}
          className="mt-6 scroll-mt-24 border-t border-border pt-6 text-xl font-semibold tracking-tight text-foreground first:mt-0 first:border-t-0 first:pt-0"
        >
          {block.text}
        </h2>
      );

    case 'h3':
      return (
        <h3
          id={block.id}
          className="mt-4 scroll-mt-24 text-base font-semibold tracking-tight text-foreground first:mt-0"
        >
          {block.text}
        </h3>
      );

    case 'p':
      return (
        <p className="text-base text-foreground-muted">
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
          copyLabel={copyLabel}
          copiedLabel={copiedLabel}
        />
      );

    case 'slot':
      // Notas de versão não têm diretivas do acervo de docs.
      return null;
  }
}
