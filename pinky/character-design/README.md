# Pinky-L Character Design

Independent 2D character-animation prototype; do not replace the production Pinky-L widget or assistant.

- Original reference: `pinky-l-character-design.png` (764 × 1024, original PNG; pending binary upload).
- Standalone demo: `pinky-l-character-lab.html` (self-contained texture atlas and SVG rig; pending upload).
- 20 eye modes; 6 modes each for left/right ear, left/right hand, tail and head. Independent controls, randomized combinations, floating motion, pointer tracking and playback controls.
- Runtime API: `window.PinkyL.set({eyes:'heart',handL:'wave',tailMode:'wag'})`, `random()`, `reset()`, `play()`, `pause()`, `state()`, `catalog`.
- Reference production implementation: `CLC-Darren/clc-dx04/shared/widgets/assist/assist-bubble.v1.js` (SVG eyes/ears/head over a character illustration). No production file changes.
- v0.1 uses raster cutouts and SVG reconstruction of concealed joints; not a 3D model. Emotional mapping and final joint artwork are future stages.
- Local browser checks: all 56 selectable modes, control events, no JavaScript errors, 390px viewport width. No live deployment verification.

Upload the two local deliverables into this directory without renaming; do not overwrite the existing Pinky-L implementation.
