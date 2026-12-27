/**
 * Checagem do wordmark do footer: texto original + distorção pixelada.
 *
 * Cobre:
 * 1. o canvas mantém o texto ZYLARA em sans bold, preenchido e centralizado;
 * 2. em repouso o desenho é suave (antialiased), com 6 letras separadas;
 * 3. com o cursor perto, o texto vira blocos de pixel (grade 100×20) que
 *    saltam, somem em dither e acendem no accent;
 * 4. ao sair, o canvas volta exatamente ao texto original;
 * 5. `prefers-reduced-motion` e `html.reduce-motion` mantêm o texto estático.
 *
 * Uso: node scripts/check-footer-wordmark.mjs [url]
 */
import { chromium } from '@playwright/test';

const url = process.argv[2] ?? 'http://localhost:3120/pt-BR';
const browser = await chromium.launch();

const openPage = async (options = {}) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, ...options });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() =>
    document.querySelector('footer')?.scrollIntoView({ block: 'end', behavior: 'instant' }),
  );
  await page.waitForTimeout(450);
  return page;
};

const restMetrics = (page) =>
  page.evaluate(() => {
    const canvas = document.querySelector('footer [data-wordmark]');
    if (!(canvas instanceof HTMLCanvasElement)) return null;
    const rect = canvas.getBoundingClientRect();
    const context = canvas.getContext('2d');
    const { width, height } = canvas;
    const data = context.getImageData(0, 0, width, height).data;

    let ink = 0;
    let partial = 0;
    const columns = new Uint8Array(width);
    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const alpha = data[(y * width + x) * 4 + 3];
        if (alpha === 0) continue;
        columns[x] = 1;
        if (alpha < 250) partial += 1;
        if (alpha > 32) {
          ink += 1;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    let runs = 0;
    let inRun = false;
    for (let x = 0; x < width; x += 1) {
      if (columns[x] && !inRun) {
        runs += 1;
        inRun = true;
      } else if (!columns[x]) {
        inRun = false;
      }
    }

    return {
      canvasWidth: width,
      canvasHeight: height,
      cssWidth: rect.width,
      cssHeight: rect.height,
      aspect: rect.width / rect.height,
      ink,
      partial,
      runs,
      minX,
      maxX,
      minY,
      maxY,
    };
  });

const moveToCenter = (page) =>
  page.evaluate(() => {
    const rect = document.querySelector('footer [data-wordmark]').getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  });

// --- Página normal ---------------------------------------------------------
const page = await openPage();
const calm = await restMetrics(page);
if (!calm) {
  console.error('✗ canvas do wordmark não encontrado');
  process.exit(1);
}

console.log(
  `canvas: ${calm.canvasWidth}×${calm.canvasHeight}px (backing) | CSS ${calm.cssWidth.toFixed(0)}×${calm.cssHeight.toFixed(0)}px | aspecto ${calm.aspect.toFixed(2)}`,
);
console.log(
  `texto em repouso: ${calm.runs} letras | tinta ${calm.ink}px | antialias ${calm.partial}px`,
);

if (Math.abs(calm.aspect - 5) > 0.02) {
  console.error(`✗ aspecto deveria ser 5:1, veio ${calm.aspect.toFixed(3)}`);
  process.exit(1);
}
if (calm.runs !== 6) {
  console.error(`✗ esperava 6 letras separadas no texto original, encontrei ${calm.runs} blocos`);
  process.exit(1);
}
if (calm.partial < 200) {
  console.error('✗ o texto em repouso não parece renderizado com antialias suave');
  process.exit(1);
}

const inkWidth = calm.maxX - calm.minX + 1;
const leftGap = calm.minX;
const rightGap = calm.canvasWidth - 1 - calm.maxX;
const topGap = calm.minY;
const bottomGap = calm.canvasHeight - 1 - calm.maxY;
console.log(
  `enquadramento: largura=${(inkWidth / calm.canvasWidth * 100).toFixed(1)}% | margens esq=${leftGap}px dir=${rightGap}px topo=${topGap}px base=${bottomGap}px`,
);

if (inkWidth < calm.canvasWidth * 0.95) {
  console.error('✗ o texto não preenche a largura como o wordmark original');
  process.exit(1);
}
if (Math.abs(leftGap - rightGap) > 2 || Math.abs(topGap - bottomGap) > 2) {
  console.error('✗ o texto não está centralizado no quadro');
  process.exit(1);
}

// Guarda o estado de repouso no navegador para comparar depois.
await page.evaluate(() => {
  const canvas = document.querySelector('footer [data-wordmark]');
  window.__calmWordmark = new Uint8ClampedArray(
    canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data,
  );
  window.__wordmarkW = canvas.width;
  window.__wordmarkH = canvas.height;
});

// --- Efeito pixelado --------------------------------------------------------
const center = await moveToCenter(page);
await page.mouse.move(center.x, center.y);
await page.waitForTimeout(320);

const active = await page.evaluate(() => {
  const canvas = document.querySelector('footer [data-wordmark]');
  const context = canvas.getContext('2d');
  const { width, height } = canvas;
  const data = context.getImageData(0, 0, width, height).data;
  const calm = window.__calmWordmark;
  const cols = 100;
  const rows = 20;
  const cellW = width / cols;
  const cellH = height / rows;

  const accentHex = getComputedStyle(document.documentElement)
    .getPropertyValue('--accent')
    .trim();
  const rgbMatch = accentHex.match(/^#([0-9a-f]{6})$/i);
  const accent = rgbMatch
    ? [
        parseInt(rgbMatch[1].slice(0, 2), 16),
        parseInt(rgbMatch[1].slice(2, 4), 16),
        parseInt(rgbMatch[1].slice(4, 6), 16),
      ]
    : null;

  let changed = 0;
  let accentPixels = 0;
  let accentCenters = 0;

  for (let i = 0; i < data.length; i += 4) {
    const delta =
      Math.abs(data[i] - calm[i]) +
      Math.abs(data[i + 1] - calm[i + 1]) +
      Math.abs(data[i + 2] - calm[i + 2]) +
      Math.abs(data[i + 3] - calm[i + 3]);
    if (delta > 40) changed += 1;
    if (accent && data[i + 3] > 200) {
      const dr = Math.abs(data[i] - accent[0]);
      const dg = Math.abs(data[i + 1] - accent[1]);
      const db = Math.abs(data[i + 2] - accent[2]);
      if (dr < 12 && dg < 12 && db < 12) accentPixels += 1;
    }
  }

  if (accent) {
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const x = Math.min(width - 1, Math.floor((col + 0.5) * cellW));
        const y = Math.min(height - 1, Math.floor((row + 0.5) * cellH));
        const i = (y * width + x) * 4;
        if (data[i + 3] < 200) continue;
        const dr = Math.abs(data[i] - accent[0]);
        const dg = Math.abs(data[i + 1] - accent[1]);
        const db = Math.abs(data[i + 2] - accent[2]);
        if (dr < 12 && dg < 12 && db < 12) accentCenters += 1;
      }
    }
  }

  return {
    changed,
    total: width * height,
    accentPixels,
    accentCenters,
    cellArea: cellW * cellH,
  };
});

