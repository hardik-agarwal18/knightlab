# KnightLab product guide

This guide describes the application areas currently present in this fork. It intentionally separates implemented local features from integrations that still need infrastructure.

## Dashboard

The dashboard links the core product areas and shows training totals from the current browser's local activity record. It includes a recent-attempt feed and clear empty states when there is no recorded activity. It does not claim to show an online rating.

## Analysis studio

The analysis studio is the upstream analysis experience with a new workspace header and navigation shortcuts. It supports the original game selector, PGN/FEN import workflow, analysis tree, move classification, Stockfish engine display, report graphs and archive loading.

A FEN supplied as the `fen` query parameter is parsed into a game and state tree. Example:

```text
/analysis?fen=rnbqkbnr%2Fpppppppp%2F8%2F8%2F8%2F8%2FPPPPPPPP%2FRNBQKBNR%20w%20KQkq%20-%200%201
```

The opening explorer uses this integration when the user chooses **Analyse position**.

## Tactical training

The first release ships with three sample positions. Users can drag a piece, see immediate right/wrong feedback, reveal a hint, reset a position or move to the next exercise. Legal moves are checked by `chess.js`.

Correct and incorrect attempts are recorded in local browser storage. The puzzle set is intentionally small and should be replaced or expanded with a reviewed puzzle corpus before being marketed as a full training library.

## Opening explorer

The explorer filters the position/name entries bundled in `shared/src/resources/openings.json`. Selecting an entry shows a board preview and FEN. The user can copy that FEN or open it in analysis.

The source dataset contains piece placements and names only. Generated FEN strings assume White to move with no castling or en-passant rights, so they are useful as board snapshots rather than authoritative game-state records. Confirm side-to-move and special rights before treating one as a complete historical position. The dataset does not provide move trees, database frequencies, win rates or opening recommendations.

## Progress

Training progress metrics are calculated from local practice attempts:

- Correct solutions and total attempts
- Accuracy percentage
- Number of days with practice activity
- Number of unique positions attempted
- A seven-day attempt-count chart

For signed-in users, Progress also reads the existing KnightLab archive API and shows saved-game totals, White/Black/draw result counts and the five most recent archived games. Anonymous users see a sign-in prompt instead. This is not an external chess-account integration: there is no Lichess/Chess.com rating sync, Elo estimate or imported-game trend analysis.

## Local play

Local play supports two players sharing one browser/device. `chess.js` validates moves; the screen provides a move list, undo, board orientation toggle and 3/5/10/15 minute clocks without increment. Start the clock manually before the first move; promotions currently default to a queen.

## Online play

Online play provides invite-only two-player rooms. One player creates a room as White and shares the generated private link; the first guest to use the link claims Black. The room service stores the current FEN and move list in MongoDB, validates each submitted move with `chess.js`, checks that the submitting seat owns the turn, and syncs the room to both clients by polling approximately every 2.2 seconds. Concurrent document updates are guarded by Mongoose optimistic concurrency. Rooms expire after 24 hours.

This first iteration is intentionally small: games are untimed, no account is required, and there is no public matchmaking, chat, spectators, tournaments, WebSocket transport or account-linked history. The invite link is a bearer invitation: anyone who obtains it can claim the open seat. The player token is stored in the tab's `sessionStorage`; keep the same browser tab/session open during the game. If the token is lost, the seat cannot currently be recovered automatically. The service has not been load-tested or independently security-audited.

The board palette chosen in the training or local-play workspace updates the existing `SettingsStore` board colours. Those colours are shared with the analysis board and the Settings page, and persist through the original settings storage key.

## Local storage

Training data uses:

```text
knightlab.localStats.v1
```

The data remains in the browser profile where it was created. Clearing site storage removes the local history. It is not currently part of the MongoDB account model.
