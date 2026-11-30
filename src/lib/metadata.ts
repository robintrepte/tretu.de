import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { resolveLocale, type Locale } from "@/i18n/config";
import { SITE_URL, SITE_NAME, OG_IMAGE_ROUTES, OG_LOCALE } from "@/lib/seo";

type PageMetadataOptions = {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  noIndex?: boolean;
  locale?: Locale;
  openGraph?: Partial<Metadata["openGraph"]>;
};

/**
 * Generates full metadata for a page: title, description, canonical, OG, Twitter, robots.
 * Preview image: the route's own `opengraph-image.tsx` (OG_IMAGE_ROUTES), otherwise the home page's. It is named
 * explicitly because Next lets a page's `openGraph` object replace inherited file images (and a page that sets its own
 * `images` replaces even its segment's file), so relying on the file convention left the legal pages without one.
 */
export function pageMetadata({
  title,
  description,
  path,
  keywords,
  noIndex = false,
  locale = "de",
  openGraph = {},
}: PageMetadataOptions): Metadata {
  const canonical = path.startsWith("/") ? path : `/${path}`;
  const url = `${SITE_URL}${canonical}`;
  const ownImage = (OG_IMAGE_ROUTES as readonly string[]).includes(canonical);
  const image = {
    url: `${SITE_URL}${ownImage && canonical !== "/" ? canonical : ""}/opengraph-image`,
    width: 1200,
    height: 630,
    type: "image/png",
    alt: ownImage ? `${title} – ${SITE_NAME}` : SITE_NAME,
  };

  return {
    title,
    description,
    ...(keywords?.length ? { keywords } : {}),
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      locale: OG_LOCALE[locale],
      alternateLocale: Object.values(OG_LOCALE).filter((l) => l !== OG_LOCALE[locale]),
      siteName: SITE_NAME,
      type: "website",
      images: [image],
      ...openGraph,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
    ...(noIndex
      ? { robots: { index: false, follow: true } }
      : { robots: { index: true, follow: true } }),
  };
}

/** `pageMetadata` with title and description from the `meta.<key>` messages of the current language. */
export async function translatedMetadata(
  key: string,
  path: string,
  options: { keywords?: string[]; noIndex?: boolean } = {}
): Promise<Metadata> {
  const t = await getTranslations("meta");
  const locale = resolveLocale(await getLocale());
  return pageMetadata({
    title: t(`${key}.title`),
    description: t(`${key}.description`),
    path,
    locale,
    ...options,
  });
}
