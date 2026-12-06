import type { MetadataRoute } from "next";
import information from "@/content/information.json";

const origin = "https://regitech.co.uk";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/our-plates", "/how-it-works", "/faqs", "/contact", "/reviews"];
  return [...pages, ...Object.keys(information).map((slug) => `/information/${slug}`)]
    .map((path) => ({ url: `${origin}${path}` }));
}
