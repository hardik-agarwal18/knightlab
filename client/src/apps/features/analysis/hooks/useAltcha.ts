import { useTranslation } from "react-i18next";
import { solveChallenge } from "altcha-lib";
import type { Challenge } from "altcha-lib/types";

import useAnalysisSessionStore from "@analysis/stores/AnalysisSessionStore";

const REQUEST_TIMEOUT_MS = 15_000;
const SOLVE_TIMEOUT_MS = 45_000;

// Several analysis components can request a fresh session at nearly the same
// time. Share one proof-of-work operation so they do not race each other.
let activeCaptchaSolve: Promise<void> | null = null;

async function fetchWithTimeout(
    input: RequestInfo | URL,
    init: RequestInit = {},
    timeoutMs = REQUEST_TIMEOUT_MS,
): Promise<Response> {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), timeoutMs);

    try {
        return await fetch(input, {
            ...init,
            credentials: "same-origin",
            signal: controller.signal,
        });
    } finally {
        window.clearTimeout(timeout);
    }
}

export function useAltcha() {
    const { t } = useTranslation("analysis");

    const { setAnalysisSessionToken, setAnalysisCaptchaError } = useAnalysisSessionStore();

    async function solveAndVerify() {
        setAnalysisCaptchaError();

        let solver: ReturnType<typeof solveChallenge> | undefined;
        let solveTimeout: number | undefined;

        try {
            // ALTCHA uses Web Crypto. On an insecure non-local HTTP origin,
            // crypto.subtle is unavailable and the proof-of-work cannot run.
            if (!window.isSecureContext || !window.crypto?.subtle) {
                throw new Error("CAPTCHA requires HTTPS or localhost Web Crypto support.");
            }

            const challengeResponse = await fetchWithTimeout("/auth/captcha", {
                headers: { Accept: "application/json" },
                cache: "no-store",
            });

            if (!challengeResponse.ok) {
                throw new Error(`Challenge request failed (${challengeResponse.status}).`);
            }

            const challengeData: Challenge = await challengeResponse.json();

            if (
                !challengeData.challenge ||
                !challengeData.salt ||
                !challengeData.algorithm ||
                !challengeData.signature ||
                typeof challengeData.maxnumber !== "number"
            ) {
                throw new Error("The CAPTCHA challenge response is incomplete.");
            }

            solver = solveChallenge(
                challengeData.challenge,
                challengeData.salt,
                challengeData.algorithm,
                challengeData.maxnumber,
            );

            const timeoutPromise = new Promise<null>(resolve => {
                solveTimeout = window.setTimeout(() => {
                    solver?.controller.abort();
                    resolve(null);
                }, SOLVE_TIMEOUT_MS);
            });

            const solution = await Promise.race([solver.promise, timeoutPromise]);

            if (solveTimeout !== undefined) {
                window.clearTimeout(solveTimeout);
                solveTimeout = undefined;
            }

            if (!solution) {
                throw new Error("CAPTCHA proof-of-work did not finish before the timeout.");
            }

            const sessionResponse = await fetchWithTimeout("/auth/analysis-session", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    algorithm: challengeData.algorithm,
                    challenge: challengeData.challenge,
                    number: solution.number,
                    salt: challengeData.salt,
                    signature: challengeData.signature,
                    took: solution.took,
                }),
            });

            if (!sessionResponse.ok) {
                throw new Error(`CAPTCHA verification failed (${sessionResponse.status}).`);
            }

            const sessionToken = (await sessionResponse.text()).trim();

            if (!sessionToken) {
                throw new Error(
                    "The server verified CAPTCHA but did not return an analysis session.",
                );
            }

            setAnalysisSessionToken(sessionToken);
            setAnalysisCaptchaError();
        } catch (error) {
            console.error("[KnightLab] Analysis CAPTCHA failed:", error);
            setAnalysisSessionToken(undefined);
            setAnalysisCaptchaError(
                error instanceof DOMException && error.name === "AbortError"
                    ? t("progressReporter.captchaUnknownError")
                    : error instanceof Error && error.message.includes("HTTPS")
                      ? t("progressReporter.captchaLoadFailed")
                      : t("progressReporter.captchaUnknownError"),
            );
        } finally {
            if (solveTimeout !== undefined) {
                window.clearTimeout(solveTimeout);
            }
            solver?.controller.abort();
        }
    }

    return function execute() {
        if (activeCaptchaSolve) return activeCaptchaSolve;

        activeCaptchaSolve = solveAndVerify().finally(() => {
            activeCaptchaSolve = null;
        });

        return activeCaptchaSolve;
    };
}
