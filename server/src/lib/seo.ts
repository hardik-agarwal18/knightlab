import { readFileSync } from "fs";
import { resolve } from "path";
import type { Request, RequestHandler } from "express";

export interface SeoMetadata {
    title: string;
    description: string;
    path: string;
    indexable?: boolean;
    image?: string;
    imageAlt?: string;
    type?: "website" | "article";
    publishedTime?: string;
    canonical?: boolean;
    fallbackContent?: string;
    structuredData?: Record<string, unknown> | Array<Record<string, unknown>>;
}

type SeoMetadataResolver = SeoMetadata | ((req: Request) => SeoMetadata | Promise<SeoMetadata>);

export function getSiteOrigin(): string {
    // ORIGIN is documented as the browser-visible production Vercel origin.
    // Never derive canonicals from the Render/API host or an arbitrary request Host header.
    const configuredOrigin =
        process.env.ORIGIN ||
        (process.env.NODE_ENV === "production" ? "" : "http://localhost:8080");
    if (!configuredOrigin) {
        throw new Error("ORIGIN must be configured to the public site origin in production.");
    }
    const parsedOrigin = new URL(configuredOrigin);

    if (parsedOrigin.protocol !== "http:" && parsedOrigin.protocol !== "https:") {
        throw new Error("ORIGIN must use HTTP or HTTPS.");
    }

    return parsedOrigin.origin;
}

export function absoluteSiteUrl(path: string): string {
    return new URL(path, getSiteOrigin()).toString();
}

function escapeHtml(value: string): string {
    return value
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/'/g, "&#39;");
}

export function absoluteImageUrl(image: string | undefined): string {
    const fallback = new URL("/img/logo.svg", getSiteOrigin()).toString();

    if (!image) return fallback;

    try {
        const parsed = new URL(image, getSiteOrigin());
        return parsed.protocol === "https:" || parsed.protocol === "http:"
            ? parsed.toString()
            : fallback;
    } catch {
        return fallback;
    }
}

function renderDocument(template: string, metadata: SeoMetadata): string {
    const origin = getSiteOrigin();
    const canonicalUrl =
        metadata.canonical === false ? undefined : new URL(metadata.path, origin).toString();
    const imageUrl = absoluteImageUrl(metadata.image);
    const robots =
        metadata.indexable === false
            ? "noindex, nofollow"
            : "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";

    let html = template.replace(
        /<title>[\s\S]*?<\/title>/i,
        () => `<title>${escapeHtml(metadata.title)}</title>`,
    );

    // Declare encoding early in <head>, as HTML parsers expect it near the start.
    if (!/<meta\s+charset=/i.test(html)) {
        html = html.replace(/<head([^>]*)>/i, '<head$1>\n        <meta charset="UTF-8" />');
    }

    // Replace existing SEO tags rather than leaving duplicates from older templates.
    html = html
        .replace(
            /\s*<meta\b(?=[^>]*\b(?:name|property)\s*=\s*["'](?:description|robots|og:[^"']+|twitter:[^"']+|article:[^"']+)["'])[^>]*>/gi,
            "",
        )
        .replace(/\s*<link\b(?=[^>]*\brel\s*=\s*["']canonical["'])[^>]*>/gi, "")
        .replace(
            /\s*<script\b(?=[^>]*\btype\s*=\s*["']application\/ld\+json["'])[^>]*>[\s\S]*?<\/script>/gi,
            "",
        );

    const tags = [
        `<meta name="description" content="${escapeHtml(metadata.description)}" />`,
        `<meta name="robots" content="${robots}" />`,
        ...(canonicalUrl ? [`<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`] : []),
        '<meta property="og:site_name" content="KnightLab" />',
        `<meta property="og:type" content="${metadata.type || "website"}" />`,
        `<meta property="og:title" content="${escapeHtml(metadata.title)}" />`,
        `<meta property="og:description" content="${escapeHtml(metadata.description)}" />`,
        ...(canonicalUrl
            ? [`<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`]
            : []),
        `<meta property="og:image" content="${escapeHtml(imageUrl)}" />`,
        `<meta property="og:image:alt" content="${escapeHtml(metadata.imageAlt || "KnightLab chess workspace")}" />`,
        '<meta name="twitter:card" content="summary_large_image" />',
        `<meta name="twitter:title" content="${escapeHtml(metadata.title)}" />`,
        `<meta name="twitter:description" content="${escapeHtml(metadata.description)}" />`,
        `<meta name="twitter:image" content="${escapeHtml(imageUrl)}" />`,
        ...(metadata.publishedTime
            ? [
                  `<meta property="article:published_time" content="${escapeHtml(metadata.publishedTime)}" />`,
              ]
            : []),
    ].join("\n        ");

    if (/<\/head>/i.test(html)) {
        html = html.replace(/<\/head>/i, closingHead => `${tags}\n    ${closingHead}`);
    }

    if (metadata.structuredData) {
        const schemas = Array.isArray(metadata.structuredData)
            ? metadata.structuredData
            : [metadata.structuredData];

        const jsonLd = schemas
            .map(schema => JSON.stringify(schema).replace(/</g, "\\u003c"))
            .map(schema => `<script type="application/ld+json">${schema}</script>`)
            .join("\n");

        html = html.replace(/<\/head>/i, closingHead => `${jsonLd}\n    ${closingHead}`);
    }

    if (metadata.fallbackContent) {
        // Place useful copy inside the React root. createRoot().render() replaces
        // this initial shell after the bundle loads; crawlers that do not execute
        // JavaScript still receive meaningful page content and internal links.
        html = html.replace(
            /(<div\s+class=["']root["']\s*>)(\s*<\/div>)/i,
            (_match: string, rootOpen: string, rootClose: string) =>
                `${rootOpen}${metadata.fallbackContent}${rootClose}`,
        );
    }

    return html;
}

export function seoPage(
    templatePath: string,
    metadata: SeoMetadataResolver,
    statusCode = 200,
): RequestHandler {
    return async (req, res, next) => {
        try {
            const resolvedMetadata =
                typeof metadata === "function" ? await metadata(req) : metadata;
            const template = readFileSync(resolve("client/public/apps", templatePath), "utf-8");
            const indexHeader =
                resolvedMetadata.indexable === false || statusCode >= 400
                    ? "noindex, nofollow"
                    : "index, follow";

            res.status(statusCode);
            res.setHeader("X-Robots-Tag", indexHeader);
            res.type("html").send(renderDocument(template, resolvedMetadata));
        } catch (error) {
            next(error);
        }
    };
}
