import type { Metadata } from "next";

import { PageTitle } from "@/components/page-title";
import { TeamspeakViewer, type TeamspeakViewerData } from "@/components/teamspeak/teamspeak-viewer";
import { translatedMetadata } from "@/lib/metadata";
import { getViewerSnapshot } from "@/lib/teamspeak/viewer";
import { PageJsonLd } from "@/components/page-json-ld";

/** Live channel tree (ServerQuery, cached 20 s in src/lib/teamspeak/viewer.ts). */
export const dynamic = "force-dynamic";

/** Render with the tree when it is quick to get; otherwise the page comes at once and the browser loads it. */
const INITIAL_WAIT_MS = 2500;

export async function generateMetadata(): Promise<Metadata> {
  return translatedMetadata("teamspeak", "/teamspeak", { keywords: ["Teamspeak", "Tretu", "Voice Chat", "Gaming", "Server"] });
}

async function initialData(): Promise<TeamspeakViewerData | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), INITIAL_WAIT_MS);
  });
  const result = await Promise.race([getViewerSnapshot(), timeout]).finally(() => clearTimeout(timer));
  return result?.ok ? { ...result.snapshot, stale: result.stale } : null;
}

export default async function TeamspeakPage() {
  const initial = await initialData();
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 lg:px-8">
      <PageJsonLd metaKey="teamspeak" path="/teamspeak" />
      <PageTitle title="Teamspeak" icon="teamspeak" />
      <TeamspeakViewer initial={initial} />
    </div>
  );
}
