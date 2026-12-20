# ☕ Contributing

If you'd like to contribute to the KnightLab platform, you can get started by reading this guide. Thank you for considering a contribution!

## 🏰 The State of KnightLab

KnightLab is an independent, product-focused fork of WintrChess. The existing Stockfish-based analysis experience remains the core, with a workspace dashboard, tactical training, an opening-position explorer, progress reporting, local play and invite-only online rooms added around it.

Useful next contributions include:

- Expand the sample tactical exercises into a reviewed, tagged puzzle corpus with difficulty and solution validation.
- Add opening move trees, searchable repertoire lines and properly sourced position statistics.
- Add stage-specific performance summaries for opening, middlegame and endgame phases.
- Add account-backed practice history and optional importers for external chess game archives.
- Add timed online games, reconnection/recovery, presence and WebSocket transport before considering matchmaking.
- Improve accessibility, mobile board controls, keyboard navigation and piece themes.
- Add automated tests for chess-room authorization, concurrent moves, expiry and game-result handling.

Please keep feature claims aligned with the datasets and integrations actually bundled. For example, the current opening file contains named piece-placement snapshots rather than a full opening database, and the online room system is invite-only rather than public matchmaking.

## 📋 Code Style

There is a particular coding style that I've used across this project that I would hope you can adhere to in your contributions. At the root of the project there is `eslint.config.js`, so you can use ESLint to help match code style. You can also have a look at other code in the project if you'd like :)

Some other weird things I got into the habit of:

```tsx
// Sorting imports

// External libraries first (react at top if applicable)
import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Chess } from "chess.js";

// Then imports from shared, and elsewhere in the same package
import { PieceColour } from "shared/constants/PieceColour";
import { archiveGame } from "@/lib/gameArchive";

// Then props for component & CSS modules
import AwesomeThingProps from "./AwesomeThingProps";
import * as styles from "./AwesomeThing.module.css";

// Then asset imports if you have any
import iconLogo from "@assets/img/logo.svg";

// Component should be normal function, not arrow function
function AwesomeThing({ children }: AwesomeThingProps) {
    return <img src={iconLogo} />;
}

// Component should be default export
export default AwesomeThing;
```

If you can, try not to use classes unless you absolutely have to - use functions and interfaces!

## 🎋 Opening a Pull Request

Pull request / commit names generally follow [conventional commits](https://www.conventionalcommits.org/en/v1.0.0/#summary):

```
<type of change>(<optional scope>): <present tense description>

feat(fe): add cool new feature
docs: add funny message
```

The scopes are `fe` (Frontend), `be` (Backend), and `sh` (Shared). You can omit the scope if multiple packages or root-level files are substantially changed.

If your changes deal in personal information, please make sure you describe what kind of data is collected, and what security considerations you've taken into account. This makes it easier to make any necessary amendments to the privacy policy thereafter.

Please be nice when discussing things in pull requests! 💙

## 🔐 Reporting security vulnerabilities

If you find a security vulnerability, do not publish exploit details in a public issue. Contact the repository maintainers privately through GitHub Security Advisories or the security contact configured by the project owner.
