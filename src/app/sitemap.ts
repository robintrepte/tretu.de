import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

/** No lastModified: a date that is always "now" teaches search engines to ignore it. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE_URL, changeFrequency: "monthly", priority: 1 },
    { url: `${SITE_URL}/teamspeak`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/discord`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/ranking`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/live`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/videos`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/map`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/trt`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/impressum`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/datenschutz`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/agb`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/status`, changeFrequency: "always", priority: 0.3 },
  ];
}
