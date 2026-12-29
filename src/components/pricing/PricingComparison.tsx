import { getTranslations } from 'next-intl/server';
import { AgentIcon } from '@/components/agents/AgentIcon';
import { ScrollAgent } from '@/components/agents/ScrollAgent';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { cn } from '@/lib/cn';
import type { AgentIconId } from '@/lib/agentIcons';

type CompareCell = string | boolean;

type CompareRow = {
  label: string;
  free: CompareCell;
  packs: CompareCell;
  monthly: CompareCell;
  business: CompareCell;
};

type CompareCopy = {
  eyebrow: string;
  title: string;
  subtitle: string;
  tableLabel: string;
  featureColumn: string;
  included: string;
  notIncluded: string;
  columns: string[];
  rows: CompareRow[];
};

const COLUMN_KEYS = ['free', 'packs', 'monthly', 'business'] as const;
const COLUMN_ICONS: readonly AgentIconId[] = ['companion', 'archivist', 'planner', 'concierge'];

/**
 * Tabela comparativa entre app grátis, pacotes avulsos, planos mensais e
 * Business. A coluna do Business recebe o wash `accent-soft` para o olho
 * encontrar o plano de time sem precisar de moldura extra; no mobile a tabela
 * rola dentro do wrapper com foco de teclado.
 */
export async function PricingComparison() {
  const t = await getTranslations('PricingPage');
  const compare = t.raw('compare') as CompareCopy;

  return (
    <section
      id="compare"
      aria-labelledby="compare-title"
      className="scroll-mt-24 bg-surface py-16 md:py-20"
    >
      <div className="container-page relative">
        <ScrollAgent id="reviewer" size={48} className="top-24 right-2 hidden xl:block" />

        <SectionHeading
          eyebrow={compare.eyebrow}
          title={compare.title}
          subtitle={compare.subtitle}
          id="compare-title"
        />

        <div
          className="ui-table-wrap mt-10"
          tabIndex={0}
          role="region"
          aria-label={compare.tableLabel}
        >
          <table className="ui-table min-w-[54rem]">
            <thead>
              <tr>
                <th scope="col" className="w-[22%]">
                  {compare.featureColumn}
                </th>
                {compare.columns.map((column, index) => (
                  <th
                    key={column}
                    scope="col"
                    className={COLUMN_KEYS[index] === 'business' ? 'bg-accent-soft/50' : undefined}
                  >
                    <span className="flex items-center gap-2">
                      <AgentIcon
                        id={COLUMN_ICONS[index] ?? 'assistant'}
                        size={24}
                        decorative
                      />
                      <span>{column}</span>
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {compare.rows.map((row) => (
                <tr key={row.label}>
                  <th scope="row">{row.label}</th>
                  {COLUMN_KEYS.map((key) => (
                    <td
                      key={key}
                      className={cn(
                        key === 'business' && 'bg-accent-soft/50 text-foreground',
                      )}
                    >
                      <CompareValue
                        value={row[key]}
                        includedLabel={compare.included}
                        notIncludedLabel={compare.notIncluded}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function CompareValue({
  value,
  includedLabel,
  notIncludedLabel,
}: {
  value: CompareCell;
  includedLabel: string;
  notIncludedLabel: string;
}) {
  if (typeof value === 'string') return <span>{value}</span>;

  if (value) {
    return (
      <span className="inline-flex items-center gap-1.5 font-medium text-success">
        <CheckGlyph />
        <span className="sr-only">{includedLabel}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center text-foreground-subtle">
      <DashGlyph />
      <span className="sr-only">{notIncludedLabel}</span>
    </span>
  );
}

function CheckGlyph() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="m3.5 8.5 3 3 6-7"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function DashGlyph() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
      <path d="M2 5h6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}
