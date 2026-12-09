# LF Retro Arcade

Pac-Man and Brick Breaker use a shared viewport and scoreboard module. Portrait uses bottom controls; compact landscape uses a side control area; wide landscape shows a persistent Top 10. Pac-Man preserves square maze tiles; Brick Breaker reflows the physical world on resize and preserves destroyed bricks. Both have fullscreen controls, no home link, and local named Top 10 with optional cross-device sync.

Cloud activation: publish only the two new `lf_arcade_*_board` matches and `arcadeEntry` helper from firestore.rules into the current Firebase rules, after checking the live rules. Existing anonymous sign-in is reused. Without the live rules, the games show local Top 10 and queue scores. Client-submitted scores are not anti-cheat verified. Do not overwrite live rules blindly.

## Donkey Kong 大金剛 (2026-12-10)
Independent original arcade-style platform game: climb alternating ladders, jump rolling barrels, reach the rescue target, advance levels. Logical height stays stable; logical width adjusts from 350–800 units and preserves normalized horizontal positions on resize. Existing LFArcade v2 provides responsive portrait/landscape shell, fullscreen, local Top 10 and pending cloud sync. Game-specific touch controls use ≥44px targets. No in-game home button. Original vector icon and Canvas graphics; no ROM or copied artwork. Cabinet uses existing superuser transaction seed. Production cloud score sync requires the new isolated `lf_arcade_donkey_kong_board` match to be published after checking live Firebase rules; existing rules must not be overwritten blindly. Browser/device verification and cloud activation are separate from source submission. Engine smoke: `node games/donkey-kong/engine.test.cjs`.

## Shared Engines vendor pilot
- Canonical: [Arcade Engine v1](https://github.com/DX04L/shared-engines/tree/a6863b69bbed18afc61bcdd373c58e46f6eda4b1/engines/arcade). Local fixed-revision copy: games/shared/arcade; see SOURCE.json. LF adapter preserves previous storage keys, Firebase project, collection names and app identity. No database migration or rule modification.
- Pac-Man and Brick Breaker load the vendor locally, no runtime private-repo access. Legacy arcade-shared files remain for rollback. Game logic, icons, paths, app cabinet and existing Pinky Jump remain unchanged.
- Rollback base: 00af1766464eb4b10d849a9acd810fa6aa81c2a8. Candidate: browser/device and live cloud acceptance pending; do not treat pilot as production.

## Optional SuperGame mode (pilot)
Classic unchanged by default. Toggle on start/game over; mode stored in URL. Pac-Man generates connected larger mazes; Donkey Kong generates floors and extra ladders on wider screens; Pinky Jump expands camera and spawns obstacles to the visible frontier. Fixed levels preserve geometry during active play and adapt on the next level/new run. SuperGame scores are separate local boards until dedicated Firebase rules are approved. Pinky Jump retains classic motion/manual cloud ranking and does not submit SuperGame to it. No main deployment yet.
