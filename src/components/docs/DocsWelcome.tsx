import { AgentIcon } from '@/components/agents/AgentIcon';
import { SearchTrigger } from '@/components/search/SearchTrigger';
import { Link } from '@/i18n/navigation';
import type { DocsNavGroup } from '@/lib/docs';

const shortcuts = ['installation', 'first-steps', 'models-and-providers'];

export function DocsWelcome({ title, groups }: { title: string; groups: DocsNavGroup[] }) {
  const pages = groups.flatMap((group) => group.pages);
  return (
    <header className="bg-surface relative isolate mb-10 overflow-hidden rounded-3xl px-6 py-8 sm:p-10 sm:pr-52 xl:pr-10">
      <div className="relative z-10 xl:w-[65%]">
        <div className="mb-4 sm:hidden">
          <AgentIcon id="archivist" size={36} />
        </div>
        <h1 className="text-[clamp(1.55rem,7.5vw,2.375rem)] tracking-[-0.04em]">{title}</h1>
        <SearchTrigger variant="guide" className="mt-6 hidden max-w-xl lg:flex" />
        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-3">
          {shortcuts.map((slug) => {
            const page = pages.find((item) => item.slug === slug);
            return (
              page && (
                <Link
                  key={slug}
                  href={page.href}
                  className="text-accent-ink inline-flex items-center gap-1.5 text-sm font-medium hover:underline"
                >
                  {page.title}
                  <span aria-hidden="true">→</span>
                </Link>
              )
            );
          })}
        </div>
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-4 bottom-0 hidden h-52 w-72 origin-bottom-right scale-[0.62] sm:block xl:w-[30%] xl:scale-100"
      >
        <svg
          className="text-accent absolute inset-0 size-full"
          viewBox="0 0 144 104"
          fill="currentColor"
          preserveAspectRatio="none"
          shapeRendering="crispEdges"
        >
          <defs>
            <g id="docs-book">
              <path d="M0 0h62v3H6v10h56v3H0z" />
              <path d="M6 3h54v10H6z" fill="var(--foreground)" opacity=".88" />
              <path d="M12 7h47v2H12z" opacity=".55" />
              <path d="M0 0h4v16H0z" fill="var(--brand)" />
              <path d="M48 3h7v15h-2v-2h-3v2h-2z" fill="var(--brand)" />
            </g>
          </defs>
          <path
            d="M0 104V98h12v-4h7v-4h12v6h9v-3h9v9h41V94h25v-7h8v-2h10v5h6v9h5v5z"
            opacity=".22"
          />
          <use href="#docs-book" x="43" y="88" />
          <use href="#docs-book" x="36" y="70" fill="var(--accent-ink)" />
          <use href="#docs-book" x="48" y="52" />
          <path d="M24 29h4v4h-4zM15 69h3v3h-3zM111 21h3v3h-3zM132 65h3v3h-3zM42 14h2v2h-2z" />
          <path
            d="M123 34h2v5h5v2h-5v5h-2v-5h-5v-2h5zM16 44h2v4h4v2h-4v4h-2v-4h-4v-2h4z"
            fill="var(--accent-ink)"
          />
        </svg>
        <AgentIcon
          id="archivist"
          size={72}
          className="absolute bottom-[103px] left-[55%] -translate-x-1/2"
        />
      </div>
    </header>
  );
}
