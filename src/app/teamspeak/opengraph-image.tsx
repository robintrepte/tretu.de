import { OG_CONTENT_TYPE, OG_SIZE, ogAlt, ogImage } from "@/lib/og-image";

export const alt = ogAlt("teamspeak");
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return ogImage("teamspeak");
}
