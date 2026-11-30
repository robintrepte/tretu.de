import { getLocale, getTranslations } from "next-intl/server";

import { JsonLdWebPage } from "@/components/json-ld-webpage";
import { resolveLocale } from "@/i18n/config";

/** WebPage + breadcrumb for a page whose title and description are `meta.<metaKey>` (as in translatedMetadata). */
export async function PageJsonLd({ metaKey, path, type, extra }: { metaKey: string; path: string; type?: string; extra?: Record<string, unknown> }) {
  const [t, locale] = await Promise.all([getTranslations("meta"), getLocale()]);
  return (
    <JsonLdWebPage
      name={t(`${metaKey}.title`)}
      description={t(`${metaKey}.description`)}
      path={path}
      lang={resolveLocale(locale)}
      type={type}
      extra={extra}
    />
  );
}
