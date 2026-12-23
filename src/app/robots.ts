import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://shivamwoodworks.vercel.app";
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/products/"],
        disallow: ["/erp/", "/api/"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
