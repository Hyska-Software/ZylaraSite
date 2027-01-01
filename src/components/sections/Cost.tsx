import { getTranslations } from 'next-intl/server';
import { ScrollAgent } from '@/components/agents/ScrollAgent';
import { ButtonLink } from '@/components/ui/Button';

export async function Cost() {
  const t = await getTranslations('Cost');

  return (
    <section id="cost" aria-labelledby="cost-title" className="bg-surface py-16 md:py-24">
      <div className="container-page grid items-center gap-10 lg:grid-cols-2 lg:gap-24">
        <div className="relative">
          <div aria-hidden="true" className="relative mb-6 h-12">
            <ScrollAgent id="analyst" size={48} parallax={12} className="top-0 left-0" />
            <ScrollAgent id="cloud" size={36} parallax={20} className="top-2 left-14" />
          </div>
          <h2 id="cost-title" className="text-3xl font-semibold tracking-tighter sm:text-4xl">
            {t('title')}
          </h2>
          <p className="text-foreground-muted mt-4 max-w-lg sm:text-lg">{t('subtitle')}</p>
          <ButtonLink href="/pricing" variant="secondary" size="lg" className="mt-6">
            {t('cta')}
          </ButtonLink>
        </div>
        <dl data-agent-collider className="divide-border divide-y">
          {(['app', 'provider', 'credits'] as const).map((key) => (
            <div key={key} className="py-5 first:pt-0 last:pb-0">
              <dt className="flex flex-wrap items-center justify-between gap-2 text-lg font-medium">
                {t(`${key}.name`)}
                <span className="text-accent-ink text-sm">{t(`${key}.price`)}</span>
              </dt>
              <dd className="text-foreground-muted mt-1.5">{t(`${key}.description`)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
