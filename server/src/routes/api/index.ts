import { Router } from "express";

import publicApiRouter from "./public";
import accountRouter from "./account";
import analyseRouter from "./analysis/analyse";
import archiveRouter from "./analysis/archive";
import chessRoomsRouter from "./rooms";

const router = Router();

router.use("/api",
    chessRoomsRouter,
    publicApiRouter,
    accountRouter,
    analyseRouter,
    archiveRouter
);

export default router;