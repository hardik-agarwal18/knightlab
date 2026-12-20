import express, { Router } from "express";
import { StatusCodes } from "http-status-codes";

import {
    SerializedStateTreeNode,
    serializeNode,
    deserializeNode,
    stateTreeNodeSchema,
} from "shared/types/game/position/StateTreeNode";
import { getGameAnalysis } from "shared/lib/reporter/report";
import analysisAuthenticator from "@/lib/security/analysis";
import { recordAnalysisRun } from "@/lib/observability/metrics";

const path = "/analysis/analyse";

const router = Router();

router.use(path, analysisAuthenticator, express.json({ limit: "1mb" }));

router.post(path, async (req, res) => {
    const startedAt = process.hrtime.bigint();
    const elapsedSeconds = () => Number(process.hrtime.bigint() - startedAt) / 1e9;
    const serializedStateTree: SerializedStateTreeNode = req.body;

    if (!stateTreeNodeSchema.safeParse(serializedStateTree).success) {
        recordAnalysisRun("invalid", elapsedSeconds());
        return res.sendStatus(StatusCodes.BAD_REQUEST);
    }

    try {
        const stateTree = deserializeNode(serializedStateTree);
        const gameAnalysis = getGameAnalysis(stateTree, {
            includeBrilliant: req.query.brilliant == "true",
            includeCritical: req.query.critical == "true",
            includeTheory: req.query.theory == "true",
        });

        const response = {
            ...gameAnalysis,
            stateTree: serializeNode(gameAnalysis.stateTree),
        };
        recordAnalysisRun("success", elapsedSeconds());
        return res.json(response);
    } catch (error) {
        recordAnalysisRun("error", elapsedSeconds());
        console.error("[analysis] report generation failed:", error);
        return res.sendStatus(StatusCodes.INTERNAL_SERVER_ERROR);
    }
});

export default router;
