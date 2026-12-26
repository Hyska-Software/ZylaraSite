'use client';

import { motion, useReducedMotion } from 'motion/react';
import { ZYLARA_PARTS, ZYLARA_VIEWBOX } from './ZylaraGlyph';

type AnimatedZylaraProps = {
  size?: number;
  className?: string;
};

const TONE_FILL: Record<string, string> = {
  brand: 'var(--brand)',
  'brand-alt': 'var(--brand)',
  muzzle: 'var(--brand-muzzle)',
  eye: 'var(--brand-eye)',
};

/**
 * O logo oficial do Zylara com uma única animação: flutuação lenta.
 * A arte nunca é alterada (mesmos paths, mesmas cores) e não há efeito
 * passando por cima da marca. Com `prefers-reduced-motion` fica estático.
 */
export function AnimatedZylara({ size = 280, className }: AnimatedZylaraProps) {
  const reduced = useReducedMotion();

  return (
    <div
      className={className}
      style={{ width: size, height: size }}
      aria-hidden="true"
      data-reduced={reduced ? 'true' : undefined}
    >
      <motion.svg
        viewBox={ZYLARA_VIEWBOX}
        width="100%"
        height="100%"
        focusable="false"
        style={{ fillRule: 'evenodd', clipRule: 'evenodd', overflow: 'visible' }}
        animate={reduced ? undefined : { y: [0, -9, 0] }}
        transition={
          reduced
            ? undefined
            : {
                duration: 6,
                repeat: Infinity,
                ease: 'easeInOut',
              }
        }
      >
        {ZYLARA_PARTS.map((part, index) => (
          <path key={index} d={part.d} fill={TONE_FILL[part.tone]} />
        ))}
      </motion.svg>
    </div>
  );
}
