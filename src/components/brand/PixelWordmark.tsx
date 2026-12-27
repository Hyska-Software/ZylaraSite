'use client';

import { useEffect, useRef } from 'react';
import { useAgentMotion } from '@/components/agents/useAgentMotion';
import { cn } from '@/lib/cn';

/**
 * Wordmark "ZYLARA" com o texto original em sans bold e distorção pixelada.
 *
 * O desenho em repouso é o mesmo texto de antes: as letras são compostas com a
 * fonte sans do site, peso 700, no mesmo enquadramento de 1000×200. O canvas
 * rasteriza essa tipografia para uma grade de 100×20 blocos; quando o ponteiro
 * se aproxima, a faixa ao redor do cursor é substituída por esses blocos, que
 * saltam em múltiplos inteiros de célula, somem em dither e alguns acendem no
 * accent — quadros de ~90ms, como um sprite de baixa resolução. Ao sair, o
 * texto original volta inteiro. Movimento reduzido mantém só o texto estático.
 */

const WORD = 'ZYLARA';
const LETTERS = [...WORD];
const VB_WIDTH = 1000;
const VB_HEIGHT = 200;
const FONT_SIZE = 168;
const TRACKING = 10;

/** Tamanho da célula de pixel em unidades do viewBox (grade 100×20). */
const CELL = 10;
const GRID_COLS = VB_WIDTH / CELL;
const GRID_ROWS = VB_HEIGHT / CELL;

/** Alcance do efeito, em células da grade. */
const RADIUS = 10;
/** Deslocamento máximo do empurrão de pixels, em células. */
const PUSH = 1.4;
/** Duração de um "quadro" de sprite; valores menores piscam mais rápido. */
const FRAME_MS = 90;

type LetterPlacement = { letter: string; x: number };
type WordmarkLayout = { letters: LetterPlacement[]; scale: number; tx: number; ty: number };

function hash(col: number, row: number, seed: number) {
  let value = (col * 374761393 + row * 668265263 + seed * 1442695041) >>> 0;
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  value = Math.imul(value ^ (value >>> 16), 2246822519);
  return ((value ^ (value >>> 15)) >>> 0) / 4294967295;
}

/** Mesma distribuição de letras do wordmark original, medida com a fonte real. */
function measureLayout(ctx: CanvasRenderingContext2D, font: string): WordmarkLayout | null {
  ctx.save();
  ctx.font = font;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  const widths = LETTERS.map((letter) => ctx.measureText(letter).width);
  if (widths.some((width) => !(width > 0))) {
    ctx.restore();
    return null;
  }

  let cursor = 0;
  const letters: LetterPlacement[] = LETTERS.map((letter, index) => {
    const placement = { letter, x: cursor };
    cursor += (widths[index] ?? 0) + TRACKING;
    return placement;
  });

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const placement of letters) {
    const metrics = ctx.measureText(placement.letter);
    const ascent = Number.isFinite(metrics.actualBoundingBoxAscent)
      ? metrics.actualBoundingBoxAscent
      : FONT_SIZE * 0.72;
    const descent = Number.isFinite(metrics.actualBoundingBoxDescent)
      ? metrics.actualBoundingBoxDescent
      : 0;
    const left = Number.isFinite(metrics.actualBoundingBoxLeft) ? metrics.actualBoundingBoxLeft : 0;
    const right = Number.isFinite(metrics.actualBoundingBoxRight)
      ? metrics.actualBoundingBoxRight
      : metrics.width;

    minX = Math.min(minX, placement.x - left);
    maxX = Math.max(maxX, placement.x + right);
    minY = Math.min(minY, FONT_SIZE - ascent);
    maxY = Math.max(maxY, FONT_SIZE + descent);
  }

  ctx.restore();

  const boxWidth = maxX - minX;
  const boxHeight = maxY - minY;
  if (!(boxWidth > 0) || !(boxHeight > 0)) return null;

  // `contain`: a palavra inteira cabe no quadro e fica centralizada nos dois eixos.
  const scale = Math.min(VB_WIDTH / boxWidth, VB_HEIGHT / boxHeight);
  const tx = (VB_WIDTH - boxWidth * scale) / 2 - minX * scale;
  const ty = (VB_HEIGHT - boxHeight * scale) / 2 - minY * scale;

  return { letters, scale, tx, ty };
}

