import { ScrollAgent } from '@/components/agents/ScrollAgent';

/** Um caminho entre os agentes, com uma bandeira na versão mais nova. */
export function VersionTrail() {
  return (
    <div aria-hidden="true" className="relative h-44 w-96 shrink-0 max-lg:hidden">
      <svg className="text-accent absolute inset-0 size-full" viewBox="0 0 384 176" fill="none">
        <path
          d="M0 140H65V93H170V121H255V58H339"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="5 6"
          opacity=".65"
        />
        <g shapeRendering="crispEdges">
          <path fill="var(--accent-ink)" d="M337 13h4v54h-4zM329 67h20v4h-20z" />
          <path fill="currentColor" d="M341 13h20v4h12v21h-12v-4h-20z" />
          <path fill="var(--foreground)" d="M348 20h6v6h-6zM360 23h6v6h-6z" />
          <path id="version-star" d="M0 5h5V0h3v5h5v3H8v5H5V8H0z" fill="var(--accent-ink)" />
          <use href="#version-star" x="140" y="32" />
          <use href="#version-star" x="310" y="114" />
          <path
            fill="var(--accent)"
            opacity=".55"
            d="M22 52h4v4h-4zM225 23h4v4h-4zM209 77h4v4h-4zM337 146h4v4h-4zM104 129h4v4h-4zM55 21h4v4h-4z"
          />
        </g>
      </svg>
      <ScrollAgent id="scout" size={36} parallax={10} className="top-[104px] left-[47px]" />
      <ScrollAgent id="writer" size={48} parallax={12} className="top-[75px] left-[146px]" />
      <ScrollAgent id="launcher" size={60} parallax={16} className="top-[30px] left-[225px]" />
    </div>
  );
}
