/**
 * Shared SEO and LLM-indexing configuration.
 * Single source of truth for site identity and default metadata.
 */

import { SITE_URL } from "@/lib/env";

export { SITE_URL };

export const SITE_NAME = "Tretu" as const;
export const SITE_NAME_FULL = "Tretu Gaming Community" as const;

export const DEFAULT_DESCRIPTION =
  "Willkommen auf der Webseite von Tretu! Unser Ziel ist es, das Community-Erlebnis auf ein neues Level zu bringen. Von Gamern, für Gamer. Teamspeak, Discord, Livestreams, Minecraft-Map und mehr.";

/** Raster logo for schema.org (Organization.logo): search engines want a bitmap, at least 112 px square. */
export const ORGANIZATION_LOGO = { url: `${SITE_URL}/logo-square.png`, width: 512, height: 512 } as const;

/** Routes with their own preview image (`opengraph-image.tsx`, keys of OG_PAGES in src/lib/og-image.tsx). */
export const OG_IMAGE_ROUTES = ["/", "/teamspeak", "/discord", "/ranking", "/live", "/videos", "/map", "/trt", "/status"] as const;

/** Tretu exists since 2011 (footer "© 2011–…"). */
export const FOUNDING_YEAR = "2011";

export const LOCALE = "de_DE" as const;
export const LANG = "de" as const;
/** Open Graph locale per UI language. */
export const OG_LOCALE = { de: "de_DE", en: "en_GB" } as const;

/** Social / sameAs for Organization schema and footer */
export const SOCIAL_LINKS = [
  "https://www.facebook.com/TretuDE/",
  "https://www.youtube.com/c/Tretu",
  "https://www.twitch.tv/TretuDE",
] as const;

/** Keywords for meta and LLM context (German gaming community) */
export const DEFAULT_KEYWORDS = [
  "Tretu",
  "Gaming Community",
  "Teamspeak",
  "Discord",
  "Minecraft",
  "Livestream",
  "Twitch",
  "YouTube",
  "deutsche Community",
];
