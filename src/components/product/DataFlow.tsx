import { getTranslations } from 'next-intl/server';
import { AgentIcon } from '@/components/agents/AgentIcon';
import { MinusIcon } from '@/components/pages/PageIcons';

type Entry = { title: string; description: string };

/** O caminho dos dados: o que fica na máquina e a única coisa que sai dela. */
export async function DataFlow() {
  const t = await getTranslations('ProductPage.sections.local');
  const folders = t.raw('folders') as Entry[];
  const absent = t.raw('absent') as string[];

  return (
    <div data-agent-collider>
      <div className="grid items-stretch gap-3 lg:grid-cols-[minmax(0,1.6fr)_auto_minmax(0,0.8fr)]">
        <div className="ui-card p-5 sm:p-7">
          <div className="flex items-center gap-3">
            <AgentIcon id="archivist" size={48} />
            <div>
              <h3 className="text-lg">{t('machine')}</h3>
              <p className="text-foreground-muted font-mono text-xs">~/.zylara</p>
            </div>
          </div>
          <dl className="mt-5 grid gap-2 sm:grid-cols-2">
            {folders.map((folder) => (
              <div key={folder.title} className="ui-well px-4 py-3">
                <dt className="text-foreground font-mono text-xs">{folder.title}</dt>
                <dd className="text-foreground-muted mt-1 text-sm">{folder.description}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="flex items-center justify-center gap-3 py-2 lg:flex-col lg:px-2">
          <span className="text-accent-ink text-xs">{t('outbound')}</span>
          <span aria-hidden="true" className="text-accent text-2xl max-lg:rotate-90">
            →
          </span>
        </div>

        <div className="bg-surface flex flex-col items-center justify-center gap-3 rounded-3xl p-7 text-center">
          <AgentIcon id="cloud" size={60} />
          <h3 className="text-lg">{t('provider')}</h3>
          <p className="text-foreground-muted text-sm">{t('providerHint')}</p>
        </div>
      </div>

      <ul className="text-foreground-muted mt-6 flex flex-wrap justify-center gap-2 text-sm">
        {absent.map((item) => (
          <li key={item} className="ui-pill px-3 py-1.5">
            <MinusIcon />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
