import type { MetadataRoute } from "next";
import content from "@/generated/content.json" with { type: "json" };
import { publicPages } from "@/lib/discovery";
import { SITE } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...publicPages.map(({ href }) => ({ url: SITE + href })),
    ...content.tour.map(lesson => ({ url: SITE + "/tour/" + lesson.slug })),
  ];
}
