import type { MetadataRoute } from "next";
import { siteMenuRoutes } from "@snicol/ui/site-routes";
import { catalog } from "../../../design/src/content/catalog";
import { workProjects } from "../../../portfolio/src/content/projects";

const siteOrigin = "https://snicol.com";

function pageUrl(path: string): string {
  const url = new URL(path, siteOrigin);
  if (url.origin !== siteOrigin || url.search !== "" || url.hash !== "") {
    throw new Error(`Sitemap path must stay on ${siteOrigin}: ${path}`);
  }
  return url.href;
}

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    ...siteMenuRoutes.map((route) => route.path),
    ...workProjects.map((project) => `/portfolio/${project.slug}`),
    "/design/motion",
    "/design/registry-proof",
    ...catalog.map((entry) => `/design/catalog/${entry.slug}`),
  ];
  return paths.map((path) => ({ url: pageUrl(path) }));
}
