"use client";

import { Check, ChevronRight, Copy, Download, House, Lock, LogIn, Megaphone, Music, Users, Volume2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { TsChannelIcon, TsClientIcon, TsServerIcon, type ChannelState } from "@/components/teamspeak/ts-icons";
import { TEAMSPEAK_ADDRESS } from "@/lib/env";
import type { TsViewerChannel, TsViewerClient, TsViewerSnapshot } from "@/lib/teamspeak/viewer-tree";
import { cn } from "@/lib/utils";

export type TeamspeakViewerData = TsViewerSnapshot & { stale: boolean };

const REFRESH_MS = 30_000;
const INDENT_PX = 18;
const DOWNLOAD_URL = "https://www.teamspeak.com/downloads/";

function connectUrl(path?: string[]): string {
  const base = `ts3server://${TEAMSPEAK_ADDRESS}`;
  return path?.length ? `${base}?channel=${encodeURIComponent(path.join("/"))}` : base;
}

type TreeState = {
  collapsed: Set<number>;
  toggle: (id: number) => void;
  selected: string | null;
  select: (key: string) => void;
};

const TreeContext = createContext<TreeState | null>(null);

function useTree(): TreeState {
  const tree = useContext(TreeContext);
  if (!tree) throw new Error("TreeContext missing");
  return tree;
}

function channelState(channel: TsViewerChannel): ChannelState {
  if (channel.isFull) return "full";
  if (channel.hasPassword) return "password";
  return "open";
}

function rowClass(selected: boolean) {
  return cn(
    "group relative flex h-7 cursor-default select-none items-center gap-1.5 rounded-md pr-2 outline-none transition-colors",
    "hover:bg-[var(--tretu-accent)]/[0.08] focus-visible:ring-2 focus-visible:ring-[var(--tretu-accent)]/50",
    selected && "bg-[var(--tretu-accent)]/[0.14] hover:bg-[var(--tretu-accent)]/[0.14]"
  );
}

function FlagIcon({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span title={label} aria-label={label} role="img" className="inline-flex size-4 items-center justify-center [&_svg]:size-3.5">
      {children}
    </span>
  );
}

function ClientRow({ client, depth }: { client: TsViewerClient; depth: number }) {
  const t = useTranslations("teamspeak.flags");
  const { selected, select } = useTree();
  const key = `u${client.id}`;
  const status = client.away
    ? t("away")
    : client.outputMuted
      ? t("outputMuted")
      : client.inputMuted
        ? t("inputMuted")
        : client.talking
          ? t("talking")
          : null;

  return (
    <div
      role="treeitem"
      aria-selected={selected === key}
      tabIndex={-1}
      onClick={() => select(key)}
      className={rowClass(selected === key)}
      style={{ paddingLeft: depth * INDENT_PX + 22 }}
      title={status ? `${client.nickname} – ${status}` : client.nickname}
    >
      <TsClientIcon client={client} />
      <span
        className={cn(
          "min-w-0 truncate",
          client.talking && "font-semibold text-[var(--tretu-accent)]",
          client.away && "text-muted-foreground"
        )}
      >
        {client.nickname}
      </span>
      {client.awayMessage ? <span className="min-w-0 truncate text-muted-foreground">[{client.awayMessage}]</span> : null}
      {status ? <span className="sr-only">({status})</span> : null}
      <span className="ml-auto flex shrink-0 items-center gap-1 pl-2 text-muted-foreground">
        {client.recording ? (
          <span title={t("recording")} className="rounded bg-red-500/15 px-1 text-[10px] font-bold leading-4 text-red-600 dark:text-red-400">
            REC
          </span>
        ) : null}
        {client.prioritySpeaker ? (
          <FlagIcon label={t("priority")}>
            <Volume2 className="text-[var(--tretu-accent)]" />
          </FlagIcon>
        ) : null}
        {client.channelCommander ? (
          <FlagIcon label={t("commander")}>
            <Megaphone className="text-[var(--tretu-accent)]" />
          </FlagIcon>
        ) : null}
      </span>
    </div>
  );
}

function Spacer({ channel }: { channel: TsViewerChannel }) {
  const spacer = channel.spacer!;
  const text = spacer.text;
  if (spacer.align === "repeat") {
    const repeated = text ? text.repeat(Math.min(300, Math.ceil(240 / text.length))) : "";
    return (
      <div aria-hidden className="flex h-7 items-center overflow-hidden whitespace-pre px-2 text-muted-foreground/70">
        {repeated}
      </div>
    );
  }
  return (
    <div
      role="presentation"
      className={cn(
        "flex h-7 items-center whitespace-pre px-2 text-[12px] font-semibold uppercase tracking-wider text-muted-foreground",
        spacer.align === "center" && "justify-center",
        spacer.align === "right" && "justify-end"
      )}
      title={channel.topic ?? undefined}
    >
      <span className="truncate">{text}</span>
    </div>
  );
}

function ChannelNode({ channel, depth }: { channel: TsViewerChannel; depth: number }) {
  const t = useTranslations("teamspeak");
  const tf = useTranslations("teamspeak.flags");
  const { collapsed, toggle, selected, select } = useTree();
  const key = `c${channel.id}`;
  const hasContent = channel.children.length > 0 || channel.clients.length > 0;
  const open = !collapsed.has(channel.id);
  const isSelected = selected === key;

  const body =
    hasContent && open ? (
      <div role="group">
        {channel.clients.map((client) => (
          <ClientRow key={client.id} client={client} depth={channel.spacer ? depth : depth + 1} />
        ))}
        {channel.children.map((child) => (
          <ChannelNode key={child.id} channel={child} depth={depth + 1} />
        ))}
      </div>
    ) : null;

  if (channel.spacer) {
    return (
      <div role="none">
        <Spacer channel={channel} />
        {body}
      </div>
    );
  }

  const count = channel.clients.length;
  const tooltip = [channel.name, channel.topic].filter(Boolean).join(" – ");

  return (
    <div role="none">
      <div
        role="treeitem"
        aria-expanded={hasContent ? open : undefined}
        aria-selected={isSelected}
        tabIndex={-1}
        onClick={() => select(key)}
        onDoubleClick={() => hasContent && toggle(channel.id)}
        className={rowClass(isSelected)}
        style={{ paddingLeft: depth * INDENT_PX + 4 }}
        title={tooltip}
      >
        {hasContent ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggle(channel.id);
            }}
            aria-label={open ? t("collapse") : t("expand")}
            className="-ml-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded text-muted-foreground hover:text-foreground"
          >
            <ChevronRight className={cn("size-3.5 transition-transform", open && "rotate-90")} />
          </button>
        ) : (
          <span className="size-4 shrink-0" />
        )}
        <TsChannelIcon state={channelState(channel)} />
        <span className={cn("min-w-0 truncate", count > 0 && "font-medium")}>{channel.name}</span>
        {!open && count > 0 ? (
          <span className="shrink-0 rounded-full bg-muted px-1.5 text-[11px] leading-4 text-muted-foreground">{count}</span>
        ) : null}
        <span className="ml-auto flex shrink-0 items-center gap-1 pl-2 text-muted-foreground">
          {channel.isDefault ? (
            <FlagIcon label={tf("default")}>
              <House />
            </FlagIcon>
          ) : null}
          {channel.moderated ? (
            <FlagIcon label={tf("moderated")}>
              <Megaphone />
            </FlagIcon>
          ) : null}
          {channel.music ? (
            <FlagIcon label={tf("music")}>
              <Music />
            </FlagIcon>
          ) : null}
          {channel.hasPassword ? (
            <FlagIcon label={tf("password")}>
              <Lock />
            </FlagIcon>
          ) : null}
          <a
            href={connectUrl(channel.path)}
            onClick={(e) => e.stopPropagation()}
            aria-label={t("joinChannel", { channel: channel.name })}
            className={cn(
              "ml-1 inline-flex h-5 items-center gap-1 rounded-md bg-[var(--tretu-accent)] px-1.5 text-[11px] font-semibold text-white transition-opacity hover:bg-[var(--tretu-accent-hover)]",
              isSelected ? "opacity-100" : "pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 focus-visible:pointer-events-auto focus-visible:opacity-100"
            )}
          >
            <LogIn className="size-3" />
            {t("join")}
          </a>
        </span>
      </div>
      {body}
    </div>
  );
}

