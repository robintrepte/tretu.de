import { fail, ok } from "@/lib/api/respond";
import { getViewerSnapshot } from "@/lib/teamspeak/viewer";

/** Live channel tree for the /teamspeak page (cached 20 s server-side in src/lib/teamspeak/viewer.ts). */
export const dynamic = "force-dynamic";

export async function GET() {
  const result = await getViewerSnapshot();
  if (!result.ok) return fail(result.error, result.error === "not_configured" ? 503 : 502);
  return ok({ ...result.snapshot, stale: result.stale }, { headers: { "Cache-Control": "no-store" } });
}
