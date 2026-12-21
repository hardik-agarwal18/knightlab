import { Router } from "express";

import NewsArticle from "@/database/models/NewsArticle";
import { absoluteImageUrl, absoluteSiteUrl, seoPage, type SeoMetadata } from "@/lib/seo";
import { accountAuthenticator } from "@/lib/security/account";

const router = Router();

const featureMetadata: Record<string, SeoMetadata> = {
    "/dashboard": {
        title: "Chess Workspace Dashboard | KnightLab",
        description:
            "Open KnightLab's chess analysis, tactical training, opening study and practice tools from one workspace.",
        path: "/dashboard",
        indexable: false,
    },
    "/training": {
        title: "Chess Tactics Practice | KnightLab",
        description:
            "Practise chess tactics with KnightLab's starter set of interactive positions, legal-move feedback, hints and explanations.",
        path: "/training",
        fallbackContent:
            '<main><h1>Chess tactics practice</h1><p>Work through KnightLab\'s starter set of interactive chess positions. Each exercise checks legal moves and provides hints and explanations. This is a focused starter module, not an unlimited puzzle database.</p><p><a href="/analysis">Analyse a chess game</a> · <a href="/openings">Explore chess openings</a></p></main>',
    },
    "/openings": {
        title: "Chess Opening Explorer — Search Named Positions | KnightLab",
        description:
            "Search KnightLab's bundled index of named chess opening positions, preview a board, copy its FEN and continue analysis.",
        path: "/openings",
        fallbackContent:
            '<main><h1>Chess opening explorer</h1><p>Search the bundled index of named opening positions, preview a position, copy its FEN or send it to the KnightLab analysis studio. The index is not a live database of opening statistics or win rates.</p><p><a href="/analysis">Continue to chess analysis</a></p></main>',
    },
    "/progress": {
        title: "Chess Practice Progress | KnightLab",
        description:
            "Review your locally stored KnightLab training attempts, puzzle accuracy and recent practice activity.",
        path: "/progress",
        indexable: false,
    },
    "/play": {
        title: "Play Chess on One Device | KnightLab",
        description:
            "Play a legal two-player pass-and-play chess game on one device with move history, board controls and a simple clock.",
        path: "/play",
        indexable: false,
    },
    "/online": {
        title: "Private Online Chess Rooms | KnightLab",
        description:
            "Create an invite-only KnightLab chess room and play a private two-player game. Public matchmaking and chat are not included.",
        path: "/online",
        indexable: false,
    },
};

router.get(
    "/analysis",
    seoPage("features/analysis.html", {
        title: "Free Chess Game Analysis with Stockfish | KnightLab",
        description:
            "Review chess games with Stockfish engine lines, move classifications and evaluation graphs. Import PGN or FEN positions in KnightLab's analysis studio.",
        path: "/analysis",
        fallbackContent:
            '<main><h1>Free chess game analysis with Stockfish</h1><p>Import PGN or FEN positions, step through a game, inspect Stockfish engine lines, review move classifications and explore evaluation graphs and game reports.</p><p><a href="/training">Practise chess tactics</a> · <a href="/openings">Explore chess openings</a></p></main>',
    }),
);

router.get(
    ["/dashboard", "/training", "/openings", "/progress", "/play", "/online"],
    (req, res, next) => {
        const normalizedPath = req.path.replace(/\/+$/, "") || "/";
        const metadata = featureMetadata[normalizedPath];
        if (!metadata) return next();
        return seoPage("features/hub.html", metadata)(req, res, next);
    },
);

router.get(
    "/archive",
    accountAuthenticator(true),
    seoPage("features/archive.html", {
        title: "Game Archive | KnightLab",
        description: "View games saved to your KnightLab account.",
        path: "/archive",
        indexable: false,
    }),
);

router.get(
    "/news",
    seoPage("features/news.html", {
        title: "Chess Workspace News and Updates | KnightLab",
        description:
            "Read published KnightLab product updates, chess workspace announcements and feature news.",
        path: "/news",
        fallbackContent:
            "<main><h1>KnightLab news and updates</h1><p>Read published product updates and announcements from the KnightLab chess workspace.</p></main>",
    }),
);

const articleNotFound = seoPage(
    "unfound.html",
    {
        title: "Article Not Found | KnightLab",
        description: "The requested KnightLab article could not be found.",
        path: "/news",
        canonical: false,
        indexable: false,
    },
    404,
);

router.get("/news/:articleId", async (req, res, next) => {
    try {
        const article = await NewsArticle.findOne({ id: req.params.articleId }).lean();

        if (!article || !article.id) {
            return articleNotFound(req, res, next);
        }

        const plainText = article.content
            .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
            .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
            .replace(/<[^>]*>/g, " ")
            .replace(/[\\`*_~>#|]/g, " ")
            .replace(/\s+/g, " ")
            .trim();
        const description = (plainText || article.title).slice(0, 300);
        const publishedDate = new Date(article.timestamp);
        const publishedTime = Number.isNaN(publishedDate.getTime())
            ? undefined
            : publishedDate.toISOString();
        const articlePath = `/news/${encodeURIComponent(article.id)}`;
        const image = article.thumbnail || "/img/logo.svg";
        const canonicalUrl = absoluteSiteUrl(articlePath);

        const articleMetadata: SeoMetadata = {
            title: `${article.title} | KnightLab`,
            description,
            path: articlePath,
            image,
            imageAlt: article.thumbnail ? article.title : "KnightLab chess workspace",
            type: "article",
            publishedTime,
            fallbackContent: `<main><article><h1>${escapeHtml(article.title)}</h1>${publishedTime ? `<time datetime="${publishedTime}">${publishedTime.slice(0, 10)}</time>` : ""}<p>${escapeHtml(description)}</p><p><a href="/news">All KnightLab news</a></p></article></main>`,
            structuredData: {
                "@context": "https://schema.org",
                "@type": "NewsArticle",
                headline: article.title,
                description,
                ...(publishedTime ? { datePublished: publishedTime } : {}),
                ...(article.thumbnail ? { image: [absoluteImageUrl(article.thumbnail)] } : {}),
                mainEntityOfPage: {
                    "@type": "WebPage",
                    "@id": canonicalUrl,
                },
                publisher: {
                    "@type": "Organization",
                    name: "KnightLab",
                },
            },
        };

        return seoPage("features/news.html", articleMetadata)(req, res, next);
    } catch (error) {
        next(error);
    }
});

function escapeHtml(value: string): string {
    return value
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/'/g, "&#39;");
}

export default router;
