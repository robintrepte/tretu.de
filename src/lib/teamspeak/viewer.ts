/**
 * Live channel tree for /teamspeak, read over ServerQuery (TS_QUERY_*, the client the rank worker and the
 * status check use). One login serves every visitor: the result is kept for CACHE_MS, concurrent requests
 * share one read, and after a failure we wait RETRY_AFTER_FAIL_MS before trying again so a down server or
 * a flood ban is not hammered. If a read fails, the last good tree is served (marked stale) for STALE_MS.
 */
import { createTsQueryClient } from "@/lib/platform/teamspeak";
import type { TeamSpeakQueryClient } from "@/lib/teamspeak/query-client";
import { buildViewerSnapshot, type TsViewerSnapshot } from "@/lib/teamspeak/viewer-tree";

const CACHE_MS = 20_000;
const STALE_MS = 5 * 60_000;
const RETRY_AFTER_FAIL_MS = 15_000;
const QUERY_TIMEOUT_MS = 10_000;

export type TsViewerResult =
  | { ok: true; snapshot: TsViewerSnapshot; stale: boolean }
  | { ok: false; error: "not_configured" | "unavailable" };

type ViewerClient = Pick<TeamSpeakQueryClient, "connect" | "list" | "disconnect">;

let cached: { at: number; snapshot: TsViewerSnapshot } | null = null;
let failedAt = 0;
let inflight: Promise<TsViewerSnapshot> | null = null;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("TeamSpeak query timed out")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export async function readViewerSnapshot(client: ViewerClient): Promise<TsViewerSnapshot> {
  try {
    return await withTimeout(
      (async () => {
        await client.connect(0);
        // One after the other: ServerQuery answers a single command at a time on a connection.
        const [serverInfo] = await client.list("serverinfo");
        const channels = await client.list("channellist -topic -flags -voice -limits");
        const clients = await client.list("clientlist -away -voice");
        return buildViewerSnapshot({ serverInfo, channels, clients });
      })(),
      QUERY_TIMEOUT_MS
    );
  } finally {
    await client.disconnect().catch(() => undefined);
  }
}

export async function getViewerSnapshot(
  options: { createClient?: () => ViewerClient | null; now?: () => number } = {}
): Promise<TsViewerResult> {
  const now = options.now ?? Date.now;
  if (cached && now() - cached.at < CACHE_MS) return { ok: true, snapshot: cached.snapshot, stale: false };

  const fallback = (): TsViewerResult =>
    cached && now() - cached.at < STALE_MS
      ? { ok: true, snapshot: cached.snapshot, stale: true }
      : { ok: false, error: "unavailable" };

  if (now() - failedAt < RETRY_AFTER_FAIL_MS) return fallback();

  if (!inflight) {
    const client = (options.createClient ?? createTsQueryClient)();
    if (!client) return { ok: false, error: "not_configured" };
    inflight = readViewerSnapshot(client)
      .then((snapshot) => {
        cached = { at: now(), snapshot };
        failedAt = 0;
        return snapshot;
      })
      .catch((error: unknown) => {
        failedAt = now();
        console.error("[teamspeak-viewer]", error instanceof Error ? error.message : error);
        throw error;
      })
      .finally(() => {
        inflight = null;
      });
  }

  try {
    return { ok: true, snapshot: await inflight, stale: false };
  } catch {
    return fallback();
  }
}

/** Tests only. */
export function resetViewerCache(): void {
  cached = null;
  failedAt = 0;
  inflight = null;
}
