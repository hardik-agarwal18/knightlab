# Manual smoke-test checklist

Run these checks after installing dependencies, building the monorepo and starting MongoDB plus the server.

## Navigation and responsive layout

- [ ] Open `/dashboard` and verify the dashboard cards, navigation and recent-practice empty state render.
- [ ] Use the top navigation on desktop and the slide-out navigation on mobile to open each KnightLab workspace page.
- [ ] Resize to a narrow viewport and verify boards fit without horizontal overflow.

## Training

- [ ] Open `/training` and drag the rook from a1 to a8 in the first puzzle; it should be accepted as the solution.
- [ ] Use Reset and verify the puzzle returns to its initial FEN.
- [ ] Use the hint control and H shortcut; use R to reset and N to advance.
- [ ] Make a legal but incorrect move and verify the feedback explains that the attempt was not the target answer, locks the board and offers Reset.
- [ ] Reload the page and check the attempt appears on Dashboard and Progress.

## Opening explorer and analysis handoff

- [ ] Search for a familiar opening such as `Sicilian` or `London`.
- [ ] Select a result and verify that the board preview, opening name and FEN appear.
- [ ] Copy the FEN and verify it can be pasted into a text editor.
- [ ] Read the FEN caveat: these entries store piece placement only and generated FENs assume White to move with no castling/en-passant rights.
- [ ] Choose Analyse position; verify `/analysis?fen=...` opens the analysis app with the selected board position loaded.

## Progress

- [ ] Verify solved count, attempt count and accuracy match the training attempts recorded in the current browser.
- [ ] Verify the seven-day chart shows only days with recorded attempts.
- [ ] Sign in, save at least one analysed game to the archive, and verify Progress shows archive counts and recent-game links.
- [ ] Sign out and verify the archive area asks the user to sign in while local practice metrics remain visible.
- [ ] Clear the `knightlab.localStats.v1` localStorage key and verify the empty state returns.

## Local play

- [ ] Open `/play`, explicitly start a clock before the first move, and make a few legal moves for both sides.
- [ ] Let one clock reach zero and verify the other clock stops.
- [ ] Try an illegal move and verify it is rejected.
- [ ] Pause the clock and verify board moves are disabled; resume and verify play continues.
- [ ] Verify undo, board flip, new game and time control reset work.
- [ ] Verify checkmate/draw status appears when reached.

## Invite-only online play

- [ ] In Browser A, open `/online`, enter a display name and create a room.
- [ ] Copy the invite link and open it in a separate browser or private window (Browser B).
- [ ] Verify Browser B claims Black and both pages show an active room.
- [ ] Make a legal White move in Browser A and verify it appears in Browser B after polling; then make a legal Black move.
- [ ] Try moving when it is the opponent's turn and verify the board does not accept it.
- [ ] Attempt to open the same invite link in a third browser after Black has joined; verify the room refuses a third seat.
- [ ] Resign from one seat and verify the other player sees the game finish.
- [ ] Reload an active player tab and verify its `sessionStorage` token restores the same seat. Close the tab and note that recovery in a new session is not currently supported.
- [ ] Verify the invite code and seat tokens are not included in the public room response or persisted in plaintext in the `chessRooms` document.

## Existing application

- [ ] Open `/analysis`, import a PGN/FEN and verify the pre-existing engine analysis, move classifications and report still work.
- [ ] Open `/archive` with an authenticated account and verify archived games still load.
- [ ] Verify account, settings and news routes still load with the configured environment.

Public matchmaking, spectators, chat, tournaments, timed online clocks, account-synced progress and live opening statistics are not included and should not be checked as implemented features.
