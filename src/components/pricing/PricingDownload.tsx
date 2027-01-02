import { AnimatedZylara } from '@/components/brand/AnimatedZylara';
import { CityBlocks } from '@/components/sections/CitySkyline';
import { DownloadCta } from '@/components/ui/DownloadCta';
import type { LatestRelease } from '@/lib/site';
import { FloatingBot } from './FloatingBot';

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
          <CityBlocks id="pricing-windows" ground="var(--surface)" />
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
