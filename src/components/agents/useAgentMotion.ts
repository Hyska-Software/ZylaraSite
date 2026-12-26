'use client';

import { useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';

/**
 * Preferências que controlam os ícones animados dos agentes.
 *
 * Combina a media query `prefers-reduced-motion` (via `useReducedMotion`) com
 * a classe `html.reduce-motion` que o app usa como preferência interna. O
 * `ready` evita divergência de hidratação: no servidor e no primeiro render do
 * cliente os componentes ficam no estado estático e só ativam o movimento
 * depois de medir o ambiente.
 */
export function useAgentMotion() {
  const prefersReduced = useReducedMotion();
  const [reduceClass, setReduceClass] = useState(false);
  const [finePointer, setFinePointer] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const root = document.documentElement;

    const syncReduce = () => setReduceClass(root.classList.contains('reduce-motion'));
    syncReduce();

    const classObserver = new MutationObserver(syncReduce);
    classObserver.observe(root, { attributes: true, attributeFilter: ['class'] });

    const pointerQuery = window.matchMedia('(pointer: fine)');
    const syncPointer = () => setFinePointer(pointerQuery.matches);
    syncPointer();
    pointerQuery.addEventListener('change', syncPointer);

    setReady(true);

    return () => {
      classObserver.disconnect();
      pointerQuery.removeEventListener('change', syncPointer);
    };
  }, []);

  return {
    ready,
    finePointer,
    reduced: Boolean(prefersReduced) || reduceClass,
  };
}
