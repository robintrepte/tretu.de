import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { PageJsonLd } from "@/components/page-json-ld";
import { PageTitle } from "@/components/page-title";
import { YouTubeVideoGrid } from "@/components/youtube-video-grid";
import { translatedMetadata } from "@/lib/metadata";
import { fetchLatestVideos, type YouTubeVideoItem } from "@/lib/youtube";

/** The feed is cached 5 minutes by fetch; render the page with it so the videos are in the HTML. */
export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  return translatedMetadata("videos", "/videos", { keywords: ["YouTube", "Videos", "Tretu", "Gaming", "Stream Highlights"] });
}

/** VideoObject per video (name, thumbnail, upload date, watch and embed URL): eligible for video results. */
function videoList(videos: YouTubeVideoItem[]) {
  return {
    "@type": "ItemList",
    numberOfItems: videos.length,
    itemListElement: videos.map((video, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: {
        "@type": "VideoObject",
        name: video.title,
        description: video.description || video.title,
        thumbnailUrl: [video.thumbnail],
        ...(video.publishedAt ? { uploadDate: video.publishedAt } : {}),
        url: `https://www.youtube.com/watch?v=${video.id}`,
        embedUrl: `https://www.youtube-nocookie.com/embed/${video.id}`,
      },
    })),
  };
}

export default async function VideosPage() {
  const [t, videos] = await Promise.all([getTranslations("videos"), fetchLatestVideos()]);
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 lg:px-8">
      <PageJsonLd metaKey="videos" path="/videos" type="CollectionPage" extra={videos?.length ? { mainEntity: videoList(videos) } : undefined} />
      <PageTitle title={t("title")} icon="youtube" />
      <div>
        <YouTubeVideoGrid initialVideos={videos} />
      </div>
    </div>
  );
}
