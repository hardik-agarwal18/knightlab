import React from "react";

import useGameLoader from "@analysis/hooks/useGameLoader";
import AnalysisPanel from "@analysis/components/AnalysisPanel";

import BoardArea from "./BoardArea";
import * as styles from "./Analysis.module.css";

function Analysis() {
    useGameLoader();

    return <div className={styles.wrapper}>
        <div className={styles.studioHeader}>
            <div>
                <span className={styles.studioEyebrow}>KNIGHTLAB / ANALYSIS STUDIO</span>
                <h1>Understand every move.</h1>
                <p>Bring in a PGN, FEN or recent game and let the engine reveal the details.</p>
            </div>
            <div className={styles.studioShortcuts}>
                <a href="/training">Train tactics ↗</a>
                <a href="/openings">Explore openings ↗</a>
                <a href="/dashboard">Workspace ↗</a>
            </div>
        </div>

        <div className={styles.analysisSection}>
            <BoardArea/>

            <AnalysisPanel className={styles.panel} />
        </div>

    </div>;
}

export default Analysis;