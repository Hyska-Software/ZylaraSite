/**
 * Cidade em pixel art da faixa de download, também usada como paisagem do
 * `HeroLandscape`: prédios soltos numa grade 312×100, altos nas bordas e baixos
 * no centro para não disputar espaço com o texto. A cor das janelas e das cruzes
 * de luz vem do `currentColor` do `svg`.
 */

const HEIGHTS = [
  64, 48, 76, 42, 55, 36, 23, 30, 16, 12, 9, 8, 11, 10, 9, 13, 15, 22, 20, 42, 34, 64, 47, 73, 54,
  67,
];

export function CityBlocks({
  id,
  ground,
}: {
  /** Prefixo único do padrão de janelas quando há mais de uma cidade na página. */
  id: string;
  /** Cor do primeiro plano: a mesma do que vem logo abaixo da cidade. */
  ground: string;
}) {
  return (
    <>
      <defs>
        <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse">
          <path d="M1 1h2v2H1zM4 4h1v1H4z" fill="currentColor" opacity=".42" />
        </pattern>
      </defs>
      {HEIGHTS.map((height, i) => (
        <g key={i} transform={`translate(${i * 12} ${100 - height})`}>
          <path d="M0 100V0h2v-2h6v2h3v100Z" fill="var(--accent-soft)" />
          <path d="M1 2h9v90H1Z" fill={`url(#${id})`} />
        </g>
      ))}
      <path
        fill={ground}
        d="M0 61h13v14h8V64h15v23h10V76h8v11h21v7h19v-4h10v7h110v-5h14V82h9v7h20V70h11v9h16V61h9v10h12V58h7v42H0z"
      />
      <path
        fill="currentColor"
        d="M22 14h1v5h-1zm-2 2h5v1h-5zM66 40h1v5h-1zm-2 2h5v1h-5zM270 8h1v5h-1zm-2 2h5v1h-5zM235 49h1v5h-1zm-2 2h5v1h-5z"
      />
    </>
  );
}
