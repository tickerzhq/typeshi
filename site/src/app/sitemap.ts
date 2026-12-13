import type { MetadataRoute } from "next";
import { publicPages } from "@/lib/publicPages";
import { siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return publicPages.map(({ path, priority }) => ({ url: base + path, changeFrequency: "weekly", priority }));
}
