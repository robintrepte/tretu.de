/**
 * Public environment variables (NEXT_PUBLIC_*).
 * Safe to import from client components; values are inlined at build time.
 */

function stripTrailingSlash(url: string): string {
  return url.replace(/\/$/, "");
}

export const SITE_URL = stripTrailingSlash(
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://tretu.de"
);

export const DISCORD_SERVER_ID =
  process.env.NEXT_PUBLIC_DISCORD_SERVER_ID ?? "262342293250506752";

export const TWITCH_CHANNEL =
  process.env.NEXT_PUBLIC_TWITCH_CHANNEL ?? "tretude";

/** Public TeamSpeak address for "Connect" links (tretu.de has a _ts3._udp SRV record pointing at the server). */
export const TEAMSPEAK_ADDRESS =
  process.env.NEXT_PUBLIC_TEAMSPEAK_ADDRESS?.trim() || "tretu.de";
