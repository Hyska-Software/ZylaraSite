import { Fragment } from 'react';
import type { InlineNode } from '@/content/docs/types';
import { Link } from '@/i18n/navigation';

/**
 * Renderiza um trecho inline vindo do Markdown.
 *
 * O parser entrega dados (`InlineNode[]`), nunca HTML: link, `code`, **forte** e
 * *ênfase* viram elementos React com os tokens do site. Caminhos internos
 * (`/docs/...`, `/download`) passam pelo `Link` do next-intl, que aplica o
 * prefixo do idioma; `http(s)` abre em outra aba.
 */

const LINK_CLASS =
  'rounded text-accent-ink underline decoration-accent/40 underline-offset-4 transition-colors duration-150 hover:decoration-accent';

export function DocsInline({ nodes }: { nodes: readonly InlineNode[] }) {
  return (
    <>
      {nodes.map((node, index) => (
        <Fragment key={index}>{renderNode(node)}</Fragment>
      ))}
    </>
  );
}

function renderNode(node: InlineNode) {
  switch (node.t) {
    case 'text':
      return node.v;

    case 'code':
      return (
        <code className="bg-surface-hover text-foreground rounded-md px-1.5 py-0.5 font-mono text-[0.88em] [overflow-wrap:anywhere]">
          {node.v}
        </code>
      );

    case 'strong':
      return (
        <strong className="text-foreground font-semibold">
          <DocsInline nodes={node.c} />
        </strong>
      );

    case 'em':
      return (
        <em>
          <DocsInline nodes={node.c} />
        </em>
      );

    case 'link':
      return node.href.startsWith('http') ? (
        <a href={node.href} target="_blank" rel="noreferrer noopener" className={LINK_CLASS}>
          {node.v}
        </a>
      ) : (
        <Link href={node.href} className={LINK_CLASS}>
          {node.v}
        </Link>
      );
  }
}
