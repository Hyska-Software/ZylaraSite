import { getTranslations } from 'next-intl/server';
import { ButtonLink } from '@/components/ui/Button';
import { ScrollAgent } from '@/components/agents/ScrollAgent';
import { site } from '@/lib/site';

type Item = { question: string; answer: string };

export async function Faq() {
  const t = await getTranslations('Faq');
  const home = await getTranslations('HomeFeatures');
  const items = t.raw('items') as Item[];

  return (
    <section id="faq" aria-labelledby="faq-title" className="py-16 md:py-24">
      <div className="container-page">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <div className="flex flex-col items-start gap-6 lg:sticky lg:top-32 lg:self-start">
            <h2 id="faq-title" className="text-3xl font-semibold tracking-tighter sm:text-4xl">
              {t('title')}
            </h2>
            <div className="relative h-14 w-24" aria-hidden="true">
              <ScrollAgent id="support" size={48} parallax={10} className="top-0 left-0" />
              <ScrollAgent id="concierge" size={36} parallax={16} className="top-2 left-14" />
            </div>
            <div>
              <p className="mb-3 font-medium">{t('issueTitle')}</p>
              <div className="flex items-center gap-4">
                <ButtonLink href="/faq" variant="secondary">
                  {home('allQuestions')}
                </ButtonLink>
                <a
                  href={site.issuesUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="text-foreground-muted hover:text-foreground text-sm underline underline-offset-4"
                >
                  {t('issueCta')}
                </a>
              </div>
            </div>
          </div>
          <ul data-agent-collider className="flex flex-col">
            {items.map((item, index) => (
              <li
                key={item.question}
                id={`faq-${index + 1}`}
                className="border-border scroll-mt-24 border-t last:border-b"
              >
                <details className="group" name="faq">
                  <summary className="text-foreground hover:text-accent flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-base font-medium transition-colors duration-150 [&::-webkit-details-marker]:hidden">
                    {item.question}
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 14 14"
                      fill="none"
                      aria-hidden="true"
                      className="text-foreground-muted shrink-0 transition-transform duration-200 group-open:rotate-45"
                    >
                      <path
                        d="M7 2v10M2 7h10"
                        stroke="currentColor"
                        strokeWidth="1.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </summary>
                  <p className="text-foreground-muted pr-8 pb-5 text-base">{item.answer}</p>
                </details>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
