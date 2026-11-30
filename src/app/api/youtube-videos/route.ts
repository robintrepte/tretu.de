import { NextResponse } from "next/server";

import { fetchLatestVideos } from "@/lib/youtube";

export type { YouTubeVideoItem } from "@/lib/youtube";

export async function GET() {
  const videos = await fetchLatestVideos();
  if (!videos) {
    return NextResponse.json({ error: "Failed to fetch videos" }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json({ videos }, { headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=60" } });
}
