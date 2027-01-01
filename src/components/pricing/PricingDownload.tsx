import { AnimatedZylara } from '@/components/brand/AnimatedZylara';
import { DownloadCta } from '@/components/ui/DownloadCta';
import type { LatestRelease } from '@/lib/site';
import { FloatingBot } from './FloatingBot';

const heights = [
  64, 48, 76, 42, 55, 36, 23, 30, 16, 12, 9, 8, 11, 10, 9, 13, 15, 22, 20, 42, 34, 64, 47, 73, 54,
  67,
];

export function PricingDownload({ release, title }: { release: LatestRelease; title: string }) {
  return (
    <section className="relative isolate flex flex-col items-center gap-6 overflow-hidden px-5 pt-20 pb-36 text-center md:pb-44">
      <AnimatedZylara size={84} />
      <h2 className="max-w-xl text-4xl tracking-tighter sm:text-5xl">{title}</h2>
      <DownloadCta release={release} mobileHref="/download" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-36 md:h-72"
      >
        <svg
          className="text-accent size-full"
          viewBox="0 0 312 100"
          preserveAspectRatio="none"
          shapeRendering="crispEdges"
        >
          <defs>
            <pattern id="pricing-windows" width="6" height="6" patternUnits="userSpaceOnUse">
              <path d="M1 1h2v2H1zM4 4h1v1H4z" fill="currentColor" opacity=".42" />
            </pattern>
          </defs>
          {heights.map((height, i) => (
            <g key={i} transform={`translate(${i * 12} ${100 - height})`}>
              <path d="M0 100V0h2v-2h6v2h3v100Z" fill="var(--accent-soft)" />
              <path d="M1 2h9v90H1Z" fill="url(#pricing-windows)" />
            </g>
          ))}
          <path
            fill="var(--surface)"
            d="M0 61h13v14h8V64h15v23h10V76h8v11h21v7h19v-4h10v7h110v-5h14V82h9v7h20V70h11v9h16V61h9v10h12V58h7v42H0z"
          />
          <path
            fill="currentColor"
            d="M22 14h1v5h-1zm-2 2h5v1h-5zM66 40h1v5h-1zm-2 2h5v1h-5zM270 8h1v5h-1zm-2 2h5v1h-5zM235 49h1v5h-1zm-2 2h5v1h-5z"
          />
        </svg>
        <FloatingBot id="scout" className="absolute bottom-[60%] left-[14%]" size={36} />
        <FloatingBot
          id="designer"
          className="absolute right-[12%] bottom-[64%]"
          size={36}
          delay={-2}
        />
      </div>
    </section>
  );
}
