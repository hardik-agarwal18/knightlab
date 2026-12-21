import { Router } from "express";

import { accountAuthenticator } from "@/lib/security/account";
import { seoPage } from "@/lib/seo";

const router = Router();

router.get(
    /^\/(signin|signup)/,
    seoPage("account/signin.html", req => {
        const isSignUp = req.path.startsWith("/signup");
        return {
            title: isSignUp ? "Create a KnightLab Account" : "Sign In to KnightLab",
            description: isSignUp
                ? "Create an account to use KnightLab account features and save supported chess analysis games."
                : "Sign in to your KnightLab account to access your saved chess games and account features.",
            path: isSignUp ? "/signup" : "/signin",
            indexable: false,
        };
    }),
);

router.get(
    "/auth/reset-password",
    accountAuthenticator(true),
    seoPage("account/resetPassword.html", {
        title: "Reset Password | KnightLab",
        description: "Reset your KnightLab account password.",
        path: "/auth/reset-password",
        indexable: false,
    }),
);

export default router;
