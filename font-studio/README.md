# Font Studio · LF adapter

The cabinet entry runs inside LF's existing app shell. Only a signed-in superuser's existing seed transaction persists new cabinet entries. This does not edit a personal layout.

The canonical Python implementation is DX04L/shared-engines utilities/font-studio, PR 19. Rebuild the deployable archives and fonts using Python 3.12 with fonttools 4.61.1. Run prepare-data.sh in that project using an empty temporary directory first. Then from this folder run:

    python package_engine.py /path/shared-engines /usr/share/fonts/opentype/noto /path/temp/package

- Noto Sans CJK TC and Serif CJK TC, © Adobe, Debian fonts-noto-cjk 1:20240730+repack1-1, face 3, subset for this app under SIL OFL 1.1 (OFL.txt).
- Make Me a Hanzi via hanzi-writer-data 2.0.1, © Arphic Technology, median coordinate subset under ARPHICPL.TXT. See NOTICE.txt in guides.zip.
- Tesseract.js 6.0.1 with tesseract.js-core 6.0.0 and tessdata_fast 4.1.0 chi_tra (Apache 2.0, TESSERACT-LICENSE.txt).
- Pyodide 0.29.3 from jsDelivr. This requires network access for runtime assets. The photo and TTF stay in the browser. Prefer desktop for large sets. The worker is stopped after use or cancellation.

Run node --test tests/font-studio.test.cjs from the LF root. For a manual check open font-studio/ over HTTP, select a clean sample, verify text, download and inspect the font. Check the same path via open.html with and without layout=app.

## Photo Input v1 candidate
Multiple photos can be added by file chooser, drop or paste; camera opens crop editor. Pick the active thumbnail for OCR and generation; each image keeps its own text while unchanged. The existing engine still generates from a single sample, not from a combined batch. Photos stay local. Crop and photo picker remain browser/device acceptance pending. Run `node --test tests/font-studio-photo-input.test.cjs tests/font-studio.test.cjs`.

Shared source revision: `e0bc776346cfa45ef4aa50f0884cf1132c6e7e59`, blob `49a354a03508cf8c1d9b3f800fb04e37157e5c1a`.

2026-12-13 built-in JS runtime: exact shared/LF blob parity, syntax, crop geometry/type validation, and simulated DOM multi-select, source menu, drop/paste, text field protection, thumbnail selection, camera auto-crop, apply/cancel, disabled guard, removal and resource cleanup passed. Real browser, camera hardware, PWA, full OCR/font generation and production deployment not verified; GitHub checkout blocked by container DNS. GitHub Actions not relied on.
