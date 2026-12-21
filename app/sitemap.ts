import { tools } from "./tools";
import type { MetadataRoute } from "next";
import { siteUrl } from "./site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: siteUrl }, ...tools.map(({ href }) => ({ url: new URL(href, siteUrl).href }))];
}
