import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useShallow } from "zustand/react/shallow";

import useAnalysisGameStore from "../stores/AnalysisGameStore";
import useAnalysisBoardStore from "../stores/AnalysisBoardStore";
import useRealtimeEngineStore from "../stores/RealtimeEngineStore";
import { getArchivedGame } from "@/lib/gameArchive";
import parseFenString from "@/lib/games/fen";
import parseStateTree from "shared/lib/stateTree/parse";

function useGameLoader() {
    const [ searchParams ] = useSearchParams();

    const { setAnalysisGame, setGameAnalysisOpen } = useAnalysisGameStore(
        useShallow(state => ({
            setAnalysisGame: state.setAnalysisGame,
            setGameAnalysisOpen: state.setGameAnalysisOpen
        }))
    );

    const setCurrentStateTreeNode = useAnalysisBoardStore(
        state => state.setCurrentStateTreeNode
    );

    const setDisplayedEngineLines = useRealtimeEngineStore(
        state => state.setDisplayedEngineLines
    );

    async function loadGame() {
        const gameId = searchParams.get("game");
        const fen = searchParams.get("fen");

        if (fen) {
            try {
                const imported = parseFenString(fen);
                const game = { ...imported, stateTree: parseStateTree(imported) };
                setGameAnalysisOpen(true);
                setAnalysisGame(game);
                setCurrentStateTreeNode(game.stateTree);
                setDisplayedEngineLines(game.stateTree.state.engineLines);
            } catch (error) {
                console.error("Unable to load FEN position", error);
            }
            return;
        }

        if (!gameId) return;

        const { game } = await getArchivedGame(gameId);
        if (!game) return;

        setGameAnalysisOpen(true);
        setAnalysisGame(game);
        setCurrentStateTreeNode(game.stateTree);
        setDisplayedEngineLines(game.stateTree.state.engineLines);
    }

    useEffect(() => {
        loadGame();
    }, []);
}

export default useGameLoader;