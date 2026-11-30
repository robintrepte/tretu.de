/**
 * Builds the public channel tree for the /teamspeak viewer from raw ServerQuery rows
 * (`serverinfo`, `channellist -topic -flags -voice -limits`, `clientlist -away -voice`).
 * Pure: no I/O, so it is unit-tested with recorded rows. Only what a TeamSpeak client shows anyone
 * who connects ends up here (no unique ids, database ids, IPs or countries).
 */
import type { TsQueryClientRow } from "@/lib/teamspeak/query-client";

export type TsViewerSpacer = {
  /** `repeat` = `[*spacer]` (the text fills the row), otherwise how the text is aligned. */
  align: "left" | "center" | "right" | "repeat";
  text: string;
};

export type TsViewerClient = {
  id: number;
  nickname: string;
  away: boolean;
  awayMessage: string | null;
  talking: boolean;
  /** Microphone muted or disabled. */
  inputMuted: boolean;
  /** Speakers/headphones muted or disabled. */
  outputMuted: boolean;
  channelCommander: boolean;
  prioritySpeaker: boolean;
  recording: boolean;
  talkPower: number;
};

export type TsViewerChannel = {
  id: number;
  name: string;
  /** Set for spacer channels (`[cspacer]…` and friends at the top level). */
  spacer: TsViewerSpacer | null;
  topic: string | null;
  isDefault: boolean;
  hasPassword: boolean;
  /** null = unlimited. */
  maxClients: number | null;
  isFull: boolean;
  /** Needed talk power > 0: a moderated channel. */
  moderated: boolean;
  /** Opus Music / CELT codec: a music channel. */
  music: boolean;
  /** Path of channel names from the top, for `ts3server://…?channel=` links. */
  path: string[];
  clients: TsViewerClient[];
  children: TsViewerChannel[];
};

export type TsViewerServer = {
  name: string;
  clientsOnline: number;
  maxClients: number | null;
  uptimeSec: number | null;
  platform: string | null;
  version: string | null;
};

export type TsViewerSnapshot = {
  server: TsViewerServer;
  channels: TsViewerChannel[];
  fetchedAt: string;
};

const SPACER = /^\[(\*)?([lcr])?spacer[^\]]*\](.*)$/i;

/** TeamSpeak's spacer syntax: only top-level channels named `[cspacer]Text`, `[*spacer]---`, … are spacers. */
export function parseSpacer(name: string, parentId: number): TsViewerSpacer | null {
  if (parentId !== 0) return null;
  const match = SPACER.exec(name);
  if (!match) return null;
  const [, star, align, text] = match;
  if (star) return { align: "repeat", text };
  return { align: align === "c" ? "center" : align === "r" ? "right" : "left", text };
}

