import React, { useEffect, useMemo, useRef, useState } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Link, Navigate, Route, Routes, useSearchParams } from "react-router-dom";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";

import PageWrapper from "@/components/layout/PageWrapper";
import openingsIndex from "shared/lib/openings";
import useSettingsStore from "@/stores/SettingsStore";
import { getArchivedGames } from "@/lib/gameArchive";
import { GameArchive } from "shared/types/game/ArchivedGame";
import GameResult from "shared/constants/game/GameResult";
import "@/i18n";
import "@/index.css";

import * as styles from "./index.module.css";

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const STATS_KEY = "knightlab.localStats.v1";

type Attempt = { date: string; success: boolean; puzzleId: string };
type LocalStats = { attempts: Attempt[] };

function readStats(): LocalStats {
    try {
        const parsed = JSON.parse(localStorage.getItem(STATS_KEY) || "null");
        if (parsed && Array.isArray(parsed.attempts)) return parsed as LocalStats;
    } catch {
        /* Recover gracefully from malformed local data. */
    }
    return { attempts: [] };
}

function useLocalStats() {
    const [stats, setStats] = useState<LocalStats>(readStats);
    const recordAttempt = (success: boolean, puzzleId: string) => {
        setStats(current => {
            const next = {
                attempts: [
                    ...current.attempts,
                    {
                        date: new Date().toISOString(),
                        success,
                        puzzleId,
                    },
                ].slice(-300),
            };
            try {
                localStorage.setItem(STATS_KEY, JSON.stringify(next));
            } catch {
                /* Storage may be disabled. */
            }
            return next;
        });
    };
    return { stats, recordAttempt };
}

function useResponsiveBoardWidth(maxWidth: number) {
    const [width, setWidth] = useState(() =>
        Math.min(maxWidth, Math.max(260, window.innerWidth - 56)),
    );
    useEffect(() => {
        const update = () => setWidth(Math.min(maxWidth, Math.max(260, window.innerWidth - 56)));
        window.addEventListener("resize", update);
        update();
        return () => window.removeEventListener("resize", update);
    }, [maxWidth]);
    return width;
}

const BOARD_THEMES = {
    moss: { label: "Moss", light: "#e8e4d8", dark: "#77917f" },
    walnut: { label: "Walnut", light: "#f0d9b5", dark: "#b58863" },
    slate: { label: "Slate", light: "#d6dbe2", dark: "#647589" },
} as const;
type BoardThemeKey = keyof typeof BOARD_THEMES;

function useLocalBoardTheme() {
    const board = useSettingsStore(state => state.settings.themes.board);
    const setSettings = useSettingsStore(state => state.setSettings);
    const themeKey = (Object.entries(BOARD_THEMES).find(
        ([, palette]) =>
            palette.light === board.lightSquareColour && palette.dark === board.darkSquareColour,
    )?.[0] || "custom") as BoardThemeKey | "custom";
    const theme = {
        light: board.lightSquareColour,
        dark: board.darkSquareColour,
    };
    const setThemeKey = (next: BoardThemeKey) =>
        setSettings(draft => {
            draft.themes.board.lightSquareColour = BOARD_THEMES[next].light;
            draft.themes.board.darkSquareColour = BOARD_THEMES[next].dark;
            return draft;
        });
    return { themeKey, theme, setThemeKey };
}

function BoardThemePicker({
    selected,
    onChange,
}: {
    selected: BoardThemeKey | "custom";
    onChange: (theme: BoardThemeKey) => void;
}) {
    return (
        <div className={styles.themePicker}>
            {(Object.keys(BOARD_THEMES) as BoardThemeKey[]).map(key => (
                <button
                    key={key}
                    className={selected === key ? styles.themeSwatchActive : styles.themeSwatch}
                    onClick={() => onChange(key)}
                    aria-label={`${BOARD_THEMES[key].label} board theme`}
                    title={BOARD_THEMES[key].label}
                >
                    <span style={{ background: BOARD_THEMES[key].light }} />
                    <span style={{ background: BOARD_THEMES[key].dark }} />
                </button>
            ))}
        </div>
    );
}

function PageHeader({
    eyebrow,
    title,
    description,
    action,
}: {
    eyebrow: string;
    title: string;
    description: string;
    action?: React.ReactNode;
}) {
    return (
        <header className={styles.pageHeader}>
            <div>
                <div className={styles.eyebrow}>{eyebrow}</div>
                <h1>{title}</h1>
                <p>{description}</p>
            </div>
            {action && <div className={styles.headerAction}>{action}</div>}
        </header>
    );
}

function StatCard({
    label,
    value,
    detail,
    icon,
}: {
    label: string;
    value: string | number;
    detail: string;
    icon: string;
}) {
    return (
        <article className={styles.statCard}>
            <div className={styles.statTop}>
                <span>{label}</span>
                <span className={styles.statIcon}>{icon}</span>
            </div>
            <strong>{value}</strong>
            <small>{detail}</small>
        </article>
    );
}