/** Rasteriza o texto original na grade 100×20 para saber quais blocos têm tinta. */
function buildPixelMask(layout: WordmarkLayout, font: string, ink: string) {
  const grid = document.createElement('canvas');
  grid.width = GRID_COLS;
  grid.height = GRID_ROWS;
  const context = grid.getContext('2d', { willReadFrequently: true });
  const mask = new Uint8Array(GRID_COLS * GRID_ROWS);
  if (!context) return mask;

  context.setTransform(GRID_COLS / VB_WIDTH, 0, 0, GRID_ROWS / VB_HEIGHT, 0, 0);
  context.translate(layout.tx, layout.ty);
  context.scale(layout.scale, layout.scale);
  context.font = font;
  context.textAlign = 'left';
  context.textBaseline = 'alphabetic';
  context.fillStyle = ink;

  for (const placement of layout.letters) {
    context.fillText(placement.letter, placement.x, FONT_SIZE);
  }

  const data = context.getImageData(0, 0, GRID_COLS, GRID_ROWS).data;
  for (let index = 0; index < mask.length; index += 1) {
    mask[index] = (data[index * 4 + 3] ?? 0) >= 96 ? 1 : 0;
  }

  return mask;
}

export function PixelWordmark({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { reduced } = useAgentMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let alive = true;
    let layout: WordmarkLayout | null = null;
    let mask: Uint8Array | null = null;
    let font = '';
    let foreground = '';
    let accent = '';

    let frame = 0;
    let running = false;
    let pointerX = 0;
    let pointerY = 0;
    let lastStep = -1;
    let dirty = true;

    const readTokens = () => {
      const style = getComputedStyle(canvas);
      font = `700 ${FONT_SIZE}px ${style.fontFamily}`;
      foreground = style.color;
      const accentValue = getComputedStyle(document.documentElement)
        .getPropertyValue('--accent')
        .trim();
      accent = accentValue || foreground;
    };

    const fitCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.round(rect.width * dpr));
      const height = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
    };

    const drawSmoothText = () => {
      if (!layout) return;
      ctx.setTransform(canvas.width / VB_WIDTH, 0, 0, canvas.height / VB_HEIGHT, 0, 0);
      ctx.clearRect(0, 0, VB_WIDTH, VB_HEIGHT);
      ctx.translate(layout.tx, layout.ty);
      ctx.scale(layout.scale, layout.scale);
      ctx.font = font;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = foreground;
      for (const placement of layout.letters) {
        ctx.fillText(placement.letter, placement.x, FONT_SIZE);
      }
    };

    const drawRest = () => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawSmoothText();
    };

    const drawPixelDistortion = (gridX: number, gridY: number, seed: number) => {
      if (!layout || !mask) {
        drawRest();
        return;
      }

      // Base: o texto original inteiro.
      drawSmoothText();

      const minCol = Math.max(0, Math.floor(gridX - RADIUS - 1));
      const maxCol = Math.min(GRID_COLS - 1, Math.ceil(gridX + RADIUS + 1));
      const minRow = Math.max(0, Math.floor(gridY - RADIUS - 1));
      const maxRow = Math.min(GRID_ROWS - 1, Math.ceil(gridY + RADIUS + 1));

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const cellWidth = canvas.width / GRID_COLS;
      const cellHeight = canvas.height / GRID_ROWS;
      const radiusSq = RADIUS * RADIUS;

      // 1. Apaga, em blocos de grade, o texto suave dentro do raio.
      for (let row = minRow; row <= maxRow; row += 1) {
        for (let col = minCol; col <= maxCol; col += 1) {
          const dx = col + 0.5 - gridX;
          const dy = row + 0.5 - gridY;
          if (dx * dx + dy * dy > radiusSq) continue;
          const x0 = Math.round(col * cellWidth);
          const x1 = Math.round((col + 1) * cellWidth);
          const y0 = Math.round(row * cellHeight);
          const y1 = Math.round((row + 1) * cellHeight);
          ctx.clearRect(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0));
        }
      }

      // 2. Redesenha os blocos de tinta com saltos inteiros, dither e accent.
      for (let row = minRow; row <= maxRow; row += 1) {
        for (let col = minCol; col <= maxCol; col += 1) {
          if (!mask[row * GRID_COLS + col]) continue;

          const dx = col + 0.5 - gridX;
          const dy = row + 0.5 - gridY;
          const distance = Math.hypot(dx, dy);
          const falloff = 1 - distance / RADIUS;
          if (falloff <= 0) continue;

          const strength = falloff * falloff;
          const normalX = distance > 0.001 ? dx / distance : 0;
          const normalY = distance > 0.001 ? dy / distance : 0;
          const scatter = strength * PUSH;
          const jitter = strength * 0.55;

          const offsetX = Math.round(
            normalX * scatter + (hash(col, row, seed) - 0.5) * jitter * 2,
          );
          const offsetY = Math.round(
            normalY * scatter + (hash(col, row, seed + 17) - 0.5) * jitter * 2,
          );

          if (hash(col, row, seed + 31) < strength * 0.22) continue;

          const lit = hash(col, row, seed + 53) < strength * 0.2;
          ctx.fillStyle = lit ? accent : foreground;

          const x0 = Math.round((col + offsetX) * cellWidth);
          const x1 = Math.round((col + offsetX + 1) * cellWidth);
          const y0 = Math.round((row + offsetY) * cellHeight);
          const y1 = Math.round((row + offsetY + 1) * cellHeight);
          ctx.fillRect(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0));
        }
      }
    };

    const stop = () => {
      running = false;
      if (frame !== 0) {
        window.cancelAnimationFrame(frame);
        frame = 0;
      }
      lastStep = -1;
      drawRest();
    };

    const paint = (now: number) => {
      frame = 0;
      if (!running) return;

      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        stop();
        return;
      }

      const step = Math.floor(now / FRAME_MS);
      if (!dirty && step === lastStep) {
        frame = window.requestAnimationFrame(paint);
        return;
      }
      dirty = false;
      lastStep = step;

      const gridX = ((pointerX - rect.left) / rect.width) * GRID_COLS;
      const gridY = ((pointerY - rect.top) / rect.height) * GRID_ROWS;

      if (
        gridX < -RADIUS ||
        gridX > GRID_COLS + RADIUS ||
        gridY < -RADIUS ||
        gridY > GRID_ROWS + RADIUS
      ) {
        stop();
        return;
      }

      drawPixelDistortion(gridX, gridY, step & 0xffff);
      frame = window.requestAnimationFrame(paint);
    };

    const onPointerMove = (event: PointerEvent) => {
      pointerX = event.clientX;
      pointerY = event.clientY;

      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const cellSize = rect.width / GRID_COLS;
      const pad = RADIUS * cellSize + 24;
      const near =
        pointerX >= rect.left - pad &&
        pointerX <= rect.right + pad &&
        pointerY >= rect.top - pad &&
        pointerY <= rect.bottom + pad;

      if (!near) {
        if (running) stop();
        return;
      }

      if (!running) {
        running = true;
        dirty = true;
        lastStep = -1;
        frame = window.requestAnimationFrame(paint);
      } else {
        dirty = true;
      }
    };

    const onViewportChange = () => {
      if (running) dirty = true;
    };

    const rebuild = () => {
      readTokens();
      layout = measureLayout(ctx, font);
      mask = layout ? buildPixelMask(layout, font, foreground) : null;
      if (!layout) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      } else if (running) {
        dirty = true;
      } else {
        drawRest();
      }
    };

    fitCanvas();
    rebuild();

    const observer = new ResizeObserver(() => {
      fitCanvas();
      if (running) dirty = true;
      else drawRest();
    });
    observer.observe(canvas);

    document.fonts?.ready
      .then(() => {
        if (!alive) return;
        rebuild();
      })
      .catch(() => undefined);

    if (!reduced) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('scroll', onViewportChange, { passive: true });
      window.addEventListener('resize', onViewportChange, { passive: true });
      window.addEventListener('blur', stop);
      document.documentElement.addEventListener('pointerleave', stop);
    }

    return () => {
      alive = false;
      observer.disconnect();
      if (frame !== 0) window.cancelAnimationFrame(frame);
      if (!reduced) {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('scroll', onViewportChange);
        window.removeEventListener('resize', onViewportChange);
        window.removeEventListener('blur', stop);
        document.documentElement.removeEventListener('pointerleave', stop);
      }
    };
  }, [reduced]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-wordmark=""
      className={cn('pixel-wordmark select-none', className)}
    />
  );
}
