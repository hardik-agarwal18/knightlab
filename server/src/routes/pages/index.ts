import { Router } from "express";

import { seoPage } from "@/lib/seo";
import featuresRouter from "./features";
import accountRouter from "./account";
import footerRouter from "./footer";

const router = Router();

router.use("/", accountRouter, featuresRouter, footerRouter);

router.get(
    "/settings*",
    seoPage("settings.html", {
        title: "Settings | KnightLab",
        description: "Manage your KnightLab account and chess workspace preferences.",
        path: "/settings",
        indexable: false,
    }),
);

// The root SEO landing page is served by the SEO router before static assets.
// Keep this redirect only as a safe fallback if that router is not mounted.
router.get("/", (_req, res) => {
    res.redirect(301, "/analysis");
});

router.get("/*", (req, res) => {
    res.status(404);
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    res.sendFile(`${process.cwd()}/client/public/apps/unfound.html`);
});

export default router;
