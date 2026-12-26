'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { CapsuleTabs } from '@/components/ui/CapsuleTabs';

/**
 * Bloco de código da documentação, com abas e cópia.
 *
 * As abas existem porque o mesmo comando muda por plataforma (Windows, macOS,
 * Linux) — é o padrão da doc do OpenCode que inspirou esta página. Com uma aba
 * só não há `tablist`: vira um rótulo e o bloco, sem foco desnecessário.
 * `CapsuleTabs` cuida de setas/Home/End e do indicador neutro; a cópia usa o
 * mesmo feedback de rótulo de antes.
 */
export function DocsCode({
  tabs,
  copyLabel,
  copiedLabel,
}: {
  tabs: readonly { label: string; code: string }[];
  copyLabel: string;
  copiedLabel: string;
}) {
  const [active, setActive] = useState(0);
  const [copied, setCopied] = useState(false);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const baseId = useId();

  useEffect(
    () => () => {
      if (timeout.current) clearTimeout(timeout.current);
    },
    [],
  );

  const currentTab = tabs[active] ?? tabs[0];
  if (!currentTab) return null;

  const multiple = tabs.length > 1;

  async function handleCopy() {
    const copiedOk = await copyText(currentTab?.code ?? '');
    if (!copiedOk) return;

    setCopied(true);
    if (timeout.current) clearTimeout(timeout.current);
    timeout.current = setTimeout(() => setCopied(false), 1600);
  }

  return (
    <div className="ui-info-card overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-border px-2 py-2">
        {multiple ? (
          <CapsuleTabs
            idBase={baseId}
            items={tabs.map((tab, index) => ({ id: String(index), label: tab.label }))}
            value={String(active)}
            onChange={(id) => setActive(Number(id))}
            label={tabs.map((tab) => tab.label).join(', ')}
            size="sm"
            className="min-w-0"
          />
        ) : (
          <p className="min-w-0 truncate px-1 font-mono text-xs text-foreground-muted">
            {currentTab.label}
          </p>
        )}

        <button
          type="button"
          onClick={handleCopy}
          className="ui-btn-ghost ui-btn-capsule-hover ui-btn-motion inline-flex h-8 shrink-0 items-center rounded-2xl px-2.5 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {copied ? copiedLabel : copyLabel}
        </button>
      </div>

      <div
        id={`${baseId}-panel`}
        role={multiple ? 'tabpanel' : undefined}
        aria-labelledby={multiple ? `${baseId}-tab-${active}` : undefined}
      >
        <pre
          tabIndex={0}
          className="scrollbar-none overflow-x-auto bg-code-bg px-3 py-3 font-mono text-xs leading-relaxed text-foreground focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
        >
          <code>{currentTab.code}</code>
        </pre>
      </div>
    </div>
  );
}

/**
 * Copia o comando.
 *
 * `navigator.clipboard` só existe em contexto seguro (https ou localhost) e
 * ainda depende de permissão; num site servido por IP na rede local ele falha.
 * Nesse caso cai na seleção + `execCommand`, que funciona dentro do gesto do
 * clique. Sem cópia, o botão não mente: o rótulo não muda.
 */
async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    // segue para o caminho legado
  }

  const area = document.createElement('textarea');
  area.value = value;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.top = '0';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();

  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    area.remove();
  }
}
