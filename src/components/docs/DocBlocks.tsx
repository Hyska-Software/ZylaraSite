import type { DocBlock, DocList, InlineNode } from '@/content/docs/types';
import { DocsInline } from '@/components/docs/DocsInline';
import { cn } from '@/lib/cn';

/**
 * Peças de bloco do Markdown tipado compartilhadas entre a documentação e as
 * notas de versão do changelog. Estilos e marcação são os mesmos de
 * `DocsArticle`, que só decide o agrupamento em seções e o índice da página.
 */

/** Tabela GFM: um único wrapper com scroll horizontal e foco de teclado. */
export function DocTable({ block }: { block: Extract<DocBlock, { type: 'table' }> }) {
  const columns = block.head.length;
  const minWidth = columns >= 4 ? '42rem' : columns === 3 ? '34rem' : undefined;

  return (
    <div role="group" aria-label={tableLabel(block)} tabIndex={0} className="ui-table-wrap">
      <table
        className="ui-table [overflow-wrap:normal] [&_th]:min-w-24"
        style={minWidth ? { minWidth } : undefined}
      >
        <thead>
          <tr>
            {block.head.map((cell, index) => (
              <th key={index} scope="col">
                <DocsInline nodes={cell} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, cellIndex) =>
                cellIndex === 0 ? (
                  <th key={cellIndex} scope="row">
                    <DocsInline nodes={cell} />
                  </th>
                ) : (
                  <td key={cellIndex}>
                    <DocsInline nodes={cell} />
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Rótulo acessível derivado dos cabeçalhos visíveis (sem string fixa de idioma). */
function tableLabel(block: Extract<DocBlock, { type: 'table' }>): string {
  const labels = block.head.map((cell) => inlineText(cell).trim());
  return labels.filter(Boolean).join(' · ') || 'Tabela';
}

function inlineText(nodes: readonly InlineNode[]): string {
  return nodes.map((node) => ('v' in node ? node.v : inlineText(node.c))).join('');
}

export function DocListView({ list, nested = false }: { list: DocList; nested?: boolean }) {
  const Tag = list.ordered ? 'ol' : 'ul';

  return (
    <Tag
      start={list.ordered && list.start !== 1 ? list.start : undefined}
      className={cn(
        'text-foreground/85 marker:text-accent-ink flex flex-col gap-3 pl-5 text-[1rem] leading-[1.8]',
        list.ordered ? 'list-decimal' : 'list-disc',
        nested && 'mt-2 gap-1.5 text-[0.95em]',
      )}
    >
      {list.items.map((item, index) => (
        <li key={index} className="min-w-0">
          <DocsInline nodes={item.content} />
          {item.children ? <DocListView list={item.children} nested /> : null}
        </li>
      ))}
    </Tag>
  );
}
