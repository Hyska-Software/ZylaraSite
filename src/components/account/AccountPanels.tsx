import type { ReactNode } from 'react';

/**
 * Blocos da área de conta.
 *
 * Componentes de servidor, sem estado: recebem texto já traduzido e dados já
 * formatados pela página. Isso mantém a formatação de data no servidor (com o
 * idioma da rota) e não manda JavaScript para uma tela que é só leitura.
 */

export function Panel({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="ui-card p-5">
      <h2 className="flex items-center gap-2.5 text-sm font-semibold text-foreground">
        <span aria-hidden="true" className="pixel-mark" />
        {title}
      </h2>
      {description ? (
        <p className="mt-1 text-xs leading-relaxed text-foreground-muted">{description}</p>
      ) : null}
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function KeyValueList({ items }: { items: { label: string; value: string }[] }) {
  return (
    <dl className="flex flex-col gap-2">
      {items.map((item) => (
        <div key={item.label} className="flex items-baseline justify-between gap-4">
          <dt className="text-xs text-foreground-muted">{item.label}</dt>
          <dd className="min-w-0 truncate text-right text-xs text-foreground">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function DeviceList({
  devices,
  empty,
  lastSeenLabel,
}: {
  devices: { id: string; name: string; platform: string; lastSeen: string }[];
  empty: string;
  lastSeenLabel: string;
}) {
  if (devices.length === 0) {
    return <p className="text-xs text-foreground-muted">{empty}</p>;
  }

  return (
    <ul className="flex flex-col gap-2">
      {devices.map((device) => (
        <li
          key={device.id}
          className="ui-well flex items-baseline justify-between gap-4 px-3 py-2"
        >
          <span className="min-w-0 truncate text-xs text-foreground">{device.name}</span>
          <span className="shrink-0 text-2xs text-foreground-muted">
            {device.platform}
            {device.lastSeen ? ` · ${lastSeenLabel} ${device.lastSeen}` : ''}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function BetaList({
  releases,
  labels,
}: {
  releases: {
    version: string;
    published: string;
    notesHref: string;
    files: { label: string; href: string; size: string }[];
  }[];
  labels: { empty: string; notes: string; download: string };
}) {
  if (releases.length === 0) {
    return <p className="text-xs text-foreground-muted">{labels.empty}</p>;
  }

  return (
    <ul className="flex flex-col gap-3">
      {releases.map((release) => (
        <li key={release.version} className="ui-well px-3 py-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <span className="text-xs font-medium text-foreground">v{release.version}</span>
            <span className="text-2xs text-foreground-muted">{release.published}</span>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            {release.files.map((file) => (
              <a
                key={file.href}
                href={file.href}
                title={labels.download}
                className="ui-pill px-2.5 py-1 font-mono text-2xs text-foreground-muted transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                {file.label}
                {file.size ? <span className="text-foreground-muted"> · {file.size}</span> : null}
              </a>
            ))}

            <a
              href={release.notesHref}
              target="_blank"
              rel="noreferrer noopener"
              className="text-2xs text-foreground-muted underline-offset-4 transition-colors hover:text-foreground hover:underline"
            >
              {labels.notes}
            </a>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Estado vazio explícito: nunca inventar dado de conta. */
export function NoticePanel({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="ui-info-card p-5">
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="mt-2 text-xs leading-relaxed text-foreground-muted">{body}</p>
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}
