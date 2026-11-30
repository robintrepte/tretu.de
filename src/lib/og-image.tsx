/**
 * Social preview images (Open Graph, 1200×630 PNG) in the Tretu look: dark background, orange accent, the
 * wordmark and the page's title. Each public route has an `opengraph-image.tsx` that calls `ogImage(key)`;
 * routes without one (legal pages, profiles) use the home page's image of the root segment.
 * WhatsApp, Discord, X, Facebook and LinkedIn do not show SVG previews, hence a raster image per page.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";

import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 } as const;
export const OG_CONTENT_TYPE = "image/png";

const ORANGE = "#ED6F1A";

/** German texts: link previews are cached per URL, so they cannot follow the visitor's language. */
export const OG_PAGES = {
  home: { label: "Gaming Community", title: "Tretu", subtitle: "Von Gamern, für Gamer – seit 2011." },
  teamspeak: { label: "Teamspeak", title: "Teamspeak", subtitle: "Voice-Chat mit der Community – wer gerade online ist, siehst du live." },
  discord: { label: "Discord", title: "Discord", subtitle: "Chatte mit der Community, Events und News." },
  ranking: { label: "Teamspeak Ranking", title: "Ranking & Stats", subtitle: "Wer ist am aktivsten auf dem Tretu-Teamspeak?" },
  live: { label: "Twitch", title: "Livestream", subtitle: "Tretu live auf Twitch – Gaming, Events und Community." },
  videos: { label: "YouTube", title: "Videos", subtitle: "Gaming-Videos und Highlights vom Tretu-Kanal." },
  map: { label: "Minecraft", title: "Minecraft Map", subtitle: "Die Live-Karte unseres Minecraft-Servers." },
  trt: { label: "TRT", title: "TRT Avatar Generator", subtitle: "Dein Profilbild im Tretu-Look." },
  status: { label: "Status", title: "Status", subtitle: "Verfügbarkeit aller Tretu-Dienste, live." },
} as const;

export type OgPageKey = keyof typeof OG_PAGES;

export function ogAlt(key: OgPageKey): string {
  const page = OG_PAGES[key];
  return key === "home" ? "Tretu Gaming Community" : `${page.title} – Tretu`;
}

let assets: Promise<{ bold: Buffer; medium: Buffer; logo: string; mark: string }> | null = null;

function loadAssets() {
  assets ??= (async () => {
    const dir = process.cwd();
    const [bold, medium, logo] = await Promise.all([
      readFile(path.join(dir, "src/assets/fonts/Jost-Bold.ttf")),
      readFile(path.join(dir, "src/assets/fonts/Jost-Medium.ttf")),
      readFile(path.join(dir, "public/logo.svg"), "utf8"),
    ]);
    const tPath = /<path[^>]*d="(M218\.8,599\.7[^"]*)"/.exec(logo)?.[1] ?? "";
    const mark = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 522.5 601.5"><path fill="${ORANGE}" d="${tPath}"/></svg>`;
    const toUri = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
    return { bold, medium, logo: toUri(logo), mark: toUri(mark) };
  })();
  return assets;
}

export async function ogImage(key: OgPageKey): Promise<ImageResponse> {
  const page = OG_PAGES[key];
  const { bold, medium, logo, mark } = await loadAssets();
  const isHome = key === "home";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          backgroundColor: "#0b0b0b",
          backgroundImage: `radial-gradient(circle at 88% 18%, rgba(237,111,26,0.28), rgba(237,111,26,0) 55%)`,
          fontFamily: "Jost",
          color: "#fafafa",
        }}
      >
        {/* Large faded "T" on the right, cut off by the edge. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={mark} alt="" width={470} height={541} style={{ position: "absolute", right: -60, bottom: -90, opacity: 0.14 }} />

        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 72px", width: "100%" }}>
          {isHome ? (
            <div style={{ display: "flex", height: 65 }} />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt="" width={196} height={65} />
          )}

          <div style={{ display: "flex", flexDirection: "column", maxWidth: 900 }}>
            <div
              style={{
                display: "flex",
                alignSelf: "flex-start",
                padding: "8px 20px",
                borderRadius: 999,
                backgroundColor: "rgba(237,111,26,0.16)",
                color: ORANGE,
                fontSize: 26,
                fontWeight: 500,
                letterSpacing: 2,
                textTransform: "uppercase",
                marginBottom: 28,
              }}
            >
              {page.label}
            </div>
            {isHome ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="" width={540} height={179} style={{ marginBottom: 8 }} />
            ) : (
              <div style={{ fontSize: page.title.length > 16 ? 92 : 112, fontWeight: 700, lineHeight: 1, letterSpacing: -2 }}>{page.title}</div>
            )}
            <div style={{ marginTop: 28, fontSize: 38, fontWeight: 500, lineHeight: 1.3, color: "#b5b5b5" }}>{page.subtitle}</div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 30, fontWeight: 500, color: "#d4d4d4" }}>
            <div style={{ width: 48, height: 6, borderRadius: 3, backgroundColor: ORANGE }} />
            tretu.de
          </div>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: "Jost", data: bold, weight: 700, style: "normal" },
        { name: "Jost", data: medium, weight: 500, style: "normal" },
      ],
    }
  );
}
