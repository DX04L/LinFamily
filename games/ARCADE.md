# LF Retro Arcade

Pac-Man and Brick Breaker use a shared viewport and scoreboard module. Portrait uses bottom controls; compact landscape uses a side control area; wide landscape shows a persistent Top 10. Pac-Man preserves square maze tiles; Brick Breaker reflows the physical world on resize and preserves destroyed bricks. Both have fullscreen controls, no home link, and local named Top 10 with optional cross-device sync.

Cloud activation: publish only the two new `lf_arcade_*_board` matches and `arcadeEntry` helper from firestore.rules into the current Firebase rules, after checking the live rules. Existing anonymous sign-in is reused. Without the live rules, the games show local Top 10 and queue scores. Client-submitted scores are not anti-cheat verified. Do not overwrite live rules blindly.