function CopyAddress() {
  const t = useTranslations("teamspeak");
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(TEAMSPEAK_ADDRESS);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard blocked: the address is visible next to the button
    }
  };

  return (
    <div className="flex items-center gap-2 rounded-lg border border-border/80 bg-muted/40 py-1 pl-3 pr-1">
      <span className="sr-only">{t("address")}:</span>
      <code className="min-w-0 flex-1 truncate font-mono text-sm">{TEAMSPEAK_ADDRESS}</code>
      <button
        type="button"
        onClick={copy}
        className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
      >
        {copied ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5" />}
        {copied ? t("copied") : t("copy")}
      </button>
    </div>
  );
}

function formatUptime(seconds: number, t: ReturnType<typeof useTranslations>): string {
  const days = Math.floor(seconds / 86_400);
  if (days >= 1) return t("days", { count: days });
  return t("hours", { count: Math.max(1, Math.floor(seconds / 3600)) });
}

function ConnectCard({ data, failed }: { data: TeamspeakViewerData | null; failed: boolean }) {
  const t = useTranslations("teamspeak");
  const ti = useTranslations("teamspeak.info");
  const server = data?.server;
  const live = Boolean(data) && !data?.stale && !failed;

  return (
    <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{ti("users")}</p>
          <p className="mt-1 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-4xl font-bold">{server ? server.clientsOnline : "–"}</span>
            {server?.maxClients ? <span className="text-lg text-muted-foreground">/ {server.maxClients}</span> : null}
          </p>
        </div>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
            live ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-muted text-muted-foreground"
          )}
        >
          <span className={cn("relative flex size-2")}>
            {live ? <span className="absolute inline-flex size-full rounded-full bg-emerald-500 opacity-60 motion-safe:animate-ping" /> : null}
            <span className={cn("relative inline-flex size-2 rounded-full", live ? "bg-emerald-500" : "bg-muted-foreground/60")} />
          </span>
          {t("live")}
        </span>
      </div>

      <a
        href={connectUrl()}
        className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[var(--tretu-accent)] text-sm font-semibold text-white shadow-sm shadow-[var(--tretu-accent)]/25 transition-colors hover:bg-[var(--tretu-accent-hover)]"
      >
        <LogIn className="size-4" />
        {t("connect")}
      </a>
      <div className="mt-3">
        <CopyAddress />
      </div>

      {server && (server.uptimeSec || server.version) ? (
        <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-border/70 pt-4 text-sm">
          {server.uptimeSec ? (
            <div>
              <dt className="text-xs text-muted-foreground">{ti("uptime")}</dt>
              <dd className="font-medium">{formatUptime(server.uptimeSec, ti)}</dd>
            </div>
          ) : null}
          {server.version ? (
            <div>
              <dt className="text-xs text-muted-foreground">{ti("version")}</dt>
              <dd className="truncate font-medium" title={server.platform ?? undefined}>
                {server.version}
              </dd>
            </div>
          ) : null}
        </dl>
      ) : null}
    </div>
  );
}

