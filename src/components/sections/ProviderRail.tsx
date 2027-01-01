import { getTranslations } from 'next-intl/server';
import { BrandIcon } from '@/components/brand/ProviderIcons';
import { brands, heroBrands, type Brand } from '@/lib/providers';

export async function ProviderRail() {
  const t = await getTranslations('Providers');
  const remaining = brands.slice(heroBrands.length);

  return (
    <section
      id="providers"
      aria-labelledby="providers-title"
      className="container-page pt-8 pb-16 text-center md:pb-24"
    >
      <h2 id="providers-title" className="text-foreground-muted text-base font-medium">
        {t('label')}
      </h2>
      <div className="mx-auto mt-6 max-w-5xl">
        <ModelList items={heroBrands} />
        {remaining.length > 0 && (
          <details className="group mt-5">
            <summary className="text-foreground-muted hover:text-foreground mx-auto flex w-fit cursor-pointer list-none items-center gap-1 rounded-xl px-3 py-2 text-sm transition-colors [&::-webkit-details-marker]:hidden">
              <span className="group-open:hidden">{t('more', { count: remaining.length })}</span>
              <span className="hidden group-open:inline">{t('less')}</span>
              <svg
                aria-hidden="true"
                width="14"
                height="14"
                viewBox="0 0 14 14"
                fill="none"
                className="transition-transform group-open:rotate-180"
              >
                <path
                  d="m3 5 4 4 4-4"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </summary>
            <div className="mt-5">
              <ModelList items={remaining} />
            </div>
          </details>
        )}
      </div>
    </section>
  );
}

function ModelList({ items }: { items: Brand[] }) {
  return (
    <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-5 md:gap-x-10 lg:gap-x-14">
      {items.map((brand) => (
        <li
          key={brand.key}
          className="text-foreground/85 inline-flex items-center gap-2 text-base font-semibold tracking-tight md:text-xl"
        >
          <BrandIcon name={brand.key} size={24} />
          {brand.name}
        </li>
      ))}
    </ul>
  );
}
