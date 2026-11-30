import { FOUNDING_YEAR, ORGANIZATION_LOGO, SITE_NAME, SITE_NAME_FULL, SITE_URL, SOCIAL_LINKS } from "@/lib/seo";

type Thing = Record<string, unknown>;

/** `<script type="application/ld+json">`, with `<` escaped so text from feeds cannot close the tag. */
export function JsonLd({ data }: { data: Thing }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export const WEBSITE_ID = `${SITE_URL}/#website`;
export const ORGANIZATION_ID = `${SITE_URL}/#organization`;

/** WebSite + Organization, once in the root layout; pages point at them by @id. */
export function siteGraph({ description, locale }: { description: string; locale: string }): Thing {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": WEBSITE_ID,
        url: `${SITE_URL}/`,
        name: SITE_NAME,
        alternateName: SITE_NAME_FULL,
        description,
        inLanguage: locale,
        publisher: { "@id": ORGANIZATION_ID },
      },
      {
        "@type": "Organization",
        "@id": ORGANIZATION_ID,
        name: SITE_NAME_FULL,
        alternateName: SITE_NAME,
        url: `${SITE_URL}/`,
        logo: { "@type": "ImageObject", "@id": `${SITE_URL}/#logo`, ...ORGANIZATION_LOGO, caption: SITE_NAME },
        image: { "@id": `${SITE_URL}/#logo` },
        foundingDate: FOUNDING_YEAR,
        sameAs: [...SOCIAL_LINKS],
      },
    ],
  };
}

type Props = {
  name: string;
  description: string;
  path: string;
  lang?: string;
  /** schema.org type of the page, e.g. CollectionPage for a list of videos. */
  type?: string;
  /** Extra properties of the page node, e.g. `mainEntity`. */
  extra?: Thing;
};

/**
 * WebPage (part of the WebSite, about the Organization) and its BreadcrumbList "Tretu › <page>".
 * Use once per public page; the home page passes path "/" and gets no breadcrumb.
 */
export function JsonLdWebPage({ name, description, path, lang = "de", type = "WebPage", extra = {} }: Props) {
  const clean = path.startsWith("/") ? path : `/${path}`;
  const url = clean === "/" ? `${SITE_URL}/` : `${SITE_URL}${clean}`;
  const breadcrumb =
    clean === "/"
      ? null
      : {
          "@type": "BreadcrumbList",
          "@id": `${url}#breadcrumb`,
          itemListElement: [
            { "@type": "ListItem", position: 1, name: SITE_NAME, item: `${SITE_URL}/` },
            { "@type": "ListItem", position: 2, name, item: url },
          ],
        };
  const page = {
    "@type": type,
    "@id": `${url}#webpage`,
    url,
    name,
    description,
    inLanguage: lang,
    isPartOf: { "@id": WEBSITE_ID },
    about: { "@id": ORGANIZATION_ID },
    ...(breadcrumb ? { breadcrumb: { "@id": breadcrumb["@id"] } } : {}),
    ...extra,
  };
  return <JsonLd data={{ "@context": "https://schema.org", "@graph": breadcrumb ? [page, breadcrumb] : [page] }} />;
}