function HowToCard() {
  const ti = useTranslations("teamspeak.info");
  const steps = [
    ti.rich("step1", {
      link: (chunks) => (
        <a href={DOWNLOAD_URL} target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-2 hover:text-[var(--tretu-accent)]">
          {chunks}
        </a>
      ),
    }),
    ti.rich("step2", { address: () => <code className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]">{TEAMSPEAK_ADDRESS}</code> }),
    ti("step3"),
  ];

  return (
    <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
      <h2 className="text-base font-semibold">{ti("howTitle")}</h2>
      <ol className="mt-4 space-y-3">
        {steps.map((step, i) => (
          <li key={i} className="flex gap-3 text-sm leading-relaxed text-muted-foreground">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--tretu-accent)]/15 text-xs font-bold text-[var(--tretu-accent)]">
              {i + 1}
            </span>
            <span className="pt-0.5">{step}</span>
          </li>
        ))}
      </ol>
      <a
        href={DOWNLOAD_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-[var(--tretu-accent)]"
      >
        <Download className="size-4" />
        {ti("download")}
      </a>
    </div>
  );
}

function TreeSkeleton() {
  return (
    <div className="space-y-1.5 p-3" aria-hidden>
      {[60, 42, 50, 35, 55, 30, 46].map((w, i) => (
        <div key={i} className="flex h-6 items-center gap-2" style={{ paddingLeft: (i % 3) * INDENT_PX }}>
          <div className="size-4 rounded-full bg-muted motion-safe:animate-pulse" />
          <div className="h-3 rounded bg-muted motion-safe:animate-pulse" style={{ width: `${w}%` }} />
        </div>
      ))}
    </div>
  );
}

