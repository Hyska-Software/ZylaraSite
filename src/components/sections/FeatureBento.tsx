import { getTranslations } from 'next-intl/server';
import { AgentIcon } from '@/components/agents/AgentIcon';
import { Link } from '@/i18n/navigation';
import type { AgentIconId } from '@/lib/agentIcons';
import { featureMenu, type FeatureMenuKey } from '@/lib/site';

const icons: Record<FeatureMenuKey, AgentIconId> = {
  localFirst: 'archivist',
  planMode: 'planner',
  permissions: 'guardian',
  diffs: 'coder',
  skills: 'mentor',
  modes: 'assistant',
};

export async function FeatureBento() {
  const t = await getTranslations('HomeFeatures');

  return (
    <section
      id="features"
      aria-labelledby="features-title"
      className="container-page py-16 md:py-24"
    >
      <div id="positioning" className="mx-auto max-w-2xl text-center">
        <h2 id="features-title" className="text-3xl font-semibold tracking-tighter sm:text-4xl">
          {t('title')}
        </h2>
        <p className="text-foreground-muted mt-4 text-balance sm:text-lg">{t('subtitle')}</p>
      </div>
      <ul className="mt-10 grid gap-x-8 gap-y-6 sm:grid-cols-2 md:mt-16 md:gap-y-14 lg:grid-cols-3">
        {featureMenu.map(({ key, id }) => (
          <li key={key} id={id} data-agent-collider>
            <Link
              href={`/features#${id}`}
              className="group border-border hover:border-accent block h-full border-t pt-5 transition-colors"
            >
              <div className="flex items-center gap-3">
                <AgentIcon id={icons[key]} size={36} />
                <h3 className="group-hover:text-accent text-lg font-semibold tracking-tight transition-colors">
                  {t(`${key}.title`)}
                </h3>
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true"
                  className="text-foreground-muted group-hover:text-accent ml-auto shrink-0"
                >
                  <path
                    d="M3 13 13 3M4 3h9v9"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <p className="text-foreground-muted mt-3 text-base">{t(`${key}.body`)}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
