import { CityBlocks } from './CitySkyline';

/** A silhueta é desenhada em degraus na mesma grade dos sprites. */
function ridge(points: [number, number][]) {
  let path = 'M0 100';
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1]!;
    const [end, high] = points[i]!;
    for (let col = x; col < end; col++) {
      const row = Math.round(y + ((high - y) * (col - x)) / (end - x));
      path += `V${row}h1`;
    }
  }
  return path + 'V100Z';
}

// prettier-ignore
const far = ridge([[0,36],[8,40],[16,35],[22,40],[26,39],[40,52],[55,43],[59,46],[61,45],[75,56],[83,54],[90,58],[100,57],[120,63],[150,64],[180,63],[225,62],[248,52],[253,53],[270,42],[277,46],[286,40],[297,49],[306,47],[320,34]]);
// prettier-ignore
const near = ridge([[0,44],[10,47],[14,46],[30,56],[38,54],[45,58],[49,56],[65,66],[75,64],[90,68],[165,80],[215,77],[246,69],[275,52],[281,54],[285,52],[291,54],[309,43],[314,45],[320,43]]);
// prettier-ignore
const forest = ridge([[0,54],[10,56],[29,63],[35,62],[53,70],[58,70],[80,80],[180,94],[250,79],[275,70],[300,64],[320,51]]);

// prettier-ignore
const trees = [[0,66,1.5],[14,68,1],[21,71,0.65],[30,74,1.3],[37,73,0.8],[48,78,0.65],[56,80,1],[263,84,1],[270,80,0.6],[281,75,1.2],[289,73,0.7],[295,72,0.95],[306,70,1.6],[314,64,0.7],[320,67,1.2]];

export function HeroLandscape({
  compact = false,
  scene = 'mountains',
}: {
  compact?: boolean;
  scene?: 'mountains' | 'city';
}) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-visible">
      <svg
        className="text-accent-ink absolute inset-0 size-full max-lg:opacity-50"
        viewBox="0 0 360 130"
        preserveAspectRatio="none"
        fill="currentColor"
        shapeRendering="crispEdges"
      >
        <defs>
          <pattern id="sky" patternUnits="userSpaceOnUse" width="93" height="67">
            <path
              opacity=".36"
              d="M3 32h.6v.6H3zM33 24h.5v.5H33zM20 46h.6v.6H20zM70 12h.5v.5H70zM82 58h.7v.7H82zM50 38h.5v.5H50zM38 61h.5v.5H38zM10 7h.6v.6H10z"
            />
            <path
              opacity=".65"
              d="M5 56h.7v.7H5zM24 13h.7v.7H24zM76 31h.7v.7H76zM59 49h.7v.7H59z"
            />
          </pattern>
          <path id="spark" d="M0-2h1v2h2v1H1v2H0V1h-2V0h2z" />
        </defs>
        <path fill="url(#sky)" fillRule="evenodd" d="M0 0h360v130H0z M74 20h212v83H74z" />
        <g opacity=".8" className="hidden lg:block">
          <use href="#spark" transform="translate(13 33) scale(.65)" />
          <use href="#spark" transform="translate(61 11) scale(.5)" />
          <use href="#spark" transform="translate(82 76) scale(.75)" />
          <use href="#spark" transform="translate(36 86) scale(.5)" />
          <use href="#spark" transform="translate(325 16) scale(.6)" />
          <use href="#spark" transform="translate(283 26) scale(.75)" />
          <use href="#spark" transform="translate(302 62) scale(.5)" />
          <use href="#spark" transform="translate(272 90) scale(.65)" />
        </g>
      </svg>
      <svg
        viewBox="0 0 320 100"
        preserveAspectRatio="none"
        shapeRendering="crispEdges"
        className={
          compact
            ? 'text-accent absolute -bottom-14 h-40 w-full sm:-bottom-24 sm:h-72 lg:-bottom-28 lg:h-80'
            : 'text-accent absolute -bottom-12 h-40 w-full sm:-bottom-24 sm:h-72 lg:-bottom-[8.5rem] lg:h-[26rem]'
        }
      >
        <defs>
          <path
            id="pine"
            d="M0-24h1v3h1v3h1v2H2v2h2v2h1v1H3v2h2v2h1v2H4v1h2v2h1v2H-6v-2h1v-2h2v-1h-2v-2h1v-2h2v-2h-2v-1h1v-2h2v-2h-1v-2h1v-3h1Z"
          />
          <path
            id="cloud"
            d="M0 0h4v-1h3v-2h4v-2h2v-1h8v1h2v2h3v1h6v1h4v1h-5v1H4V0zM10 3h12v1H10zM35 2h6v1h-6z"
          />
        </defs>
        <g fill="currentColor" opacity=".19">
          <use href="#cloud" x="-6" y="22" />
          <use href="#cloud" transform="translate(53 34) scale(.72)" />
          <use href="#cloud" transform="translate(320 23) scale(-1.35 1.2)" />
          <use href="#cloud" transform="translate(237 38) scale(.82)" />
        </g>
        {scene === 'city' ? (
          // A cidade usa grade de 312 colunas; esta paisagem tem 320.
          <g transform="scale(1.0256 1)">
            <CityBlocks id="hero-windows" ground="var(--background)" />
          </g>
        ) : (
          <>
            <path d={far} fill="var(--background)" />
            <path d={far} fill="currentColor" opacity=".61" />
            <path
              fill="var(--accent-ink)"
              opacity=".58"
              d="M10 39h2v-1h1v-1h2v-1h1v-1h1v1h1v1h1v1h1v1h-3v-1h-2v1h-2v1h-3zM49 47h1v-1h2v-1h1v-1h2v-1h1v1h1v1h1v1h4v1h-6v-1h-2v1h-2v1h-3zM266 45h1v-1h2v-1h1v-1h1v1h2v1h1v1h-3v-1h-1v2h-4zM280 44h2v-1h1v-1h2v-1h1v-1h1v1h1v1h2v1h1v1h-3v-1h-2v1h-2v1h-4z"
            />
            <path
              fill="var(--accent-soft)"
              opacity=".32"
              d="M17 38h1v1h4v1h3v-1h2v1h1v1h1v1h1v1h1v1h1v1h1v1h1v1h1v1h1v1h2v1h1v1h1v1h1v7H27v-9h-3v-4h-3v-4h-3zM55 46h2v1h6v1h3v2h3v2h3v2h2v2h3v7H66v-4h-3v-4h-4v-5h-2zM285 43h2v2h-2v3h-2v2h-2v4h-4v3h-5v-6h4v-4h4v-2h4v-1h1z"
            />
            <path d={near} fill="var(--background)" />
            <path d={near} fill="currentColor" opacity=".34" />
            <path d={forest} fill="var(--accent-soft)" />
            <g fill="var(--background)">
              {trees.map(([x, y, scale]) => (
                <use key={x} href="#pine" transform={`translate(${x} ${y}) scale(${scale})`} />
              ))}
              <path d="M0 63h12v3h9v2h12v4h12v3h12v3h18v5h170v-5h20v-5h20v-4h11v-3h13v-4h11v38H0z" />
            </g>
          </>
        )}
      </svg>
    </div>
  );
}