function num(value: string | undefined): number | null {
  if (value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function flag(value: string | undefined): boolean {
  return value === "1";
}

function text(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export function parseServer(row: TsQueryClientRow | undefined, voiceClients: number): TsViewerServer {
  const online = num(row?.virtualserver_clientsonline);
  const queries = num(row?.virtualserver_queryclientsonline) ?? 0;
  return {
    name: text(row?.virtualserver_name) ?? "TeamSpeak",
    clientsOnline: online === null ? voiceClients : Math.max(0, online - queries),
    maxClients: num(row?.virtualserver_maxclients),
    uptimeSec: num(row?.virtualserver_uptime),
    platform: text(row?.virtualserver_platform),
    version: text(row?.virtualserver_version)?.replace(/\s*\[.*$/, "") ?? null,
  };
}

export function parseClient(row: TsQueryClientRow): (TsViewerClient & { channelId: number }) | null {
  // client_type 1 = ServerQuery connections (bots, this viewer): TeamSpeak hides them as well.
  if (row.client_type !== "0") return null;
  const id = num(row.clid);
  const channelId = num(row.cid);
  const nickname = text(row.client_nickname);
  if (id === null || channelId === null || !nickname) return null;
  return {
    id,
    channelId,
    nickname,
    away: flag(row.client_away),
    awayMessage: flag(row.client_away) ? text(row.client_away_message) : null,
    talking: flag(row.client_flag_talking),
    inputMuted: flag(row.client_input_muted) || row.client_input_hardware === "0",
    outputMuted: flag(row.client_output_muted) || row.client_output_hardware === "0",
    channelCommander: flag(row.client_is_channel_commander),
    prioritySpeaker: flag(row.client_is_priority_speaker),
    recording: flag(row.client_is_recording),
    talkPower: num(row.client_talk_power) ?? 0,
  };
}

/** TeamSpeak's order inside a channel: talk power (highest first), then nickname. */
export function compareClients(a: TsViewerClient, b: TsViewerClient): number {
  if (a.talkPower !== b.talkPower) return b.talkPower - a.talkPower;
  return a.nickname.localeCompare(b.nickname, "de", { sensitivity: "base" }) || a.id - b.id;
}

type RawChannel = { id: number; parentId: number; order: number; row: TsQueryClientRow; index: number };

/** Siblings are a linked list: `channel_order` is the id of the channel above (0 = first). */
function sortSiblings(siblings: RawChannel[]): RawChannel[] {
  const byPredecessor = new Map<number, RawChannel>();
  for (const channel of siblings) {
    if (!byPredecessor.has(channel.order)) byPredecessor.set(channel.order, channel);
  }
  const ordered: RawChannel[] = [];
  const seen = new Set<number>();
  let next = byPredecessor.get(0);
  while (next && !seen.has(next.id)) {
    ordered.push(next);
    seen.add(next.id);
    next = byPredecessor.get(next.id);
  }
  // Broken links (a channel moved while we read): keep the rest in list order.
  for (const channel of [...siblings].sort((a, b) => a.index - b.index)) {
    if (!seen.has(channel.id)) ordered.push(channel);
  }
  return ordered;
}

export function buildViewerSnapshot(input: {
  serverInfo: TsQueryClientRow | undefined;
  channels: TsQueryClientRow[];
  clients: TsQueryClientRow[];
  now?: Date;
}): TsViewerSnapshot {
  const raw: RawChannel[] = [];
  input.channels.forEach((row, index) => {
    const id = num(row.cid);
    if (id === null) return;
    raw.push({ id, parentId: num(row.pid) ?? 0, order: num(row.channel_order) ?? 0, row, index });
  });
  const known = new Set(raw.map((c) => c.id));

  const clientsByChannel = new Map<number, TsViewerClient[]>();
  let voiceClients = 0;
  for (const row of input.clients) {
    const parsed = parseClient(row);
    if (!parsed) continue;
    voiceClients++;
    const { channelId, ...client } = parsed;
    const list = clientsByChannel.get(channelId) ?? [];
    list.push(client);
    clientsByChannel.set(channelId, list);
  }

  const childrenOf = new Map<number, RawChannel[]>();
  for (const channel of raw) {
    // A parent we did not get (permissions) would hide the subtree: show it at the top instead.
    const parent = known.has(channel.parentId) ? channel.parentId : 0;
    const list = childrenOf.get(parent) ?? [];
    list.push(channel);
    childrenOf.set(parent, list);
  }

  const build = (parentId: number, parentPath: string[], depth: number): TsViewerChannel[] => {
    if (depth > 32) return [];
    return sortSiblings(childrenOf.get(parentId) ?? []).map((channel) => {
      const { row } = channel;
      const name = row.channel_name ?? "";
      const path = [...parentPath, name];
      const clients = (clientsByChannel.get(channel.id) ?? []).sort(compareClients);
      const unlimited = row.channel_flag_maxclients_unlimited !== "0";
      const maxRaw = num(row.channel_maxclients);
      const maxClients = unlimited || maxRaw === null || maxRaw < 0 ? null : maxRaw;
      const codec = num(row.channel_codec);
      return {
        id: channel.id,
        name,
        spacer: parseSpacer(name, parentId),
        topic: text(row.channel_topic),
        isDefault: flag(row.channel_flag_default),
        hasPassword: flag(row.channel_flag_password),
        maxClients,
        isFull: maxClients !== null && (num(row.total_clients) ?? clients.length) >= maxClients,
        moderated: (num(row.channel_needed_talk_power) ?? 0) > 0,
        music: codec === 3 || codec === 5,
        path,
        clients,
        children: build(channel.id, path, depth + 1),
      };
    });
  };

  return {
    server: parseServer(input.serverInfo, voiceClients),
    channels: build(0, [], 0),
    fetchedAt: (input.now ?? new Date()).toISOString(),
  };
}
