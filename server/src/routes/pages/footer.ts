import { Router } from "express";

import { seoPage } from "@/lib/seo";

const router = Router();

router.get(
    "/help",
    seoPage("footer/helpCenter.html", {
        title: "KnightLab Help Center",
        description: "Get help using KnightLab's chess analysis studio and workspace features.",
        path: "/help",
        fallbackContent:
            '<main><h1>KnightLab Help Center</h1><section><h2>Analysing a chess game</h2><p>Open the <a href="/analysis">analysis studio</a> to select a game, import PGN or FEN, inspect engine lines and review move classifications.</p></section><section><h2>Getting started</h2><p>Explore <a href="/training">tactical practice</a> or search the <a href="/openings">opening explorer</a>.</p></section></main>',
    }),
);

router.get(
    /^\/(terms|privacy)/,
    seoPage("footer/legal.html", req => {
        const isPrivacy = req.path.startsWith("/privacy");
        return {
            title: isPrivacy ? "Privacy Policy | KnightLab" : "Terms of Service | KnightLab",
            description: isPrivacy
                ? "Read the KnightLab privacy policy and learn how website and account data is handled."
                : "Read the terms that apply when using the KnightLab chess workspace.",
            path: isPrivacy ? "/privacy" : "/terms",
        };
    }),
);

export default router;
