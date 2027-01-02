import { AgentIcon } from '@/components/agents/AgentIcon';
import { CityBlocks } from '@/components/sections/CitySkyline';

const digits = {
  '0': [
    '0111110',
    '1100011',
    '1100011',
    '1100011',
    '1100011',
    '1100011',
    '1100011',
    '1100011',
    '0111110',
  ],
  '4': [
    '1100110',
    '1100110',
    '1100110',
    '1100110',
    '1111111',
    '0000110',
    '0000110',
    '0000110',
    '0000110',
  ],
  '5': [
    '1111111',
    '1100000',
    '1100000',
    '1100000',
    '1111110',
    '0000011',
    '0000011',
    '1100011',
    '0111110',
  ],
};

export type ErrorCode = '404' | '500';

function digitPath(digit: keyof typeof digits, broken: boolean) {
  return digits[digit]
    .flatMap((row, y) =>
      [...row].map((pixel, x) => {
        if (pixel === '0' || (broken && ((y === 0 && x === 5) || (y === 1 && x === 6)))) {
          return '';
        }
        return `M${x} ${y}h1v1h-1z`;
      }),
    )
    .join('');
}

/** Same pixel grid and skyline as the site's other illustrated surfaces. */
export function ErrorLandscape() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <svg
        width="100%"
        height="100%"
        className="text-accent-ink absolute inset-0 opacity-30"
        shapeRendering="crispEdges"
      >
        <defs>
          <pattern id="error-sky" width="240" height="192" patternUnits="userSpaceOnUse">
            <path
              fill="currentColor"
              d="M12 22h2v2h-2zM61 78h2v2h-2zM173 26h2v2h-2zM112 149h2v2h-2zM217 117h2v2h-2zM34 163h2v2h-2zM130 59h2v2h-2z"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#error-sky)" />
      </svg>
      <svg
        viewBox="0 0 312 100"
        preserveAspectRatio="none"
        shapeRendering="crispEdges"
        className="text-accent-ink absolute inset-x-0 bottom-0 h-[clamp(10rem,34vh,24rem)] w-full max-sm:opacity-55"
      >
        <CityBlocks id="error-city-windows" ground="var(--background)" />
      </svg>
    </div>
  );
}

export function ErrorIllustration({ code }: { code: ErrorCode }) {
  const missing = code === '404';

  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-[27rem]">
      <svg viewBox="0 0 108 52" fill="none" shapeRendering="crispEdges" className="w-full">
        <g fill="var(--accent-ink)" opacity=".5">
          <path d="M10 8h1v2h2v1h-2v2h-1v-2H8v-1h2zM94 5h1v2h2v1h-2v2h-1V8h-2V7h2zM102 31h1v1h-1zM4 36h1v1H4zM21 1h1v1h-1zM85 28h1v1h-1z" />
        </g>
        {[...code].map((digit, index) => {
          const broken = index === (missing ? 1 : 2);
          const path = digitPath(digit as keyof typeof digits, broken);
          return (
            <g key={index} transform={`translate(${17 + index * 26} 5) scale(3)`}>
              <path d={path} transform="translate(1 1)" fill="var(--accent-soft)" />
              <path d={path} fill={broken ? 'var(--accent)' : 'var(--foreground)'} />
              {broken && (
                <g fill="var(--accent)">
                  <path d="M7 -1h1v1H7zM9 -2h1v1H9zM8 2h1v1H8z" opacity=".7" />
                  <path d="M10 1h1v1h-1zM7 4h1v1H7z" opacity=".35" />
                </g>
              )}
            </g>
          );
        })}
        {/* The dotted route ends at the missing page or interrupted connection. */}
        <path
          d="M7 44h23v-5h17M61 39h15v5h25"
          stroke="var(--accent-ink)"
          strokeDasharray="2 2"
          opacity=".45"
        />
        <path d="M7 42h4v4H7zM97 42h4v4h-4z" fill="var(--accent-soft)" stroke="var(--accent)" />
        {missing ? (
          <path
            d="M51 36h2v2h2v-2h2v2h-2v2h2v2h-2v-2h-2v2h-2v-2h2v-2h-2z"
            fill="var(--accent-ink)"
          />
        ) : (
          <path d="M53 35h4l-3 4h3l-5 6 1-5h-3z" fill="var(--warning)" />
        )}
      </svg>
      <span className="agent-float absolute bottom-[11%] left-[2%]">
        <AgentIcon id={missing ? 'scout' : 'engineer'} size={48} className="max-sm:!size-9" />
      </span>
      <span className="agent-float absolute right-[2%] bottom-[11%] [--agent-float-delay:-2s]">
        <AgentIcon id={missing ? 'explorer' : 'ops'} size={36} />
      </span>
    </div>
  );
}
