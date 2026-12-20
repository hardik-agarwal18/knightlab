import React from "react";

import useGameLoader from "@analysis/hooks/useGameLoader";
import AnalysisPanel from "@analysis/components/AnalysisPanel";

import BoardArea from "./BoardArea";
import * as styles from "./Analysis.module.css";

function Analysis() {
    useGameLoader();

    return (
        <div className={styles.wrapper}>
            <header className={styles.studioHeader}>
                <div className={styles.headerCopy}>
                    <div className={styles.breadcrumb}>
                        <span className={styles.brandMark}>♞</span>
                        <span>KNIGHTLAB</span>
                        <span className={styles.breadcrumbDivider}>/</span>
                        <span className={styles.breadcrumbCurrent}>ANALYSIS STUDIO</span>
                    </div>
                    <h1>
                        Analysis <span>Studio</span>
                    </h1>
                    <p>Explore every move. Find the turning points. Play better chess.</p>
                </div>
                <nav className={styles.studioShortcuts} aria-label="Analysis shortcuts">
                    <a href="/training">
                        <span>♟</span> Training
                    </a>
                    <a href="/openings">
                        <span>⌕</span> Openings
                    </a>
                    <a href="/dashboard">
                        <span>↗</span> Dashboard
                    </a>
                </nav>
            </header>

            <div className={styles.analysisSection}>
                <BoardArea />

                <AnalysisPanel className={styles.panel} />
            </div>
        </div>
    );
}

export default Analysis;
