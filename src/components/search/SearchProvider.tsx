'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { SearchDialog } from '@/components/search/SearchDialog';

type SearchContextValue = {
  /** Abre a paleta, opcionalmente já com uma consulta. */
  open: (seed?: string) => void;
};

const SearchContext = createContext<SearchContextValue | null>(null);

/**
 * Paleta de busca do site.
 *
 * Uma única instância do `<dialog>` mora no layout do idioma: o botão da
 * navbar, o da documentação e o atalho Ctrl/Cmd+K abrem a mesma janela. O
 * estado não passa por contexto no servidor — só `answerEnabled`, um booleano
 * resolvido no build a partir da presença da chave do provedor.
 */
export function SearchProvider({
  answerEnabled,
  children,
}: {
  answerEnabled: boolean;
  children: ReactNode;
}) {
  const [state, setState] = useState<{ open: boolean; seed: string }>({ open: false, seed: '' });

  const open = useCallback((seed?: string) => {
    setState({ open: true, seed: seed ?? '' });
  }, []);

  const close = useCallback(() => {
    setState({ open: false, seed: '' });
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const isShortcut = event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey);
      if (!isShortcut) return;
      // Atalho global, como em qualquer command palette: com a paleta aberta,
      // ele fecha; fora dela, abre e devolve o foco ao campo.
      event.preventDefault();
      setState((current) => ({ open: !current.open, seed: '' }));
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const value = useMemo(() => ({ open }), [open]);

  return (
    <SearchContext.Provider value={value}>
      {children}
      <SearchDialog
        open={state.open}
        seed={state.seed}
        answerEnabled={answerEnabled}
        onClose={close}
      />
    </SearchContext.Provider>
  );
}

export function useSearch(): SearchContextValue {
  const context = useContext(SearchContext);
  if (!context) throw new Error('useSearch precisa estar dentro de <SearchProvider>.');
  return context;
}