export function TeamspeakViewer({ initial }: { initial: TeamspeakViewerData | null }) {
  const t = useTranslations("teamspeak");
  const locale = useLocale();
  const [data, setData] = useState<TeamspeakViewerData | null>(initial);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(!initial);
  const [collapsed, setCollapsed] = useState<Set<number>>(() => new Set());
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch("/api/teamspeak/viewer", { cache: "no-store" });
        const json = (await res.json()) as { data?: TeamspeakViewerData };
        if (!res.ok || !json.data) throw new Error(String(res.status));
        if (!cancelled) {
          setData(json.data);
          setFailed(false);
        }
      } catch {
        if (!cancelled) setFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    const refresh = () => {
      if (document.visibilityState === "visible") void load();
    };
    if (!initial) void load();
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      cancelled = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [initial]);

  const toggle = useCallback((id: number) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const tree = useMemo<TreeState>(
    () => ({ collapsed, toggle, selected, select: setSelected }),
    [collapsed, toggle, selected]
  );

  const time = data
    ? new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date(data.fetchedAt))
    : null;
  const stale = Boolean(data && (data.stale || failed));

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr]">
      <div className="lg:col-start-2 lg:row-start-1">
        <ConnectCard data={data} failed={failed} />
      </div>

      <section
        aria-label={t("treeLabel")}
        className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:self-start"
      >
        <div className="flex items-center gap-2 border-b border-border/70 bg-muted/40 px-3 py-2.5">
          <TsServerIcon className="size-5" />
          <span className="min-w-0 truncate font-semibold">{data?.server.name ?? "TeamSpeak"}</span>
          {data ? (
            <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
              <Users className="size-3.5" />
              <span className="tabular-nums">
                {data.server.maxClients
                  ? t("onlineOf", { online: data.server.clientsOnline, max: data.server.maxClients })
                  : t("online", { count: data.server.clientsOnline })}
              </span>
            </span>
          ) : null}
        </div>

        {data ? (
          <TreeContext.Provider value={tree}>
            <div role="tree" aria-label={t("treeLabel")} className="p-1.5 text-[13px]">
              {data.channels.map((channel) => (
                <ChannelNode key={channel.id} channel={channel} depth={0} />
              ))}
            </div>
          </TreeContext.Provider>
        ) : loading ? (
          <>
            <span className="sr-only">{t("loading")}</span>
            <TreeSkeleton />
          </>
        ) : (
          <p className="px-5 py-12 text-center text-sm text-muted-foreground">{t("unavailable")}</p>
        )}

        {data ? (
          <div className="flex items-center justify-between gap-3 border-t border-border/70 px-3 py-2 text-xs text-muted-foreground">
            <span suppressHydrationWarning className={cn(stale && "text-amber-700 dark:text-amber-400")}>
              {stale ? t("stale", { time: time! }) : t("updated", { time: time! })}
            </span>
            {data.server.clientsOnline === 0 ? <span className="hidden sm:inline">{t("empty")}</span> : null}
          </div>
        ) : null}
      </section>

      <div className="lg:col-start-2 lg:row-start-2">
        <HowToCard />
      </div>
    </div>
  );
}
