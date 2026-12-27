import { chromium } from '@playwright/test';

const url = process.argv[2] ?? 'http://localhost:3000/pt-BR';
const browser = await chromium.launch();

const readSprites = (page) =>
  page.evaluate(() => {
    const arena = document.querySelector('[data-footer-agent-team]');
    if (!arena) return null;
    const arenaRect = arena.getBoundingClientRect();
    const sprites = [...arena.querySelectorAll('[data-footer-agent]')].map((node) => {
      const rect = node.getBoundingClientRect();
      const style = getComputedStyle(node);
      const icon = node.querySelector('.agent-icon');
      const iconStyle = icon ? getComputedStyle(icon) : null;
      return {
        id: node.getAttribute('data-footer-agent'),
        x: rect.left - arenaRect.left + rect.width / 2,
        y: rect.top - arenaRect.top + rect.height / 2,
        width: rect.width,
        height: rect.height,
        transform: node.style.transform,
        background: style.backgroundColor,
        iconBackground: iconStyle?.backgroundColor ?? null,
        opacity: style.opacity,
      };
    });
    return {
      arena: {
        width: arenaRect.width,
        height: arenaRect.height,
        ready: arena.getAttribute('data-ready'),
        overflow: getComputedStyle(arena).overflow,
      },
      sprites,
    };
  });

// --- Normal ---------------------------------------------------------------
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(600);
await page.evaluate(() =>
  document.querySelector('[data-footer-agent-team]')?.scrollIntoView({ block: 'center', behavior: 'instant' }),
);
await page.waitForSelector('[data-footer-agent-team][data-ready="true"]');
await page.waitForTimeout(80);
const early = await readSprites(page);
await page.waitForTimeout(4500);
const settled = await readSprites(page);
await page.waitForTimeout(500);
const later = await readSprites(page);

console.log('arena', settled.arena, 'icons', settled.sprites.length);
const first = settled.sprites[0];
console.log('first icon', first);

let errors = 0;
const check = (ok, message) => {
  console.log(`${ok ? '✓' : '✗'} ${message}`);
  if (!ok) errors += 1;
};

check(settled.sprites.length === 26, '26 ícones presentes');
check(settled.sprites.every((s) => s.width === 72 && s.height === 72), 'todos os ícones têm 72×72 (3× o tamanho antigo)');
check(
  settled.sprites.every(
    (s) => s.background === 'rgba(0, 0, 0, 0)' && s.iconBackground === 'rgba(0, 0, 0, 0)',
  ),
  'ícones sem fundo (sprite e imagem transparentes)',
);
check(settled.sprites.every((s) => s.opacity === '1'), 'ícones visíveis depois do ready');
check(settled.arena.overflow === 'hidden', 'arena restringe os ícones com overflow oculto');

const moved = settled.sprites.filter((s, i) => s.transform !== early.sprites[i].transform).length;
check(moved >= 20, `ícones caíram/colidiram depois de entrar na viewport (${moved}/26 mudaram)`);

const out = settled.sprites.filter(
  (s) => s.x < 36 - 2 || s.x > settled.arena.width - 36 + 2 || s.y < 36 - 2 || s.y > settled.arena.height - 36 + 2,
);
check(out.length === 0, `todos os centros ficaram dentro da arena (${out.length} fora)`);

let minDist = Infinity;
for (let i = 0; i < settled.sprites.length; i += 1) {
  for (let j = i + 1; j < settled.sprites.length; j += 1) {
    const a = settled.sprites[i];
    const b = settled.sprites[j];
    minDist = Math.min(minDist, Math.hypot(a.x - b.x, a.y - b.y));
  }
}
check(minDist >= 68, `ícones não se sobrepõem depois de assentados (distância mínima ${minDist.toFixed(1)}px)`);

const stillMoving = later.sprites.filter((s, i) => s.transform !== settled.sprites[i].transform).length;
check(stillMoving === 0, `física assentou (${stillMoving} ícones ainda mudando)`);

const rows = new Set(settled.sprites.map((s) => Math.round(s.y / 20))).size;
check(rows >= 2, `ícones se distribuíram em camadas (${rows} faixas de y)`);

// Arrasto: pega o primeiro sprite e puxa para o meio da arena.
const grabbed = settled.sprites.find((s) => s.x > 200 && s.x < settled.arena.width - 200) ?? settled.sprites[0];
const arenaBox = await page.evaluate(() => {
  const rect = document.querySelector('[data-footer-agent-team]').getBoundingClientRect();
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
});
await page.mouse.move(arenaBox.left + grabbed.x, arenaBox.top + grabbed.y);
await page.mouse.down();
await page.mouse.move(arenaBox.left + arenaBox.width / 2, arenaBox.top + arenaBox.height / 2, { steps: 12 });
await page.waitForTimeout(300);
const during = await readSprites(page);
const dragged = during.sprites.find((s) => s.id === grabbed.id);
const dragMoved = Math.hypot(dragged.x - grabbed.x, dragged.y - grabbed.y);
check(dragMoved > 40, `arrasto move o ícone pela arena (${dragMoved.toFixed(0)}px)`);
await page.mouse.up();
await page.waitForTimeout(2500);
const afterDrag = await readSprites(page);
const afterOut = afterDrag.sprites.filter(
  (s) => s.x < 36 - 2 || s.x > afterDrag.arena.width - 36 + 2 || s.y < 36 - 2 || s.y > afterDrag.arena.height - 36 + 2,
);
check(afterOut.length === 0, 'após arrastar e soltar, todos continuam dentro da arena');
let minAfterDrag = Infinity;
for (let i = 0; i < afterDrag.sprites.length; i += 1) {
  for (let j = i + 1; j < afterDrag.sprites.length; j += 1) {
    const a = afterDrag.sprites[i];
    const b = afterDrag.sprites[j];
    minAfterDrag = Math.min(minAfterDrag, Math.hypot(a.x - b.x, a.y - b.y));
  }
}
check(minAfterDrag >= 66, `colisão entre ícones continua após o arrasto (distância mínima ${minAfterDrag.toFixed(1)}px)`);

// --- Movimento reduzido ----------------------------------------------------
const reduced = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
await reduced.goto(url, { waitUntil: 'networkidle' });
await reduced.waitForTimeout(500);
await reduced.evaluate(() =>
  document.querySelector('[data-footer-agent-team]')?.scrollIntoView({ block: 'center', behavior: 'instant' }),
);
await reduced.waitForSelector('[data-footer-agent-team][data-ready="true"]');
const r1 = await readSprites(reduced);
await reduced.waitForTimeout(1200);
const r2 = await readSprites(reduced);
const rMoved = r1.sprites.filter((s, i) => s.transform !== r2.sprites[i].transform).length;
const rInk = r2.sprites.filter(
  (s) => s.x < 36 - 2 || s.x > r2.arena.width - 36 + 2 || s.y < 36 - 2 || s.y > r2.arena.height - 36 + 2,
).length;
check(rMoved === 0, 'prefers-reduced-motion mantém os ícones parados');
check(rInk === 0, 'grade estática do modo reduzido cabe na arena');
await reduced.close();

await browser.close();
if (errors > 0) {
  console.error(`\n${errors} falha(s).`);
  process.exit(1);
}
console.log('\nOK: arena de física do rodapé validada.');