const ratio = (active.changed / active.total) * 100;
console.log(
  `distorção ativa: ${active.changed} px alterados (${ratio.toFixed(2)}%) | accent: ${active.accentCenters} células / ${active.accentPixels} px`,
);

if (ratio < 0.5) {
  console.error('✗ a distorção pixelada não altera pixels suficientes');
  process.exit(1);
}
if (active.accentCenters < 1) {
  console.error('✗ nenhum bloco de pixel acendeu no accent');
  process.exit(1);
}
if (active.accentPixels < active.accentCenters * active.cellArea * 0.45) {
  console.error('✗ o accent não está desenhado em blocos inteiros da grade');
  process.exit(1);
}
console.log('✓ distorção ativa em blocos de pixel com saltos, dither e accent');

// --- Volta ao texto original ------------------------------------------------
await page.mouse.move(5, 5);
await page.waitForTimeout(420);
const restored = await page.evaluate(() => {
  const canvas = document.querySelector('footer [data-wordmark]');
  const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
  const calm = window.__calmWordmark;
  let changed = 0;
  for (let i = 0; i < data.length; i += 1) {
    if (data[i] !== calm[i]) changed += 1;
  }
  return changed;
});
if (restored > 64) {
  console.error(`✗ o canvas não voltou ao texto original (${restored} canais diferentes)`);
  process.exit(1);
}
console.log('✓ ao sair, o texto original em sans bold volta intacto');

// --- Modo reduzido por media query -----------------------------------------
const reduced = await openPage({ reducedMotion: 'reduce' });
await reduced.evaluate(() => {
  const canvas = document.querySelector('footer [data-wordmark]');
  window.__calmWordmark = new Uint8ClampedArray(
    canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data,
  );
});
const reducedCenter = await moveToCenter(reduced);
await reduced.mouse.move(reducedCenter.x, reducedCenter.y);
await reduced.waitForTimeout(350);
const reducedChanged = await reduced.evaluate(() => {
  const canvas = document.querySelector('footer [data-wordmark]');
  const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
  const calm = window.__calmWordmark;
  let changed = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (
      Math.abs(data[i] - calm[i]) +
        Math.abs(data[i + 1] - calm[i + 1]) +
        Math.abs(data[i + 2] - calm[i + 2]) +
        Math.abs(data[i + 3] - calm[i + 3]) >
      40
    ) {
      changed += 1;
    }
  }
  return changed;
});
await reduced.close();
if (reducedChanged > 0) {
  console.error(`✗ prefers-reduced-motion deveria manter o texto intacto (${reducedChanged} px mudaram)`);
  process.exit(1);
}
console.log('✓ prefers-reduced-motion mantém o texto estático');

// --- Modo reduzido pela classe html.reduce-motion --------------------------
await page.mouse.move(5, 5);
await page.waitForTimeout(300);
await page.evaluate(() => document.documentElement.classList.add('reduce-motion'));
await page.waitForTimeout(150);
await page.evaluate(() => {
  const canvas = document.querySelector('footer [data-wordmark]');
  window.__calmWordmark = new Uint8ClampedArray(
    canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data,
  );
});
await page.mouse.move(center.x, center.y);
await page.waitForTimeout(350);
const classChanged = await page.evaluate(() => {
  const canvas = document.querySelector('footer [data-wordmark]');
  const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
  const calm = window.__calmWordmark;
  let changed = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (
      Math.abs(data[i] - calm[i]) +
        Math.abs(data[i + 1] - calm[i + 1]) +
        Math.abs(data[i + 2] - calm[i + 2]) +
        Math.abs(data[i + 3] - calm[i + 3]) >
      40
    ) {
      changed += 1;
    }
  }
  return changed;
});
await page.evaluate(() => document.documentElement.classList.remove('reduce-motion'));
if (classChanged > 0) {
  console.error(`✗ html.reduce-motion deveria manter o texto intacto (${classChanged} px mudaram)`);
  process.exit(1);
}
console.log('✓ html.reduce-motion mantém o texto estático');

await browser.close();
console.log('\nOK: wordmark original com distorção pixelada funcionando.');
