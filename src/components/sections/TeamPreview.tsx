'use client';

import { Fragment, useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { AgentIcon } from '@/components/agents/AgentIcon';
import { BrandIcon } from '@/components/brand/ProviderIcons';
import { Logo } from '@/components/brand/Logo';
import type { AgentIconId } from '@/lib/agentIcons';
import { cn } from '@/lib/cn';

/* Réplica navegável do layout Agents do app (DESIGN.md §5/§6): trilho, barra
 * lateral, abas, transcrição e composer. As respostas são roteirizadas. */

const agents = {
  clesson: { icon: 'engineer', tint: 'demo-tint-purple' },
  reviewer: { icon: 'reviewer', tint: 'demo-tint-orange' },
  designer: { icon: 'designer', tint: 'demo-tint-magenta' },
  writer: { icon: 'writer', tint: 'demo-tint-pink' },
  analyst: { icon: 'analyst', tint: 'demo-tint-yellow' },
  coder: { icon: 'coder', tint: 'demo-tint-emerald' },
} as const satisfies Record<string, { icon: AgentIconId; tint: string }>;

type AgentKey = keyof typeof agents;

const rooms = {
  sales: ['analyst', 'writer'],
  review: ['coder', 'reviewer'],
} as const satisfies Record<string, readonly [AgentKey, AgentKey]>;

type RoomKey = keyof typeof rooms;
type ChatKey = AgentKey | RoomKey;

const pinned: readonly AgentKey[] = ['clesson', 'reviewer', 'designer', 'writer'];
const department: readonly AgentKey[] = ['analyst', 'coder'];
const roomKeys = Object.keys(rooms) as RoomKey[];
const allChats: readonly ChatKey[] = [...pinned, ...department, ...roomKeys];
const efforts = ['effortHigh', 'effortMedium', 'effortLow'] as const;

const isRoom = (key: ChatKey): key is RoomKey => key in rooms;

/* Cada conversa tem um formato próprio: quem fala (0 = líder, 1 = segundo
 * agente do canal) e quais blocos entram na resposta. */
type Part = 'reply' | 'followup' | 'answer' | 'stats' | 'list' | 'code' | 'file';
type Turn = { ask: 'prompt' | 'question' } | { by: 0 | 1; parts: readonly Part[] };

const scripts: Record<ChatKey, readonly Turn[]> = {
  clesson: [{ ask: 'prompt' }, { by: 0, parts: ['reply', 'stats', 'followup'] }],
  reviewer: [
    { ask: 'prompt' },
    { by: 0, parts: ['reply'] },
    { ask: 'question' },
    { by: 0, parts: ['answer'] },
  ],
  designer: [{ ask: 'prompt' }, { by: 0, parts: ['reply', 'file'] }],
  writer: [{ ask: 'prompt' }, { by: 0, parts: ['reply', 'list', 'followup'] }],
  analyst: [{ ask: 'prompt' }, { by: 0, parts: ['reply', 'stats', 'file'] }],
  coder: [{ ask: 'prompt' }, { by: 0, parts: ['reply', 'code', 'followup'] }],
  sales: [
    { ask: 'prompt' },
    { by: 0, parts: ['reply', 'stats', 'file'] },
    { by: 1, parts: ['followup'] },
  ],
  review: [
    { ask: 'prompt' },
    { by: 0, parts: ['reply'] },
    { by: 1, parts: ['followup'] },
    { ask: 'question' },
    { by: 0, parts: ['answer'] },
  ],
};

const snippet = `- height: 40px;
+ min-height: 40px;
+ line-height: 1.3;`;

type Sent = { text: string; replied: boolean };

const ICONS = {
  panel: 'M4 4h16v16H4zM9 4v16',
  plug: 'M9 3v5m6-5v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4',
  zap: 'M13 3 5 13h6l-1 8 8-10h-6z',
  bot: 'M5 9h14v10H5zM12 5v4M9 13v1m6-1v1',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  tasks: 'm3 7 2 2 3-3M3 16l2 2 3-3M11 7h10M11 12h10M11 17h10',
  activity: 'M3 12h4l3-8 4 16 3-8h4',
  board: 'M4 4h16v16H4zM9 8v8M15 8v4',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm5 12 4 4',
  plus: 'M12 5v14M5 12h14',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1m0-12.8-2.1 2.1m-8.6 8.6-2.1 2.1',
  message: 'M4 5h16v12H9l-5 4zM12 8v6m-3-3h6',
  chevron: 'm7 10 5 5 5-5',
  folder: 'M3 6h6l2 2h10v11H3z',
  edit: 'M4 20h4L20 8l-4-4L4 16z',
  clip: 'm20 11-8.5 8.5a5 5 0 0 1-7-7L13 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L14 7',
  mic: 'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3',
  spark: 'M11 4l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM19 3v4m-2-2h4',
  up: 'M12 19V5m-6 6 6-6 6 6',
  file: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7m-7 4h5',
} as const;

function Icon({ name, size = 16 }: { name: keyof typeof ICONS; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

/** `**negrito**` das respostas roteirizadas. */
function Rich({ text }: { text: string }) {
  return text.split('**').map((part, index) =>
    index % 2 ? (
      <strong key={index} className="text-foreground font-semibold">
        {part}
      </strong>
    ) : (
      part
    ),
  );
}

function Dots() {
  return (
    <span aria-hidden="true" className="flex gap-1">
      {[0, 150, 300].map((delay) => (
        <span
          key={delay}
          className="bg-foreground-muted size-1.5 animate-pulse rounded-full"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
    </span>
  );
}

const bubble =
  'ring-border w-fit max-w-[92%] rounded-3xl px-4 py-2.5 text-sm ring-1 ring-inset sm:max-w-[80%]';
const agentBubble = cn(bubble, 'bg-surface-raised text-foreground-muted rounded-tl-lg');

export function TeamPreview() {
  const t = useTranslations('Demo');
  const [chat, setChat] = useState<ChatKey>('clesson');
  const [fresh, setFresh] = useState(false);
  const [sidebar, setSidebar] = useState(true);
  const [groups, setGroups] = useState({ department: true, channels: true });
  const [draft, setDraft] = useState('');
  const [effort, setEffort] = useState(0);
  const [sent, setSent] = useState<Record<string, Sent[]>>({});
  const [pending, setPending] = useState<string | null>(null);
  const log = useRef<HTMLDivElement>(null);

  const room = isRoom(chat) ? chat : null;
  const members: readonly AgentKey[] = isRoom(chat) ? rooms[chat] : [chat];
  const lead = members[0] as AgentKey;
  const second = members[1] ?? lead;
  const name = (key: AgentKey) => t(`agents.${key}.name`);
  const title = (key: ChatKey) => (isRoom(key) ? t(`rooms.${key}`) : name(key));
  const thread = `${chat}:${fresh ? 'new' : 'main'}`;
  const messages = sent[thread] ?? [];
  const empty = fresh && messages.length === 0;

  useEffect(() => {
    if (!pending) return;
    const timer = window.setTimeout(() => {
      setSent((all) => ({
        ...all,
        [pending]: (all[pending] ?? []).map((item) => ({ ...item, replied: true })),
      }));
      setPending(null);
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [pending]);

  // Rola só a transcrição: scrollIntoView moveria a página inteira.
  useEffect(() => {
    const node = log.current;
    if (node) node.scrollTop = sent[thread]?.length ? node.scrollHeight : 0;
  }, [thread, sent]);

  function open(key: ChatKey) {
    setChat(key);
    setFresh(false);
    setDraft('');
  }

  function send(text: string) {
    const value = text.trim();
    if (!value || pending) return;
    setSent((all) => ({
      ...all,
      [thread]: [...(all[thread] ?? []), { text: value, replied: false }],
    }));
    setPending(thread);
    setDraft('');
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    send(draft);
  }

  const userBubble = (text: string) => (
    <p
      className={cn(
        bubble,
        'ml-auto rounded-tr-lg break-words',
        room ? 'bg-user-bubble text-foreground' : cn('demo-agent-bubble', agents[lead].tint),
      )}
    >
      {text}
    </p>
  );

  /* Em conversa 1:1 o app não repete o avatar; em canais mantém avatar e nome. */
  const reply = (key: AgentKey, children: React.ReactNode) => (
    <div className="flex items-start gap-3">
      {room ? <AgentIcon id={agents[key].icon} size={36} className="shrink-0" /> : null}
      <div className="min-w-0 flex-1 space-y-2">
        {room ? <p className="text-xs font-semibold">{name(key)}</p> : null}
        {children}
      </div>
    </div>
  );

  const part = (kind: Part) => {
    if (kind === 'stats') {
      return (
        <ul className="grid grid-cols-3 gap-2">
          {(['stat1', 'stat2', 'stat3'] as const).map((stat) => (
            <li key={stat} className="ui-info-card min-w-0 p-2.5 sm:p-3">
              <p className="text-foreground-muted text-2xs truncate">
                {t(`chats.${chat}.${stat}.label`)}
              </p>
              <p className="text-base font-semibold tabular-nums sm:text-lg">
                {t(`chats.${chat}.${stat}.value`)}
              </p>
              <p className="text-foreground-muted text-2xs">{t(`chats.${chat}.${stat}.note`)}</p>
            </li>
          ))}
        </ul>
      );
    }
    if (kind === 'file') {
      return (
        <div className="ui-info-card flex w-fit max-w-full items-center gap-3 px-3 py-2.5">
          <span className="text-accent">
            <Icon name="file" size={18} />
          </span>
          <span className="min-w-0 truncate font-mono text-xs">{t(`chats.${chat}.file`)}</span>
        </div>
      );
    }
    if (kind === 'code') {
      return (
        <pre className="ui-well max-w-full overflow-x-auto p-3 font-mono text-xs sm:max-w-[80%]">
          <code>{snippet}</code>
        </pre>
      );
    }
    if (kind === 'list') {
      return (
        <ul className={cn(agentBubble, 'list-disc space-y-1 pl-8')}>
          {(['item1', 'item2', 'item3'] as const).map((item) => (
            <li key={item}>
              <Rich text={t(`chats.${chat}.${item}`)} />
            </li>
          ))}
        </ul>
      );
    }
    return (
      <p className={agentBubble}>
        <Rich text={t(`chats.${chat}.${kind}`)} />
      </p>
    );
  };

  const agentRow = (key: AgentKey) => (
    <button
      type="button"
      key={key}
      aria-pressed={chat === key}
      onClick={() => open(key)}
      className={cn(
        'ui-menu-item flex w-full cursor-pointer items-center gap-2.5 px-2 py-1.5 text-left',
        agents[key].tint,
        chat === key && 'demo-agent-selected',
      )}
    >
      <AgentIcon id={agents[key].icon} size={36} className="shrink-0" />
      <span className="min-w-0">
        <span className="text-foreground block truncate text-sm font-semibold">{name(key)}</span>
        <span className="text-foreground-muted block truncate text-xs">
          {t(`agents.${key}.role`)}
        </span>
      </span>
    </button>
  );

  const groupHeader = (group: keyof typeof groups, label: string, count: number) => (
    <button
      type="button"
      aria-expanded={groups[group]}
      onClick={() => setGroups((state) => ({ ...state, [group]: !state[group] }))}
      className="text-foreground-muted hover:text-foreground mt-3 flex h-8 w-full cursor-pointer items-center gap-1.5 px-2 text-xs font-medium"
    >
      <span className={cn('transition-transform', !groups[group] && '-rotate-90')}>
        <Icon name="chevron" size={12} />
      </span>
      {label}
      <span className="bg-surface-hover text-2xs rounded-full px-1.5">{count}</span>
    </button>
  );

  const stack = (key: RoomKey) => (
    <span aria-hidden="true" className="flex -space-x-2">
      {rooms[key].map((member) => (
        <AgentIcon key={member} id={agents[member].icon} size={24} />
      ))}
    </span>
  );

  return (
    <div
      data-agent-collider
      role="group"
      aria-label={t('label')}
      className="bg-surface shadow-float ring-border-strong mx-auto flex h-[38rem] max-w-6xl overflow-hidden rounded-2xl text-left ring-1 ring-inset lg:h-[42rem]"
    >
      {/* Trilho de ícones */}
      <div className="text-foreground-muted hidden w-11 shrink-0 flex-col items-center gap-1 py-2.5 lg:flex">
        <Logo size={24} withWordmark={false} />
        <button
          type="button"
          aria-label={t('toggleSidebar')}
          title={t('toggleSidebar')}
          aria-pressed={sidebar}
          onClick={() => setSidebar((value) => !value)}
          className="hover:bg-surface-hover hover:text-foreground mt-2 grid size-9 cursor-pointer place-items-center rounded-xl"
        >
          <Icon name="panel" />
        </button>
        <div aria-hidden="true" className="flex flex-1 flex-col items-center gap-1">
          {(
            ['plug', 'zap', 'bot', 'grid', 'tasks', 'activity', 'board', 'search', 'plus'] as const
          ).map((icon) => (
            <span key={icon} className="grid size-9 place-items-center">
              <Icon name={icon} />
            </span>
          ))}
          <span className="bg-accent-soft text-accent-ink mt-auto grid size-8 place-items-center rounded-full text-xs font-semibold">
            H
          </span>
          <span className="grid size-9 place-items-center">
            <Icon name="gear" />
          </span>
        </div>
      </div>

      {/* Barra lateral de agentes */}
      <div
        className={cn(
          'hidden w-60 shrink-0 scrollbar-none overflow-y-auto px-3 py-2.5',
          sidebar && 'md:block',
        )}
      >
        <p className="flex h-7 items-center justify-between px-1 text-sm font-semibold">
          {t('agentsTitle')}
          <span className="bg-surface-hover text-foreground-muted text-2xs rounded-full px-1.5">
            {pinned.length + department.length}
          </span>
        </p>
        <button
          type="button"
          onClick={() => {
            setChat(lead);
            setFresh(true);
            setSent((all) => ({ ...all, [`${lead}:new`]: [] }));
            if (pending === `${lead}:new`) setPending(null);
          }}
          className="ui-btn-capsule mt-2 flex h-9 w-full cursor-pointer items-center gap-2 rounded-xl px-3 text-xs font-medium"
        >
          <Icon name="message" size={14} />
          {t('newConversation')}
        </button>
        {pending ? (
          <p className="bg-accent-soft text-accent-ink mt-2 flex h-8 items-center gap-2 rounded-xl px-3 text-xs">
            <Icon name="activity" size={14} />
            {t('running')}
          </p>
        ) : null}

        <p className="text-foreground-muted mt-3 px-2 text-xs font-medium">{t('pinned')}</p>
        <div className="mt-1.5 grid grid-cols-4 gap-1">
          {pinned.map((key) => (
            <button
              type="button"
              key={key}
              aria-pressed={chat === key}
              onClick={() => open(key)}
              className={cn(
                'ui-menu-item flex min-w-0 cursor-pointer flex-col items-center justify-center gap-1 px-0.5 py-1.5',
                agents[key].tint,
                chat === key && 'demo-agent-selected',
              )}
            >
              <AgentIcon id={agents[key].icon} size={36} />
              <span className="text-foreground text-2xs block w-full truncate text-center">
                {name(key)}
              </span>
            </button>
          ))}
        </div>

        {groupHeader('department', t('department'), department.length)}
        {groups.department ? <div className="space-y-0.5">{department.map(agentRow)}</div> : null}

        {groupHeader('channels', t('channels'), roomKeys.length)}
        {groups.channels ? (
          <div className="space-y-0.5">
            {roomKeys.map((key) => (
              <button
                type="button"
                key={key}
                aria-pressed={chat === key}
                onClick={() => open(key)}
                className="ui-menu-item aria-pressed:bg-accent-soft flex w-full cursor-pointer items-center gap-2.5 px-2 py-1.5 text-left text-xs font-medium"
              >
                {stack(key)}
                <span className="truncate">{t(`rooms.${key}`)}</span>
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {/* Conversa */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-11 shrink-0 items-center gap-1 px-2">
          <button
            type="button"
            onClick={() => setFresh(false)}
            aria-pressed={!fresh}
            className="aria-pressed:bg-surface-raised aria-pressed:ring-border text-foreground flex h-8 min-w-0 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-xs font-medium aria-pressed:ring-1 aria-pressed:ring-inset"
          >
            {room ? stack(room) : <AgentIcon id={agents[lead].icon} size={24} />}
            <span className="truncate">{room ? title(chat) : t('mainConversation')}</span>
          </button>
          {fresh ? (
            <span className="bg-surface-raised ring-border flex h-8 min-w-0 items-center rounded-lg px-2.5 text-xs font-medium ring-1 ring-inset">
              <span className="truncate">{t('newConversation')}</span>
            </span>
          ) : null}
          <div
            aria-hidden="true"
            className="text-foreground-muted ml-auto hidden items-center gap-3 px-2 xl:flex"
          >
            <Icon name="bot" size={14} />
            <Icon name="folder" size={14} />
            <span className="ui-pill text-2xs px-2 py-0.5 tabular-nums">
              <span className="bg-success size-1.5 rounded-full" />
              48% · $0.96
            </span>
            <Icon name="edit" size={14} />
          </div>
          <div
            aria-hidden="true"
            className="text-foreground-muted ml-auto hidden gap-4 px-2 sm:flex xl:ml-0"
          >
            {['M5 12h14', 'M6 6h12v12H6z', 'm6 6 12 12M6 18 18 6'].map((d) => (
              <svg
                key={d}
                viewBox="0 0 24 24"
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
              >
                <path d={d} />
              </svg>
            ))}
          </div>
        </div>

        {/* Seletor compacto quando a barra lateral não cabe */}
        <div className="flex shrink-0 scrollbar-none gap-1 overflow-x-auto px-2 pb-2 md:hidden">
          {allChats.map((key) => (
            <button
              type="button"
              key={key}
              aria-pressed={chat === key}
              onClick={() => open(key)}
              className="ui-menu-item aria-pressed:bg-accent-soft flex shrink-0 cursor-pointer items-center gap-1.5 px-2.5 py-1 text-xs"
            >
              {isRoom(key) ? '#' : <AgentIcon id={agents[key].icon} size={24} />}
              {title(key)}
            </button>
          ))}
        </div>

        <div className="bg-background flex min-h-0 flex-1 flex-col md:rounded-tl-lg">
          <div ref={log} role="log" className="min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto max-w-3xl space-y-4 px-3 py-5 sm:px-6">
              {empty ? (
                <div className="flex flex-col items-center py-8 text-center">
                  <AgentIcon id={agents[lead].icon} size={60} />
                  <p className="mt-3 text-xl font-semibold">{name(lead)}</p>
                  <p className="text-foreground-muted text-xs">{t(`agents.${lead}.role`)}</p>
                  <button
                    type="button"
                    onClick={() => send(t(`chats.${chat}.prompt`))}
                    className="ui-card ui-card-interactive mt-6 max-w-sm cursor-pointer p-4 text-left"
                  >
                    <span className="text-accent-ink block text-xs font-medium">
                      {t('suggestion')}
                    </span>
                    <span className="mt-1 block text-sm">{t(`chats.${chat}.prompt`)}</span>
                  </button>
                </div>
              ) : null}

              {fresh
                ? null
                : scripts[chat].map((turn, index) => (
                    <Fragment key={`${chat}-${index}`}>
                      {'ask' in turn
                        ? userBubble(t(`chats.${chat}.${turn.ask}`))
                        : reply(
                            turn.by ? second : lead,
                            turn.parts.map((item) => <Fragment key={item}>{part(item)}</Fragment>),
                          )}
                    </Fragment>
                  ))}

              {messages.map((message, index) => (
                <div key={index} className="space-y-4">
                  {userBubble(message.text)}
                  {message.replied
                    ? reply(lead, <p className={agentBubble}>{t('demoReply')}</p>)
                    : null}
                </div>
              ))}

              {pending === thread ? (
                <div role="status" className="flex items-center gap-2">
                  {room ? <AgentIcon id={agents[lead].icon} size={24} /> : null}
                  <span className="ui-pill px-3 py-2">
                    <Dots />
                    <span className="sr-only">{t('working', { name: name(lead) })}</span>
                  </span>
                </div>
              ) : null}
            </div>
          </div>

          <form onSubmit={submit} className="mx-auto w-full max-w-3xl px-3 pb-3 sm:px-4">
            <div className="ui-card rounded-3xl p-2.5">
              <input
                type="text"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                maxLength={200}
                aria-label={t('composer', { name: title(chat) })}
                placeholder={t('composer', { name: title(chat) })}
                className="placeholder:text-foreground-muted focus:bg-surface-hover/60 h-10 w-full rounded-xl bg-transparent px-2 text-sm focus-visible:outline-none"
              />
              <div className="text-foreground-muted flex items-center gap-2 text-xs">
                <span className="grid size-8 place-items-center">
                  <Icon name="clip" />
                </span>
                <span className="ml-auto flex min-w-0 items-center gap-1.5 font-semibold">
                  <BrandIcon name="anthropic" size={16} className="shrink-0" />
                  <span className="truncate">Claude Opus 5.6</span>
                </span>
                <button
                  type="button"
                  aria-label={t('effort', { level: t(efforts[effort] ?? 'effortHigh') })}
                  onClick={() => setEffort((value) => (value + 1) % efforts.length)}
                  className="hover:bg-accent-soft hover:text-foreground flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2"
                >
                  <span className="text-accent">
                    <Icon name="spark" size={14} />
                  </span>
                  {t(efforts[effort] ?? 'effortHigh')}
                </button>
                <span aria-hidden="true" className="hidden sm:block">
                  <Icon name="mic" />
                </span>
                <button
                  type="submit"
                  aria-label={t('send')}
                  disabled={!draft.trim() || pending !== null}
                  className="ui-btn-primary disabled:bg-surface-hover disabled:text-foreground-subtle grid size-[34px] shrink-0 cursor-pointer place-items-center rounded-full disabled:cursor-default disabled:bg-none disabled:shadow-none"
                >
                  <Icon name="up" size={18} />
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
