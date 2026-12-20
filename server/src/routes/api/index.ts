import { Router } from "express";

import publicApiRouter from "./public";
import accountRouter from "./account";
import analyseRouter from "./analysis/analyse";
import archiveRouter from "./analysis/archive";
import chessRoomsRouter from "./rooms";
import telemetryRouter from "./telemetry";

const router = Router();

router.use(
    "/api",
    chessRoomsRouter,
    telemetryRouter,
    publicApiRouter,
    accountRouter,
    analyseRouter,
    archiveRouter,
);

export default router;