function DashboardPage() {
    const { stats } = useLocalStats();
    const solved = stats.attempts.filter(attempt => attempt.success).length;
    const accuracy = stats.attempts.length ? Math.round((solved / stats.attempts.length) * 100) : 0;
    const today = new Date().toDateString();
    const solvedToday = stats.attempts.filter(
        attempt => attempt.success && new Date(attempt.date).toDateString() === today,
    ).length;
    const recent = [...stats.attempts].reverse().slice(0, 4);
    const practiceDays = new Set(
        stats.attempts.map(attempt => new Date(attempt.date).toDateString()),
    );
    const streakAnchor = new Date();
    if (!practiceDays.has(streakAnchor.toDateString()))
        streakAnchor.setDate(streakAnchor.getDate() - 1);
    let currentStreak = 0;
    while (practiceDays.has(streakAnchor.toDateString())) {
        currentStreak += 1;
        streakAnchor.setDate(streakAnchor.getDate() - 1);
    }

    return (
        <div className={styles.page}>
            <PageHeader
                eyebrow="YOUR CHESS WORKSPACE"
                title="Play with intention. Improve with insight."
                description="A focused space to analyse games, sharpen tactics and understand your chess over time."
                action={
                    <a className={styles.primaryButton} href="/analysis">
                        Open analysis studio <span>↗</span>
                    </a>
                }
            />

            <section className={styles.welcomePanel}>
                <div className={styles.welcomeCopy}>
                    <span className={styles.kicker}>KNIGHTLAB / DAILY PRACTICE</span>
                    <h2>
                        Make your next move
                        <br />
                        <em>your best move.</em>
                    </h2>
                    <p>
                        Pick up where you left off. Work through a tactical position, explore an
                        opening, or bring a game into the analysis studio.
                    </p>
                    <div className={styles.welcomeActions}>
                        <Link className={styles.lightButton} to="/training">
                            Start a training session
                        </Link>
                        <Link className={styles.ghostButton} to="/openings">
                            Explore openings <span>→</span>
                        </Link>
                    </div>
                </div>
                <div className={styles.heroBoardArt} aria-hidden="true">
                    <div className={styles.heroBoardGrid}>
                        {"♜♞♝♛♚♝♞♜♟♟♟♟♟♟♟♟················································································"
                            .split("")
                            .slice(0, 64)
                            .map((piece, index) => (
                                <span
                                    key={index}
                                    className={
                                        (Math.floor(index / 8) + (index % 8)) % 2
                                            ? styles.darkSquare
                                            : styles.lightSquare
                                    }
                                >
                                    {piece}
                                </span>
                            ))}
                    </div>
                    <div className={styles.boardGlow} />
                </div>
            </section>

            <section className={styles.statsGrid}>
                <StatCard
                    label="PUZZLES SOLVED"
                    value={solved}
                    detail={`${solvedToday} solved today`}
                    icon="♟"
                />
                <StatCard
                    label="TACTICAL ACCURACY"
                    value={`${accuracy}%`}
                    detail={
                        stats.attempts.length
                            ? `${stats.attempts.length} attempts recorded`
                            : "Your attempts appear here"
                    }
                    icon="◎"
                />
                <StatCard
                    label="TOTAL ATTEMPTS"
                    value={stats.attempts.length}
                    detail="Across your training sessions"
                    icon="↗"
                />
                <StatCard
                    label="CURRENT STREAK"
                    value={`${currentStreak}d`}
                    detail={
                        currentStreak
                            ? "Consecutive days with practice"
                            : "Solve a puzzle to start a streak"
                    }
                    icon="✦"
                />
            </section>

            <section className={styles.dashboardLower}>
                <div className={styles.sectionCard}>
                    <div className={styles.sectionHeading}>
                        <div>
                            <span className={styles.eyebrow}>CHOOSE YOUR FOCUS</span>
                            <h2>Jump back in</h2>
                        </div>
                    </div>
                    <div className={styles.featureGrid}>
                        <a href="/analysis" className={styles.featureTile}>
                            <span className={styles.featureGlyph}>⌁</span>
                            <span className={styles.featureTitle}>Analysis studio</span>
                            <span className={styles.featureDescription}>
                                Engine lines, move quality and detailed game reports.
                            </span>
                            <span className={styles.tileArrow}>↗</span>
                        </a>
                        <Link to="/training" className={styles.featureTile}>
                            <span className={styles.featureGlyph}>♞</span>
                            <span className={styles.featureTitle}>Tactical training</span>
                            <span className={styles.featureDescription}>
                                Practice forcing moves and build pattern recognition.
                            </span>
                            <span className={styles.tileArrow}>↗</span>
                        </Link>
                        <Link to="/openings" className={styles.featureTile}>
                            <span className={styles.featureGlyph}>♜</span>
                            <span className={styles.featureTitle}>Opening explorer</span>
                            <span className={styles.featureDescription}>
                                Browse a searchable index of named opening positions.
                            </span>
                            <span className={styles.tileArrow}>↗</span>
                        </Link>
                        <Link to="/play" className={styles.featureTile}>
                            <span className={styles.featureGlyph}>♚</span>
                            <span className={styles.featureTitle}>Local play</span>
                            <span className={styles.featureDescription}>
                                Start a two-player game on the same device.
                            </span>
                            <span className={styles.tileArrow}>↗</span>
                        </Link>
                        <Link to="/online" className={styles.featureTile}>
                            <span className={styles.featureGlyph}>⌁</span>
                            <span className={styles.featureTitle}>Online challenge</span>
                            <span className={styles.featureDescription}>
                                Invite a friend to a private remote game.
                            </span>
                            <span className={styles.tileArrow}>↗</span>
                        </Link>
                    </div>
                </div>
                <aside className={styles.sectionCard}>
                    <div className={styles.sectionHeading}>
                        <div>
                            <span className={styles.eyebrow}>RECENT ACTIVITY</span>
                            <h2>Your practice log</h2>
                        </div>
                    </div>
                    {recent.length === 0 ? (
                        <div className={styles.emptyState}>
                            <span>✧</span>
                            <strong>Your chess journey starts here</strong>
                            <p>
                                Complete a training puzzle and your recent activity will show up
                                here. Your practice data stays in this browser.
                            </p>
                            <Link to="/training">Try your first puzzle →</Link>
                        </div>
                    ) : (
                        <div className={styles.activityList}>
                            {recent.map((item, index) => (
                                <div className={styles.activityItem} key={`${item.date}-${index}`}>
                                    <span
                                        className={
                                            item.success ? styles.activityGood : styles.activityMiss
                                        }
                                    >
                                        {item.success ? "✓" : "↻"}
                                    </span>
                                    <div>
                                        <strong>
                                            {item.success ? "Puzzle solved" : "Practice attempt"}
                                        </strong>
                                        <small>{new Date(item.date).toLocaleString()}</small>
                                    </div>
                                    <span className={styles.activityTag}>{item.puzzleId}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </aside>
            </section>
            <div className={styles.privacyNote}>
                ↳ Your training history is stored locally in this browser. It is not synced to an
                account or shared with a server.
            </div>
        </div>
    );
}

const PUZZLES = [
    {
        id: "mate-01",
        title: "The back-rank net",
        theme: "Mate in one",
        difficulty: "Intermediate",
        fen: "7k/6pp/5K2/8/8/8/8/R7 w - - 0 1",
        solution: "a1a8",
        san: "Ra8#",
        hint: "Look for a rook check that takes away every flight square.",
        explanation:
            "The rook cuts across the eighth rank. The king's own pawns restrict its escape squares, while the white king controls the remaining flight squares.",
    },
    {
        id: "mate-02",
        title: "A queen's finishing touch",
        theme: "Mate in one",
        difficulty: "Intermediate",
        fen: "7k/5Q2/6K1/8/8/8/8/8 w - - 0 1",
        solution: "f7f8",
        san: "Qf8#",
        hint: "The queen can give a protected check along the back rank.",
        explanation:
            "Qf8 is checkmate: the queen controls the escape squares and the king supports the mating net.",
    },
    {
        id: "tactic-01",
        title: "Take the loose queen",
        theme: "Win material",
        difficulty: "Beginner",
        fen: "4k3/8/8/8/8/8/3q4/3RK3 w - - 0 1",
        solution: "d1d2",
        san: "Rxd2",
        hint: "Before calculating checks, scan for undefended high-value pieces.",
        explanation:
            "The black queen on d2 is undefended. The rook can capture it directly and win a queen for a rook's move.",
    },
];

function TrainingPage() {
    const { recordAttempt } = useLocalStats();
    const { themeKey, theme, setThemeKey } = useLocalBoardTheme();
    const boardWidth = useResponsiveBoardWidth(560);
    const [puzzleIndex, setPuzzleIndex] = useState(0);
    const puzzle = PUZZLES[puzzleIndex];
    const [fen, setFen] = useState(puzzle.fen);
    const [feedback, setFeedback] = useState<{
        kind: "success" | "miss" | "hint" | "idle";
        message: string;
    }>({ kind: "idle", message: "Find the best move for White." });
    const [solved, setSolved] = useState(false);
    const [answered, setAnswered] = useState(false);
    const [showHint, setShowHint] = useState(false);

    useEffect(() => {
        setFen(puzzle.fen);
        setSolved(false);
        setAnswered(false);
        setShowHint(false);
        setFeedback({ kind: "idle", message: "Find the best move for White." });
    }, [puzzleIndex]);

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (
                event.target instanceof HTMLInputElement ||
                event.target instanceof HTMLTextAreaElement
            )
                return;
            if (event.key.toLowerCase() === "r") resetPuzzle();
            if (event.key.toLowerCase() === "n")
                setPuzzleIndex(index => (index + 1) % PUZZLES.length);
            if (event.key.toLowerCase() === "h") {
                setShowHint(true);
                setFeedback({ kind: "hint", message: puzzle.hint });
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [puzzleIndex, puzzle.hint]);

    function handleDrop(from: string, to: string) {
        if (answered) return false;
        const game = new Chess(fen);
        let move;
        try {
            move = game.move({ from, to, promotion: "q" });
        } catch {
            return false;
        }
        if (!move) return false;
        setFen(game.fen());
        setAnswered(true);
        const uci = `${move.from}${move.to}${move.promotion || ""}`;
        if (uci === puzzle.solution) {
            setSolved(true);
            setFeedback({
                kind: "success",
                message: `Excellent — ${puzzle.san} is the move.`,
            });
            recordAttempt(true, puzzle.id);
        } else {
            setFeedback({
                kind: "miss",
                message:
                    "That move is legal, but it misses the strongest continuation. Reset and look for a forcing move.",
            });
            recordAttempt(false, puzzle.id);
        }
        return true;
    }

    function resetPuzzle() {
        setFen(puzzle.fen);
        setSolved(false);
        setAnswered(false);
        setShowHint(false);
        setFeedback({ kind: "idle", message: "Find the best move for White." });
    }

    return (
        <div className={styles.page}>
            <PageHeader
                eyebrow="TACTICAL TRAINING"
                title="See the move before it happens."
                description="Work through short positions, get immediate feedback and build a record of your practice."
                action={<span className={styles.subtlePill}>LOCAL PRACTICE MODE</span>}
            />
            <div className={styles.trainingLayout}>
                <section className={styles.boardCard}>
                    <div className={styles.boardTopline}>
                        <div>
                            <span className={styles.eyebrow}>
                                PUZZLE {String(puzzleIndex + 1).padStart(2, "0")} /{" "}
                                {String(PUZZLES.length).padStart(2, "0")}
                            </span>
                            <h2>{puzzle.title}</h2>
                        </div>
                        <span className={styles.ratingPill}>{puzzle.difficulty.toUpperCase()}</span>
                    </div>
                    <div className={styles.playerStrip}>
                        <span className={styles.playerDot} />
                        <strong>White to move</strong>
                        <span>Find the strongest continuation</span>
                    </div>
                    <div className={styles.trainingBoard}>
                        <Chessboard
                            position={fen}
                            boardOrientation="white"
                            onPieceDrop={handleDrop}
                            arePiecesDraggable={!answered}
                            animationDuration={160}
                            boardWidth={boardWidth}
                            customBoardStyle={{ borderRadius: "10px", overflow: "hidden" }}
                            customLightSquareStyle={{ backgroundColor: theme.light }}
                            customDarkSquareStyle={{ backgroundColor: theme.dark }}
                        />
                    </div>
                    <div
                        className={`${styles.feedbackBox} ${feedback.kind === "success" ? styles.feedbackSuccess : feedback.kind === "miss" ? styles.feedbackMiss : ""}`}
                    >
                        <span>
                            {feedback.kind === "success"
                                ? "✓"
                                : feedback.kind === "miss"
                                  ? "!"
                                  : "✦"}
                        </span>
                        <div>
                            <strong>
                                {feedback.kind === "success"
                                    ? "Position solved"
                                    : feedback.kind === "miss"
                                      ? "Not quite"
                                      : "Your move"}
                            </strong>
                            <p>{feedback.message}</p>
                        </div>
                    </div>
                    {solved && (
                        <div className={styles.explanation}>
                            <strong>Why it works</strong>
                            <p>{puzzle.explanation}</p>
                        </div>
                    )}
                    <div className={styles.boardActions}>
                        <button className={styles.secondaryButton} onClick={resetPuzzle}>
                            ↺ Reset position
                        </button>
                        <button
                            className={styles.textButton}
                            onClick={() => {
                                setShowHint(true);
                                setFeedback({ kind: "hint", message: puzzle.hint });
                            }}
                        >
                            Show hint
                        </button>
                        <button
                            className={styles.primaryButton}
                            onClick={() => setPuzzleIndex(index => (index + 1) % PUZZLES.length)}
                        >
                            Next puzzle →
                        </button>
                    </div>
                    {showHint && <p className={styles.hintText}>Hint: {puzzle.hint}</p>}
                    <div className={styles.shortcutHint}>
                        Shortcuts: <kbd>H</kbd> hint <kbd>R</kbd> reset <kbd>N</kbd> next puzzle
                    </div>
                </section>
                <aside className={styles.trainingSidebar}>
                    <div className={styles.sectionCard}>
                        <span className={styles.eyebrow}>SESSION OVERVIEW</span>
                        <h3>Train with purpose</h3>
                        <p className={styles.mutedText}>
                            Each position focuses on one clear tactical idea. Move a piece on the
                            board to submit your answer.
                        </p>
                        <div className={styles.miniStatRow}>
                            <span>Theme</span>
                            <strong>{puzzle.theme}</strong>
                        </div>
                        <div className={styles.miniStatRow}>
                            <span>Difficulty</span>
                            <strong>{puzzle.difficulty}</strong>
                        </div>
                        <div className={styles.miniStatRow}>
                            <span>Progress</span>
                            <strong>{solved ? "Completed" : "In progress"}</strong>
                        </div>
                    </div>
                    <div className={styles.sectionCard}>
                        <span className={styles.eyebrow}>UP NEXT</span>
                        <div className={styles.upNextList}>
                            {PUZZLES.map((item, index) => (
                                <button
                                    key={item.id}
                                    className={`${styles.upNextItem} ${index === puzzleIndex ? styles.upNextActive : ""}`}
                                    onClick={() => setPuzzleIndex(index)}
                                >
                                    <span className={styles.upNextNumber}>
                                        {String(index + 1).padStart(2, "0")}
                                    </span>
                                    <span>
                                        <strong>{item.title}</strong>
                                        <small>
                                            {item.theme} · {item.difficulty}
                                        </small>
                                    </span>
                                    <span>→</span>
                                </button>
                            ))}
                        </div>
                    </div>
                    <div className={styles.sectionCard}>
                        <span className={styles.eyebrow}>BOARD APPEARANCE</span>
                        <div className={styles.themeRow}>
                            <strong>{theme.label}</strong>
                            <BoardThemePicker selected={themeKey} onChange={setThemeKey} />
                        </div>
                    </div>
                    <div className={styles.tipCard}>
                        <span>✦</span>
                        <p>
                            <strong>Training tip</strong> Checks, captures and threats are a useful
                            order for scanning candidate moves. Always verify the opponent's best
                            reply.
                        </p>
                    </div>
                </aside>
            </div>
        </div>
    );
}

const openings = Object.entries(openingsIndex as Record<string, string>)
    .map(([placement, name]) => ({
        placement,
        name,
        fen: `${placement} w - - 0 1`,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

function OpeningsPage() {
    const boardWidth = useResponsiveBoardWidth(420);
    const { theme } = useLocalBoardTheme();
    const searchInput = useRef<HTMLInputElement | null>(null);
    const [query, setQuery] = useState("");
    const [selectedIndex, setSelectedIndex] = useState(0);
    const filtered = useMemo(() => {
        const term = query.trim().toLowerCase();
        if (!term) return openings.slice(0, 80);
        return openings.filter(item => item.name.toLowerCase().includes(term)).slice(0, 120);
    }, [query]);
    const selected = filtered[Math.min(selectedIndex, Math.max(filtered.length - 1, 0))];
    useEffect(() => setSelectedIndex(0), [query]);
    useEffect(() => {
        const onSearchShortcut = (event: KeyboardEvent) => {
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
                event.preventDefault();
                searchInput.current?.focus();
            }
        };
        window.addEventListener("keydown", onSearchShortcut);
        return () => window.removeEventListener("keydown", onSearchShortcut);
    }, []);

    async function copyFen() {
        if (!selected) return;
        try {
            await navigator.clipboard.writeText(selected.fen);
        } catch {
            /* Clipboard permission is optional. */
        }
    }

    return (
        <div className={styles.page}>
            <PageHeader
                eyebrow="OPENING EXPLORER"
                title="Find a line that feels like yours."
                description="Search the bundled opening-position index, preview a position and send its FEN straight to the analysis studio."
                action={
                    <span className={styles.subtlePill}>
                        {openings.length.toLocaleString()} POSITION ENTRIES
                    </span>
                }
            />
            <div className={styles.openingLayout}>
                <section className={styles.sectionCard}>
                    <div className={styles.searchHeader}>
                        <div>
                            <span className={styles.eyebrow}>OPENING LIBRARY</span>
                            <h2>Browse positions</h2>
                        </div>
                        <span className={styles.resultCount}>{filtered.length} shown</span>
                    </div>
                    <label className={styles.searchBox}>
                        <span>⌕</span>
                        <input
                            ref={searchInput}
                            value={query}
                            onChange={event => setQuery(event.target.value)}
                            placeholder="Search Sicilian, London, King's Indian…"
                        />
                        <kbd>Ctrl K</kbd>
                    </label>
                    <div className={styles.openingList}>
                        {filtered.length === 0 ? (
                            <div className={styles.emptyState}>
                                <strong>No opening found</strong>
                                <p>Try a broader name or a different spelling.</p>
                            </div>
                        ) : (
                            filtered.map((item, index) => (
                                <button
                                    key={`${item.placement}-${item.name}`}
                                    onClick={() => setSelectedIndex(index)}
                                    className={`${styles.openingRow} ${index === selectedIndex ? styles.openingRowActive : ""}`}
                                >
                                    <span className={styles.openingBadge}>
                                        {item.name.charAt(0).toUpperCase()}
                                    </span>
                                    <span className={styles.openingInfo}>
                                        <strong>{item.name}</strong>
                                        <small>{item.name.split(":")[0]}</small>
                                    </span>
                                    <span className={styles.openingChevron}>→</span>
                                </button>
                            ))
                        )}
                    </div>
                    <p className={styles.libraryNote}>
                        Showing up to 80 results by default. This index contains named position
                        snapshots; it does not include live win-rate or popularity statistics.
                    </p>
                </section>
                <aside className={styles.openingDetail}>
                    {selected ? (
                        <>
                            <div className={styles.detailBoardHeader}>
                                <span className={styles.eyebrow}>POSITION PREVIEW</span>
                                <span className={styles.subtlePill}>STANDARD CHESS</span>
                            </div>
                            <div className={styles.openingBoard}>
                                <Chessboard
                                    position={selected.fen}
                                    arePiecesDraggable={false}
                                    boardWidth={boardWidth}
                                    animationDuration={0}
                                    customBoardStyle={{ borderRadius: "8px", overflow: "hidden" }}
                                    customLightSquareStyle={{ backgroundColor: theme.light }}
                                    customDarkSquareStyle={{ backgroundColor: theme.dark }}
                                />
                            </div>
                            <h2>{selected.name}</h2>
                            <p className={styles.mutedText}>
                                A saved board position associated with this opening name. Explore
                                candidate moves in the engine-powered analysis workspace.
                            </p>
                            <div className={styles.fenBlock}>
                                <span>FEN POSITION</span>
                                <code>{selected.fen}</code>
                            </div>
                            <p className={styles.libraryNote}>
                                This bundled index stores piece placement only. The generated FEN
                                assumes White to move and no castling or en-passant rights; confirm
                                those details before treating it as a complete game position.
                            </p>
                            <div className={styles.detailActions}>
                                <button className={styles.secondaryButton} onClick={copyFen}>
                                    Copy FEN
                                </button>
                                <button
                                    className={styles.primaryButton}
                                    onClick={() => {
                                        window.location.href = `/analysis?fen=${encodeURIComponent(selected.fen)}`;
                                    }}
                                >
                                    Analyse position ↗
                                </button>
                            </div>
                        </>
                    ) : (
                        <div className={styles.emptyState}>
                            <span>♘</span>
                            <strong>Select an opening</strong>
                            <p>
                                Choose a position from the library to see its board preview and FEN.
                            </p>
                        </div>
                    )}
                </aside>
            </div>
        </div>
    );
}

function ProgressPage() {
    const { stats } = useLocalStats();
    const total = stats.attempts.length;
    const solved = stats.attempts.filter(item => item.success).length;
    const accuracy = total ? Math.round((solved / total) * 100) : 0;
    const lastSeven = Array.from({ length: 7 }, (_, offset) => {
        const date = new Date();
        date.setDate(date.getDate() - (6 - offset));
        const count = stats.attempts.filter(
            item => new Date(item.date).toDateString() === date.toDateString(),
        ).length;
        return {
            label: date.toLocaleDateString(undefined, { weekday: "short" }),
            count,
        };
    });
    const maxCount = Math.max(1, ...lastSeven.map(day => day.count));
    const byPuzzle = stats.attempts.reduce<Record<string, { attempts: number; solved: number }>>(
        (result, attempt) => {
            result[attempt.puzzleId] ||= { attempts: 0, solved: 0 };
            result[attempt.puzzleId].attempts += 1;
            if (attempt.success) result[attempt.puzzleId].solved += 1;
            return result;
        },
        {},
    );

    const [archive, setArchive] = useState<GameArchive>({});
    const [archiveStatus, setArchiveStatus] = useState<
        "loading" | "available" | "signed-out" | "error"
    >("loading");
    useEffect(() => {
        let cancelled = false;
        getArchivedGames()
            .then(response => {
                if (cancelled) return;
                if (response.status === 200 && response.games) {
                    setArchive(response.games);
                    setArchiveStatus("available");
                } else if (response.status === 401) {
                    setArchiveStatus("signed-out");
                } else {
                    setArchiveStatus("error");
                }
            })
            .catch(() => {
                if (!cancelled) setArchiveStatus("error");
            });
        return () => {
            cancelled = true;
        };
    }, []);

    const archivedGames = Object.entries(archive).sort(
        (a, b) => new Date(b[1].date || 0).getTime() - new Date(a[1].date || 0).getTime(),
    );
    const outcomes = archivedGames.reduce(
        (counts, [, game]) => {
            const result = game.players.white.result;
            if (result === GameResult.WIN) counts.white += 1;
            else if (result === GameResult.LOSE) counts.black += 1;
            else if (result === GameResult.DRAW) counts.draw += 1;
            else counts.unknown += 1;
            return counts;
        },
        { white: 0, black: 0, draw: 0, unknown: 0 },
    );

    return (
        <div className={styles.page}>
            <PageHeader
                eyebrow="PERFORMANCE & INSIGHTS"
                title="Progress you can actually measure."
                description="A lightweight view of your tactical practice and saved analysis games."
                action={<span className={styles.subtlePill}>PRACTICE + ARCHIVE</span>}
            />
            <section className={styles.statsGrid}>
                <StatCard
                    label="POSITIONS SOLVED"
                    value={solved}
                    detail="Correct puzzle attempts"
                    icon="♟"
                />
                <StatCard
                    label="ACCURACY"
                    value={`${accuracy}%`}
                    detail={`${total} total attempts`}
                    icon="◎"
                />
                <StatCard
                    label="PRACTICE DAYS"
                    value={
                        new Set(stats.attempts.map(item => new Date(item.date).toDateString())).size
                    }
                    detail="Days with at least one attempt"
                    icon="◷"
                />
                <StatCard
                    label="PUZZLES PRACTISED"
                    value={Object.keys(byPuzzle).length}
                    detail="Unique positions attempted"
                    icon="✦"
                />
            </section>
            <div className={styles.progressGrid}>
                <section className={styles.sectionCard}>
                    <div className={styles.sectionHeading}>
                        <div>
                            <span className={styles.eyebrow}>LAST SEVEN DAYS</span>
                            <h2>Practice activity</h2>
                        </div>
                    </div>
                    <div className={styles.activityChart}>
                        {lastSeven.map(day => (
                            <div className={styles.chartDay} key={day.label}>
                                <div className={styles.chartTrack}>
                                    <div
                                        className={styles.chartBar}
                                        style={{
                                            height: `${Math.max(day.count ? 12 : 3, (day.count / maxCount) * 100)}%`,
                                        }}
                                    />
                                </div>
                                <strong>{day.count}</strong>
                                <small>{day.label}</small>
                            </div>
                        ))}
                    </div>
                    <p className={styles.chartCaption}>
                        Each bar represents puzzle attempts logged on that day.
                    </p>
                </section>
                <section className={styles.sectionCard}>
                    <div className={styles.sectionHeading}>
                        <div>
                            <span className={styles.eyebrow}>TACTICAL BREAKDOWN</span>
                            <h2>Positions revisited</h2>
                        </div>
                    </div>
                    {Object.keys(byPuzzle).length === 0 ? (
                        <div className={styles.emptyState}>
                            <span>⌁</span>
                            <strong>No practice data yet</strong>
                            <p>Your results will appear after you try a few training positions.</p>
                            <Link to="/training">Start training →</Link>
                        </div>
                    ) : (
                        <div className={styles.puzzleBreakdown}>
                            {Object.entries(byPuzzle).map(([id, result]) => (
                                <div className={styles.breakdownRow} key={id}>
                                    <div>
                                        <strong>
                                            {PUZZLES.find(item => item.id === id)?.title || id}
                                        </strong>
                                        <small>
                                            {result.solved} solved / {result.attempts} attempts
                                        </small>
                                    </div>
                                    <div className={styles.breakdownTrack}>
                                        <span
                                            style={{
                                                width: `${(result.solved / result.attempts) * 100}%`,
                                            }}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            </div>

            <section className={styles.archiveOverview}>
                <div className={styles.sectionHeading}>
                    <div>
                        <span className={styles.eyebrow}>SAVED ANALYSIS</span>
                        <h2>Game archive snapshot</h2>
                    </div>
                    <a href="/archive" className={styles.archiveLink}>
                        Open archive ↗
                    </a>
                </div>
                {archiveStatus === "loading" ? (
                    <p className={styles.mutedText}>Checking your saved games…</p>
                ) : archiveStatus === "signed-out" ? (
                    <div className={styles.archiveEmpty}>
                        <strong>Your analysed games, in one place.</strong>
                        <p>
                            Sign in to see the outcomes and recent games saved in your KnightLab
                            archive. Tactical practice remains available without an account.
                        </p>
                        <a href="/signin">Sign in ↗</a>
                    </div>
                ) : archiveStatus === "error" ? (
                    <p className={styles.mutedText}>
                        The archive could not be loaded. Your local training statistics are still
                        available.
                    </p>
                ) : archivedGames.length === 0 ? (
                    <div className={styles.archiveEmpty}>
                        <strong>No saved games yet.</strong>
                        <p>Analyse a game and save it to your archive to see its summary here.</p>
                        <a href="/analysis">Open analysis studio ↗</a>
                    </div>
                ) : (
                    <>
                        <div className={styles.archiveOutcomeGrid}>
                            <div>
                                <strong>{archivedGames.length}</strong>
                                <small>Saved games</small>
                            </div>
                            <div>
                                <strong>{outcomes.white}</strong>
                                <small>White wins</small>
                            </div>
                            <div>
                                <strong>{outcomes.black}</strong>
                                <small>Black wins</small>
                            </div>
                            <div>
                                <strong>{outcomes.draw}</strong>
                                <small>Draws</small>
                            </div>
                        </div>
                        <div className={styles.archiveRecentList}>
                            {archivedGames.slice(0, 5).map(([id, game]) => {
                                const outcome =
                                    game.players.white.result === GameResult.WIN
                                        ? "White won"
                                        : game.players.white.result === GameResult.LOSE
                                          ? "Black won"
                                          : game.players.white.result === GameResult.DRAW
                                            ? "Draw"
                                            : "Result unknown";
                                const date = game.date
                                    ? new Date(game.date).toLocaleDateString()
                                    : "Date not recorded";
                                return (
                                    <a
                                        href={`/analysis?game=${encodeURIComponent(id)}`}
                                        key={id}
                                        className={styles.archiveRecentItem}
                                    >
                                        <span>
                                            <strong>
                                                {game.players.white.username || "White"} vs{" "}
                                                {game.players.black.username || "Black"}
                                            </strong>
                                            <small>
                                                {date} · {game.variant} ·{" "}
                                                {game.timeControl || "Unspecified time control"}
                                            </small>
                                        </span>
                                        <em>{outcome}</em>
                                    </a>
                                );
                            })}
                        </div>
                        {outcomes.unknown > 0 && (
                            <p className={styles.chartCaption}>
                                {outcomes.unknown} archived games do not include a recorded result.
                            </p>
                        )}
                    </>
                )}
            </section>
            <div className={styles.privacyNote}>
                Training attempts are stored in this browser. The archive snapshot is fetched from
                your signed-in KnightLab account. This page does not connect to Lichess or Chess.com
                rating history and does not calculate an Elo rating.
            </div>
        </div>
    );
}

function PlayPage() {
    const boardWidth = useResponsiveBoardWidth(560);
    const { themeKey, theme, setThemeKey } = useLocalBoardTheme();
    const [fen, setFen] = useState(START_FEN);
    const [whiteTime, setWhiteTime] = useState(300);
    const [blackTime, setBlackTime] = useState(300);
    const [minutes, setMinutes] = useState(5);
    const [started, setStarted] = useState(false);
    const [flipped, setFlipped] = useState(false);
    const [history, setHistory] = useState<string[]>([]);
    const [positionHistory, setPositionHistory] = useState<string[]>([START_FEN]);
    const [message, setMessage] = useState("White to move");
    const game = useMemo(() => new Chess(fen), [fen]);
    const turn = game.turn();

    useEffect(() => {
        if (!started || game.isGameOver()) return;
        const timer = window.setInterval(() => {
            if (turn === "w") setWhiteTime(value => Math.max(0, value - 1));
            else setBlackTime(value => Math.max(0, value - 1));
        }, 1000);
        return () => window.clearInterval(timer);
    }, [started, turn, fen]);

    useEffect(() => {
        if (whiteTime === 0) {
            setStarted(false);
            setMessage("Black wins on time");
        } else if (blackTime === 0) {
            setStarted(false);
            setMessage("White wins on time");
        }
    }, [whiteTime, blackTime]);

    function formatTime(seconds: number) {
        return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    }

    function makeMove(from: string, to: string) {
        if (!started) {
            setMessage("Start or resume the clock before making a move.");
            return false;
        }
        if (whiteTime === 0 || blackTime === 0 || game.isGameOver()) return false;
        const next = new Chess(fen);
        let move;
        try {
            move = next.move({ from, to, promotion: "q" });
        } catch {
            return false;
        }
        if (!move) return false;
        setFen(next.fen());
        setHistory(items => [...items, move.san]);
        setPositionHistory(items => [...items, next.fen()]);
        if (next.isCheckmate())
            setMessage(`${move.color === "w" ? "White" : "Black"} wins by checkmate`);
        else if (next.isDraw()) setMessage("Game drawn");
        else
            setMessage(
                `${next.turn() === "w" ? "White" : "Black"} to move${next.isCheck() ? " · Check" : ""}`,
            );
        return true;
    }

    function restart() {
        setFen(START_FEN);
        setHistory([]);
        setPositionHistory([START_FEN]);
        setWhiteTime(minutes * 60);
        setBlackTime(minutes * 60);
        setStarted(false);
        setMessage("White to move");
    }

    function toggleClock() {
        if (started) {
            setStarted(false);
            setMessage("Clock paused");
        } else if (!game.isGameOver() && whiteTime > 0 && blackTime > 0) {
            setStarted(true);
            setMessage(`${turn === "w" ? "White" : "Black"} to move`);
        }
    }

    function undo() {
        if (positionHistory.length <= 1) return;
        setPositionHistory(items => items.slice(0, -1));
        setFen(positionHistory[positionHistory.length - 2]);
        setHistory(items => items.slice(0, -1));
        setMessage("Move taken back");
    }

    const gameOver = game.isGameOver() || whiteTime === 0 || blackTime === 0;
    const movePairs: string[][] = [];
    for (let index = 0; index < history.length; index += 2)
        movePairs.push(history.slice(index, index + 2));

    return (
        <div className={styles.page}>
            <PageHeader
                eyebrow="LOCAL PLAY"
                title="A board. Two players. Your move."
                description="Play a legal two-player game on one device. No account or network connection is required."
                action={<span className={styles.subtlePill}>PASS-AND-PLAY</span>}
            />
            <div className={styles.playLayout}>
                <section className={styles.boardCard}>
                    <div
                        className={`${styles.clockCard} ${turn === "b" && started ? styles.clockActive : ""}`}
                    >
                        <span className={styles.playerDotDark} />{" "}
                        <div>
                            <strong>Black</strong>
                            <small>Local player</small>
                        </div>
                        <time>{formatTime(blackTime)}</time>
                    </div>
                    <div className={styles.playBoard}>
                        <Chessboard
                            position={fen}
                            boardOrientation={flipped ? "black" : "white"}
                            onPieceDrop={makeMove}
                            arePiecesDraggable={started && !gameOver}
                            animationDuration={160}
                            boardWidth={boardWidth}
                            customBoardStyle={{ borderRadius: "10px", overflow: "hidden" }}
                            customLightSquareStyle={{ backgroundColor: theme.light }}
                            customDarkSquareStyle={{ backgroundColor: theme.dark }}
                        />
                    </div>
                    <div
                        className={`${styles.clockCard} ${turn === "w" && started ? styles.clockActive : ""}`}
                    >
                        <span className={styles.playerDotLight} />
                        <div>
                            <strong>White</strong>
                            <small>Local player</small>
                        </div>
                        <time>{formatTime(whiteTime)}</time>
                    </div>
                    <div className={styles.playActions}>
                        <button
                            className={styles.secondaryButton}
                            onClick={undo}
                            disabled={history.length === 0}
                        >
                            ↶ Undo
                        </button>
                        <button
                            className={styles.secondaryButton}
                            onClick={() => setFlipped(value => !value)}
                        >
                            ⇅ Flip board
                        </button>
                        <button
                            className={styles.secondaryButton}
                            onClick={toggleClock}
                            disabled={gameOver}
                        >
                            {started ? "Ⅱ Pause clock" : "▶ Start / resume clock"}
                        </button>
                        <button className={styles.primaryButton} onClick={restart}>
                            New game
                        </button>
                    </div>
                </section>
                <aside className={styles.trainingSidebar}>
                    <div className={styles.sectionCard}>
                        <span className={styles.eyebrow}>GAME STATUS</span>
                        <h3>{message}</h3>
                        <p className={styles.mutedText}>
                            Moves are validated locally with the chess rules engine. Castling, en
                            passant, promotion and checkmate are supported.
                        </p>
                        <div className={styles.miniStatRow}>
                            <span>Turn</span>
                            <strong>{turn === "w" ? "White" : "Black"}</strong>
                        </div>
                        <div className={styles.miniStatRow}>
                            <span>Moves played</span>
                            <strong>{history.length}</strong>
                        </div>
                        <div className={styles.miniStatRow}>
                            <span>Position</span>
                            <strong>
                                {game.isCheck()
                                    ? "Check"
                                    : game.isGameOver()
                                      ? "Game over"
                                      : "In play"}
                            </strong>
                        </div>
                    </div>
                    <div className={styles.sectionCard}>
                        <div className={styles.sectionHeading}>
                            <div>
                                <span className={styles.eyebrow}>MOVE HISTORY</span>
                                <h2>Score sheet</h2>
                            </div>
                        </div>
                        <div className={styles.moveHistory}>
                            {movePairs.length === 0 ? (
                                <p className={styles.mutedText}>
                                    Moves will appear here once the game begins.
                                </p>
                            ) : (
                                movePairs.map((pair, index) => (
                                    <div className={styles.movePair} key={index}>
                                        <span>{index + 1}.</span>
                                        <strong>{pair[0]}</strong>
                                        <strong>{pair[1] || "…"}</strong>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                    <div className={styles.sectionCard}>
                        <span className={styles.eyebrow}>TIME CONTROL</span>
                        <div className={styles.timeOptions}>
                            {[3, 5, 10, 15].map(value => (
                                <button
                                    key={value}
                                    className={
                                        minutes === value
                                            ? styles.timeOptionActive
                                            : styles.timeOption
                                    }
                                    onClick={() => {
                                        setMinutes(value);
                                        setWhiteTime(value * 60);
                                        setBlackTime(value * 60);
                                        setStarted(false);
                                    }}
                                >
                                    {value} min
                                </button>
                            ))}
                        </div>
                        <p className={styles.libraryNote}>
                            Changing the time control resets both clocks. Increment is currently 0
                            seconds.
                        </p>
                    </div>
                    <div className={styles.sectionCard}>
                        <span className={styles.eyebrow}>BOARD APPEARANCE</span>
                        <div className={styles.themeRow}>
                            <strong>{theme.label}</strong>
                            <BoardThemePicker selected={themeKey} onChange={setThemeKey} />
                        </div>
                    </div>
                    {gameOver && (
                        <button className={styles.primaryButton} onClick={restart}>
                            Play again
                        </button>
                    )}
                </aside>
            </div>
            <div className={styles.privacyNote}>
                Local hot-seat play. Start the clock before the first move to use timed play. For
                remote games, use invite-only online rooms; public matchmaking and account-linked
                games are not included.
            </div>
        </div>
    );
}

type OnlineRoomMove = {
    from: string;
    to: string;
    san: string;
    color: "w" | "b";
    createdAt: string;
};

type OnlineRoom = {
    roomId: string;
    fen: string;
    status: "waiting" | "active" | "finished";
    turn: "w" | "b";
    seat: "w" | "b";
    winner: "w" | "b" | "draw" | null;
    whiteName: string;
    blackName: string | null;
    moves: OnlineRoomMove[];
    expiresAt: string;
};

type CreatedOnlineRoom = {
    token: string;
    inviteCode: string;
    seat: "w";
    room: OnlineRoom;
};
type JoinedOnlineRoom = { token: string; seat: "b"; room: OnlineRoom };
const ROOM_TOKEN_PREFIX = "knightlab.onlineRoomToken.";

function readRoomToken(roomId: string) {
    try {
        return sessionStorage.getItem(`${ROOM_TOKEN_PREFIX}${roomId}`);
    } catch {
        return null;
    }
}

function writeRoomToken(roomId: string, token: string) {
    try {
        sessionStorage.setItem(`${ROOM_TOKEN_PREFIX}${roomId}`, token);
    } catch {
        /* The room remains usable in this tab until it is refreshed. */
    }
}

async function roomRequest<T>(
    url: string,
    token?: string | null,
    init: RequestInit = {},
): Promise<T> {
    const headers = new Headers(init.headers);
    if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    if (token) headers.set("X-Chess-Room-Token", token);

    const response = await fetch(url, {
        ...init,
        headers,
        cache: "no-store",
        credentials: "same-origin",
    });
    if (!response.ok) {
        const message =
            response.status === 404
                ? "This room could not be found. It may have expired."
                : response.status === 401
                  ? "This browser tab is not holding a player seat for this room. Open the original invite link."
                  : response.status === 403
                    ? "The invitation code is invalid. Ask the room owner for a new link."
                    : response.status === 409
                      ? "This room is full or the requested move is no longer valid. Refresh the board and try again."
                      : response.status === 413
                        ? "The room request was unexpectedly large. Refresh the page; if this repeats, report the request URL from the Network tab."
                        : `The room service returned an error (${response.status}).`;
        throw new Error(message);
    }
    return response.json() as Promise<T>;
}

function OnlinePlayPage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const roomId = searchParams.get("room");
    const inviteCode = searchParams.get("invite");
    const boardWidth = useResponsiveBoardWidth(560);
    const { theme } = useLocalBoardTheme();
    const [room, setRoom] = useState<OnlineRoom | null>(null);
    const [playerToken, setPlayerToken] = useState<string | null>(null);
    const [playerName, setPlayerName] = useState("Player");
    const [phase, setPhase] = useState<"idle" | "connecting" | "ready" | "busy">("idle");
    const [error, setError] = useState("");
    const [flipped, setFlipped] = useState(false);
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (!roomId) {
            setRoom(null);
            setPlayerToken(null);
            setPhase("idle");
            setError("");
            return;
        }

        let cancelled = false;
        setPhase("connecting");
        setError("");

        async function connectRoom() {
            const savedToken = readRoomToken(roomId!);
            if (savedToken) {
                try {
                    const view = await roomRequest<OnlineRoom>(`/api/rooms/${roomId}`, savedToken);
                    if (cancelled) return;
                    setPlayerToken(savedToken);
                    setRoom(view);
                    setPhase("ready");
                    return;
                } catch (savedTokenError) {
                    if (!inviteCode) throw savedTokenError;
                }
            }

            if (!inviteCode) {
                throw new Error("Open the complete invitation link to join this room.");
            }

            // New opponents confirm their display name before claiming the open seat.
            if (!cancelled) {
                setRoom(null);
                setPlayerToken(null);
                setPhase("idle");
            }
        }

        connectRoom().catch(reason => {
            if (cancelled) return;
            setError(reason instanceof Error ? reason.message : "Unable to join this room.");
            setPhase("idle");
        });

        return () => {
            cancelled = true;
        };
    }, [roomId, inviteCode]);

    useEffect(() => {
        if (!roomId || !playerToken) return;
        let cancelled = false;
        let polling = false;

        async function refreshRoom() {
            if (polling) return;
            polling = true;
            try {
                const view = await roomRequest<OnlineRoom>(`/api/rooms/${roomId}`, playerToken);
                if (!cancelled) {
                    setRoom(view);
                    setError("");
                    setPhase(current => (current === "busy" ? current : "ready"));
                }
            } catch (reason) {
                if (!cancelled)
                    setError(reason instanceof Error ? reason.message : "Connection interrupted.");
            } finally {
                polling = false;
            }
        }

        void refreshRoom();
        const interval = window.setInterval(() => {
            void refreshRoom();
        }, 2200);
        return () => {
            cancelled = true;
            window.clearInterval(interval);
        };
    }, [roomId, playerToken]);

    async function joinRoom() {
        if (!roomId || !inviteCode) return;
        setPhase("busy");
        setError("");
        try {
            const joined = await roomRequest<JoinedOnlineRoom>(`/api/rooms/${roomId}/join`, null, {
                method: "POST",
                body: JSON.stringify({
                    inviteCode,
                    name: playerName.trim() || "Black",
                }),
            });
            writeRoomToken(roomId, joined.token);
            setPlayerToken(joined.token);
            setRoom(joined.room);
            setPhase("ready");
        } catch (reason) {
            setError(reason instanceof Error ? reason.message : "Unable to join this room.");
            setPhase("idle");
        }
    }

    async function createRoom() {
        setPhase("busy");
        setError("");
        try {
            const created = await roomRequest<CreatedOnlineRoom>("/api/rooms", null, {
                method: "POST",
                body: JSON.stringify({ name: playerName.trim() || "White" }),
            });
            writeRoomToken(created.room.roomId, created.token);
            setPlayerToken(created.token);
            setRoom(created.room);
            setSearchParams({
                room: created.room.roomId,
                invite: created.inviteCode,
            });
            setPhase("ready");
        } catch (reason) {
            setError(reason instanceof Error ? reason.message : "Unable to create a room.");
            setPhase("idle");
        }
    }

    function handleOnlineDrop(from: string, to: string) {
        if (
            !room ||
            !playerToken ||
            phase === "busy" ||
            room.status !== "active" ||
            room.turn !== room.seat
        )
            return false;
        setPhase("busy");
        setError("");
        void roomRequest<OnlineRoom>(`/api/rooms/${room.roomId}/moves`, playerToken, {
            method: "POST",
            body: JSON.stringify({ from, to, promotion: "q" }),
        })
            .then(updated => {
                setRoom(updated);
                setPhase("ready");
            })
            .catch(reason => {
                setError(reason instanceof Error ? reason.message : "Move could not be submitted.");
                setPhase("ready");
            });
        return false;
    }

    async function resign() {
        if (!room || !playerToken) return;
        setPhase("busy");
        try {
            const updated = await roomRequest<OnlineRoom>(
                `/api/rooms/${room.roomId}/resign`,
                playerToken,
                { method: "POST" },
            );
            setRoom(updated);
            setPhase("ready");
        } catch (reason) {
            setError(reason instanceof Error ? reason.message : "Unable to resign.");
            setPhase("ready");
        }
    }

    async function copyInvite() {
        if (!roomId || !inviteCode) return;
        const url = `${window.location.origin}/online?room=${encodeURIComponent(roomId)}&invite=${encodeURIComponent(inviteCode)}`;
        try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1800);
        } catch {
            setError(
                "Clipboard access was blocked. Copy the invitation URL from your browser address bar.",
            );
        }
    }

    function leaveRoom() {
        setRoom(null);
        setPlayerToken(null);
        setSearchParams({});
        setPhase("idle");
        setError("");
    }

    const canMove =
        !!room && room.status === "active" && room.turn === room.seat && phase !== "busy";
    const movePairs: string[][] = [];
    for (let index = 0; index < (room?.moves.length || 0); index += 2) {
        movePairs.push([room!.moves[index].san, room!.moves[index + 1]?.san || ""]);
    }
    const statusText =
        room?.status === "waiting"
            ? "Waiting for your opponent"
            : room?.status === "finished"
              ? room.winner === "draw"
                  ? "Game drawn"
                  : room.winner === room.seat
                    ? "You won"
                    : "You resigned or lost"
              : room?.turn === room?.seat
                ? "Your move"
                : "Opponent to move";
    const inviteUrl =
        roomId && inviteCode
            ? `${window.location.origin}/online?room=${encodeURIComponent(roomId)}&invite=${encodeURIComponent(inviteCode)}`
            : "";

    return (
        <div className={styles.page}>
            <PageHeader
                eyebrow="ONLINE CHESS"
                title="A worthy opponent is one link away."
                description="Create a private invite room and play a legal game with someone remotely. Moves are validated on the server and synced between both players."
                action={<span className={styles.subtlePill}>INVITE-ONLY ROOMS</span>}
            />

            {!roomId ? (
                <section className={styles.onlineLobby}>
                    <div className={styles.onlineLobbyCopy}>
                        <span className={styles.eyebrow}>YOUR NEXT GAME</span>
                        <h2>
                            Challenge a friend.
                            <br />
                            <em>Play from anywhere.</em>
                        </h2>
                        <p>
                            Create a private room, share the invite link and play White against
                            Black. No account is required for this first release.
                        </p>
                        <label className={styles.onlineNameField}>
                            <span>YOUR DISPLAY NAME</span>
                            <input
                                value={playerName}
                                onChange={event => setPlayerName(event.target.value.slice(0, 24))}
                                maxLength={24}
                                placeholder="Enter a name"
                            />
                        </label>
                        <button
                            className={styles.primaryButton}
                            onClick={() => void createRoom()}
                            disabled={phase === "busy"}
                        >
                            {phase === "busy" ? "Creating room…" : "Create private room ↗"}
                        </button>
                        {error && <p className={styles.onlineError}>{error}</p>}
                    </div>
                    <div className={styles.onlineLobbyVisual} aria-hidden="true">
                        <span>♞</span>
                        <span>♟</span>
                        <small>WHITE VS BLACK</small>
                    </div>
                </section>
            ) : !room && inviteCode ? (
                <section className={styles.onlineJoinCard}>
                    <span className={styles.eyebrow}>PRIVATE GAME INVITATION</span>
                    <h2>You're one move away.</h2>
                    <p>
                        This invite gives you the Black seat in a private game. Choose the name your
                        opponent will see, then join the room.
                    </p>
                    <label className={styles.onlineNameField}>
                        <span>YOUR DISPLAY NAME</span>
                        <input
                            value={playerName}
                            onChange={event => setPlayerName(event.target.value.slice(0, 24))}
                            maxLength={24}
                            placeholder="Enter a name"
                        />
                    </label>
                    <button
                        className={styles.primaryButton}
                        onClick={() => void joinRoom()}
                        disabled={phase === "busy"}
                    >
                        {phase === "busy" ? "Joining room…" : "Join private game ↗"}
                    </button>
                    {error && <p className={styles.onlineError}>{error}</p>}
                </section>
            ) : !room ? (
                <section className={styles.onlineJoinCard}>
                    <span className={styles.eyebrow}>ROOM ACCESS</span>
                    <h2>Player seat not found.</h2>
                    <p>
                        {error ||
                            "Open the complete private invitation link on the same browser tab that claimed your seat."}
                    </p>
                    <Link className={styles.secondaryButton} to="/online">
                        Back to online lobby
                    </Link>
                </section>
            ) : (
                <div className={styles.onlineLayout}>
                    <section className={styles.boardCard}>
                        <div className={styles.onlineBoardHeader}>
                            <div>
                                <span className={styles.eyebrow}>
                                    ROOM {roomId.slice(-8).toUpperCase()}
                                </span>
                                <h2>{statusText}</h2>
                            </div>
                            <span
                                className={`${styles.onlineState} ${room?.status === "active" ? styles.onlineStateLive : ""}`}
                            >
                                {room?.status === "active"
                                    ? "LIVE"
                                    : room?.status?.toUpperCase() || "CONNECTING"}
                            </span>
                        </div>
                        {room ? (
                            <>
                                <div
                                    className={`${styles.onlinePlayer} ${room.turn === "b" && room.status === "active" ? styles.onlinePlayerActive : ""}`}
                                >
                                    <span className={styles.playerDotDark} />
                                    <div>
                                        <strong>{room.blackName || "Opponent"}</strong>
                                        <small>Black pieces</small>
                                    </div>
                                    <span>{room.seat === "b" ? "YOU" : "OPPONENT"}</span>
                                </div>
                                <div className={styles.trainingBoard}>
                                    <Chessboard
                                        position={room.fen}
                                        boardOrientation={
                                            flipped
                                                ? room.seat === "w"
                                                    ? "black"
                                                    : "white"
                                                : room.seat === "w"
                                                  ? "white"
                                                  : "black"
                                        }
                                        onPieceDrop={handleOnlineDrop}
                                        arePiecesDraggable={canMove}
                                        animationDuration={160}
                                        boardWidth={boardWidth}
                                        customBoardStyle={{
                                            borderRadius: "10px",
                                            overflow: "hidden",
                                        }}
                                        customLightSquareStyle={{ backgroundColor: theme.light }}
                                        customDarkSquareStyle={{ backgroundColor: theme.dark }}
                                    />
                                </div>
                                <div
                                    className={`${styles.onlinePlayer} ${room.turn === "w" && room.status === "active" ? styles.onlinePlayerActive : ""}`}
                                >
                                    <span className={styles.playerDotLight} />
                                    <div>
                                        <strong>{room.whiteName}</strong>
                                        <small>White pieces</small>
                                    </div>
                                    <span>{room.seat === "w" ? "YOU" : "OPPONENT"}</span>
                                </div>
                                <div className={styles.onlineActionRow}>
                                    <button
                                        className={styles.secondaryButton}
                                        onClick={() => setFlipped(value => !value)}
                                    >
                                        ⇅ Flip board
                                    </button>
                                    {room.status === "active" && (
                                        <button
                                            className={styles.dangerButton}
                                            onClick={() => void resign()}
                                            disabled={phase === "busy"}
                                        >
                                            Resign
                                        </button>
                                    )}
                                    <button className={styles.secondaryButton} onClick={leaveRoom}>
                                        Leave room
                                    </button>
                                </div>
                            </>
                        ) : null}
                        {error && <p className={styles.onlineError}>{error}</p>}
                    </section>
                    <aside className={styles.trainingSidebar}>
                        {inviteUrl && (
                            <div className={styles.sectionCard}>
                                <span className={styles.eyebrow}>PRIVATE INVITE</span>
                                <h3>Bring your opponent in</h3>
                                <p className={styles.mutedText}>
                                    Anyone with this private link can claim the open Black seat.
                                    Once occupied, the room cannot be joined by a third player.
                                </p>
                                <button
                                    className={styles.primaryButton}
                                    onClick={() => void copyInvite()}
                                >
                                    {copied ? "Invite link copied ✓" : "Copy invite link ↗"}
                                </button>
                            </div>
                        )}
                        <div className={styles.sectionCard}>
                            <span className={styles.eyebrow}>GAME STATUS</span>
                            <h3>{statusText}</h3>
                            <p className={styles.mutedText}>
                                {room?.status === "waiting"
                                    ? "Your opponent can join using the private invitation link."
                                    : room?.status === "finished"
                                      ? room.winner === "draw"
                                          ? "The game ended in a draw."
                                          : `${room.winner === room.seat ? "Congratulations — you won." : "The game is over."}`
                                      : canMove
                                        ? "It is your turn. Make a move on the board."
                                        : "Waiting for the other player. The board will update automatically."}
                            </p>
                            <div className={styles.miniStatRow}>
                                <span>Moves played</span>
                                <strong>{room?.moves.length || 0}</strong>
                            </div>
                            <div className={styles.miniStatRow}>
                                <span>Your colour</span>
                                <strong>
                                    {room?.seat === "w"
                                        ? "White"
                                        : room?.seat === "b"
                                          ? "Black"
                                          : "—"}
                                </strong>
                            </div>
                            <div className={styles.miniStatRow}>
                                <span>Room expires</span>
                                <strong>
                                    {room ? new Date(room.expiresAt).toLocaleString() : "—"}
                                </strong>
                            </div>
                        </div>
                        <div className={styles.sectionCard}>
                            <div className={styles.sectionHeading}>
                                <div>
                                    <span className={styles.eyebrow}>MOVE HISTORY</span>
                                    <h2>Score sheet</h2>
                                </div>
                            </div>
                            <div className={styles.moveHistory}>
                                {movePairs.length === 0 ? (
                                    <p className={styles.mutedText}>
                                        Moves appear here once the game starts.
                                    </p>
                                ) : (
                                    movePairs.map((pair, index) => (
                                        <div className={styles.movePair} key={index}>
                                            <span>{index + 1}.</span>
                                            <strong>{pair[0]}</strong>
                                            <strong>{pair[1] || "…"}</strong>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </aside>
                </div>
            )}
            <div className={styles.privacyNote}>
                Online rooms are private by unguessable invitation link, expire after 24 hours and
                use server-side legal move validation. This release is untimed and does not include
                matchmaking, accounts, chat or tournaments. Keep your player tab open while the game
                is active.
            </div>
        </div>
    );
}

function HubApp() {
    return (
        <BrowserRouter>
            <PageWrapper contentClassName={styles.content}>
                <Routes>
                    <Route path="/dashboard" element={<DashboardPage />} />
                    <Route path="/training" element={<TrainingPage />} />
                    <Route path="/openings" element={<OpeningsPage />} />
                    <Route path="/progress" element={<ProgressPage />} />
                    <Route path="/play" element={<PlayPage />} />
                    <Route path="/online" element={<OnlinePlayPage />} />
                    <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </Routes>
            </PageWrapper>
        </BrowserRouter>
    );
}

const root = ReactDOM.createRoot(document.querySelector(".root")!);
root.render(<HubApp />);
