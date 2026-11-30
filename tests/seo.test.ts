/** SEO metadata: preview images per route, and the structured data helpers. */
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { pageMetadata } from "../src/lib/metadata";
import { OG_IMAGE_ROUTES } from "../src/lib/seo";

const APP = path.join(__dirname, "..", "src", "app");

/** Routes (outside route groups and dynamic segments) that have an opengraph-image.tsx. */
function routesWithOgImage(dir = APP, route = ""): string[] {
  const found = existsSync(path.join(dir, "opengraph-image.tsx")) ? [route || "/"] : [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith("(") || entry.name.startsWith("[") || entry.name === "api") continue;
    found.push(...routesWithOgImage(path.join(dir, entry.name), `${route}/${entry.name}`));
  }
  return found;
}

test("OG_IMAGE_ROUTES lists exactly the routes with their own opengraph-image.tsx", () => {
  assert.deepEqual([...OG_IMAGE_ROUTES].sort(), routesWithOgImage().sort());
});

const ogImageUrl = (p: string) => {
  const images = pageMetadata({ title: "T", description: "D", path: p }).openGraph?.images;
  return (Array.isArray(images) ? images[0] : images) as { url: string };
};

test("pages name their own preview image, others fall back to the home page's", () => {
  assert.equal(ogImageUrl("/teamspeak").url, "https://tretu.de/teamspeak/opengraph-image");
  assert.equal(ogImageUrl("/").url, "https://tretu.de/opengraph-image");
  assert.equal(ogImageUrl("/impressum").url, "https://tretu.de/opengraph-image");
  assert.equal(ogImageUrl("/u/someone").url, "https://tretu.de/opengraph-image");
  const meta = pageMetadata({ title: "T", description: "D", path: "/discord" });
  assert.equal((meta.twitter as { card?: string }).card, "summary_large_image");
});
