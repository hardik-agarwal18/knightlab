import { Router } from "express";

import NewsArticle from "@/database/models/NewsArticle";
import { absoluteSiteUrl, seoPage } from "@/lib/seo";

const router = Router();

const homeDescription =
    "KnightLab is a browser-based chess workspace for reviewing games with Stockfish, practising tactical positions and exploring named chess openings.";

router.get(
    "/",
    seoPage("landing.html", () => ({
        title: "KnightLab — Chess Analysis, Tactics and Opening Explorer",
        description: homeDescription,
        path: "/",
        image: "/img/logo.svg",
        type: "website",
        structuredData: [
            {
                "@context": "https://schema.org",
                "@type": "WebSite",
                name: "KnightLab",
                url: absoluteSiteUrl("/"),
                description: homeDescription,
            },
            {
                "@context": "https://schema.org",
                "@type": "SoftwareApplication",
                name: "KnightLab",
                applicationCategory: "GameApplication",
                operatingSystem: "Web",
                url: absoluteSiteUrl("/"),
                description: homeDescription,
            },
        ],
    })),
);

router.get("/robots.txt", (_req, res) => {
    const content = [
        "User-agent: *",
        "Allow: /",
        `Sitemap: ${absoluteSiteUrl("/sitemap.xml")}`,
        "",
    ].join("\n");

    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.send(content);
});

router.get("/sitemap.xml", async (_req, res, next) => {
    try {
        // Only include landing pages with distinct public search intent.
        // Personal workspace, account, admin and invitation pages are excluded.
        const publicPaths = [
            "/",
            "/analysis",
            "/training",
            "/openings",
            "/news",
            "/help",
            "/terms",
            "/privacy",
        ];
        const entries: Array<{ loc: string }> = publicPaths.map(path => ({
            loc: absoluteSiteUrl(path),
        }));

        // The article model exposes a publish timestamp, not a trustworthy
        // modification timestamp, so omit <lastmod> rather than misstate it.
        const articles = await NewsArticle.find({}, { id: 1 }).lean();

        for (const article of articles) {
            if (!article.id) continue;
            entries.push({ loc: absoluteSiteUrl(`/news/${encodeURIComponent(article.id)}`) });
        }

        const xml = [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
            ...entries.map(entry =>
                ["  <url>", `    <loc>${escapeXml(entry.loc)}</loc>`, "  </url>"].join("\n"),
            ),
            "</urlset>",
            "",
        ].join("\n");

        res.setHeader("Content-Type", "application/xml; charset=utf-8");
        res.setHeader("Cache-Control", "public, max-age=300");
        res.send(xml);
    } catch (error) {
        next(error);
    }
});

function escapeXml(value: string): string {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
}

export default router;
