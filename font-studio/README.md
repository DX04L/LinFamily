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

## v0.5 candidate (2026-12-13)
Development branch only. Reviewed OCR symbol boxes from up to 12 local photos, compare PSM 6/5/11, correct/exclude characters before fitting. Limit 160 candidates and four per character, retain single-image manual mode. No external image upload. Existing v0.4 backbone and topology guard retained. Candidate does not yet implement automatic deskew/border cleanup for whole pages, arbitrary manual box editing, full semantic stroke fitting, or additional licensed base fonts. PSM comparison is not proven vertical OCR accuracy. True handwritten and historical page OCR, complete Pyodide generation, 4,808/13,000 glyph exports, device and release smoke are outstanding.

Evidence: built-in V8 executed OCR symbol parsing, mode scoring, duplicate caps, review correction, syntax and DOM ID/worker-message contracts. Local Python with exact page_samples.py blob d66db85ea680d507dd133fb4a12169d3546e645b and copied existing normalization passed two synthetic Chinese page extraction, rejection (border, invalid box, blank crop), minimum sample count, duplicate cap and report wrapper tests; style fitter was stubbed for isolated tests, not end-to-end. GitHub checkout failed DNS in local container. No production switch until complete runtime acceptance.

## v0.5 further development evidence

## Implemented
Local horizontal + dedicated traditional vertical OCR (tessdata_fast 4.1.0 exact blob 94bc5dbd7fa25dd89ac9c5bd18f3fc6d8409aa0e), PSM 6/11 vs 5, conservative paper normalization, near-edge rule removal and small-angle deskew. Up to 12 local pages, bounded image memory, 160 reviewed glyph candidates, max four per character. Explicit character correction/exclusion, manual box insertion/editing including zero OCR results. Legacy manual mode retained. Stage-specific errors and exported page diagnostics. No photo upload.

Reviewed multi-page glyphs share existing style fitter and topology protection. Canonical geometric stroke families v2 compare against v1 with leave-character-out validation; v1 retained unless v2 improves. This is not complete semantic stroke extraction or demonstrated similarity to real calligraphy.

Optional OFL WenKai TC v1.530 candidate (Git blob badae37821982559892cd32082e139b248f8490a), runtime download only, verifies Git hash and falls back if unavailable; upstream license retained. Direct 15MB binary upload failed. Candidate selection requires target and symbol coverage plus four distinct supported samples; unsupported reviewed glyphs rejected with diagnostics. Composite symbol outlines decomposed. Extended scope skips WenKai. Other Kai/Li/Xing fonts remain to be licensed, obtained and verified.

## Actual evidence
- Native Python source copies hash-matched branch: font_studio.py 5e79027384f9f7de80ad6b957e119244af1c3cda, page_samples.py a254f2805f6fd542b5d27011a03db50a69f51b53, repertoire.py 335cf005caa2359ed84c8dcd9591ce9062c29425, stroke_family_v2.py ea071f3b44d8c96e17b6db22d74a61bee095af60, stroke_registration_v2.py 2f9d07546bfac0c19d9a127e5f3c630e9553a521, plus all unchanged Python dependencies. MOE exact hash 4ad3b98b47027625fe1fd199e82edb48b2c8b407.
- Actual native TTF generation on local Noto TC Sans/Serif TTC face 3, synthetic two-page 8 known samples, without full guide dataset: proof 135 CJK, MOE 4808, extended 13000, each generated/reopened/rendered with zero missing/invalid contours. Full native durations 54.41s and 143.01s in parallel. MOE: 1512 base fallback + 647 reduced; extended: 3965 fallback + 1844 reduced. Coverage does not demonstrate style quality. Legacy 8 sample/12 target TTF passed. Native proof used small temporary MOE fixture; full tests used exact MOE file. Local TTC is not byte-identical deployed subset; browser runtime untested. Reproducible smoke script added.
- Exact deployed font cmap parsed: Sans/Serif cover all three scopes plus 129 symbols incl. space; WenKai covers proof/4808 + symbols, extended misses 1420. Not proof of WenKai runtime.
- Exact vertical model native Tesseract tested: recognized vertical text with errors; low-resolution ancient screenshot crop unreliable. Real high-resolution original/ground truth absent. No private image or generated font committed.
- Built-in JS cleanup, deskew, box bounds, OCR ranking, reviewed labels, worker request and asset-error classification (mock Pyodide) passed. Native synthetic stroke classifications passed. No Actions relied upon.

## Remaining release gates
Actual browser Pyodide/WASM dependencies and optional WenKai download/output, full canonical guide data, genuine handwritten/ancient high-res pages with known labels, held-out style quality, real browser review/crop/cancel and device/download/install. Container DNS blocks GitHub/CDN checkout; Python sources manually copied and verified. Candidate PRs remain draft, main has advanced, reconcile before release. Do not claim complete semantic stroke learning or production readiness.

Canonical status: https://github.com/DX04L/shared-engines/blob/feature/font-studio-v05-samples/utilities/font-studio/V05-STATUS.md

## Candidate 5: independent-character learning and runtime integration (2026-12-13)
- Fixed repeated character bias in alignment fitting. Per-character median stroke observations and landmark fields count once per character; at least three distinct characters, not three repeated photos, must support a family. Validation excludes every occurrence of a held-out character and uses per-character median gains; up to ten sorted, evenly sampled distinct characters, independent of OCR ordering. Reports validation count, median gain and positive fraction. This is geometric alignment validation, not end-to-end semantic style quality.
- Native exact source alignment blob 19b6b4f1a9c9ba43c160dab9959db7786299619c matches both branches. Five new tests (synthetic masks and isolated holdout mocks) plus seven previous registration tests passed. Canonical test file: test_alignment_balance.py. Local Python v1 import was aliased to v2 for this isolated suite; real v1 and full generation not rerun.
- LF worker explicitly overlays alignment.py after engine archive unpack. Cache keys updated consistently in HTML, studio and worker to candidate5; no layout changes. Exact worker blob ebd9a6609b25b85792f8b61fed01406eb9629731 passed two built-in JS mock-runtime scenarios (successful module load and required asset missing); three cache keys verified. Reusable Node tests added at tests/font-studio-v05-worker.test.cjs. Actual Pyodide WASM still not exercised. Container CDN DNS failure reconfirmed.
- Compared both candidates against latest main; no changed-path overlap at comparison time (Shared Engines 30 commits behind, LF 21 behind). This is not a merge or cross-app integration test. Keep both draft; no main or deployment change. Full guide dataset, real held-out samples, full TTF exports with updated engine, additional licensed Kai/Li/Xing bases, browser/device validation remain open. Do not claim release readiness.

## Candidate 7: v1 fallback hardening and real digital-font holdout
- Reconstructed actual v1 source (original blob 310bf4a1ab8d63fb1a8ca96d049549d5ea82c113, replacing the previous local alias) and reproduced empty-skeleton IndexError and false acceptance of a truncated stroke. Applied the same guards as v2. Both branches contain v1 blob a725fcd324cb924dea3c78c0e6bc4b16ab3b6537. 15 native regression tests passed, including three new v1 tests. No Actions used.
- Added holdout_v05.py (exact tested blob bcbbb2be5ee422283fd607bf0cc715a988d2f8c5). Native actual shape_style, stroke_style, topology_guard, alignment and both registration modules were hash matched to repo. 32 training and 32 distinct held-out glyphs per comparison; forced base and reference from local Noto TC TTC face 3, no full canonical medians (0 supported training guides). This measures geometry, not full OCR, TTF export, font auto-selection, handwriting or calligraphic similarity.
- Sans Regular -> Sans Bold: mean pixel IoU 0.671150 -> 0.751216, mean skeleton distance 1.492812 -> 1.405840, 17 improved, 0 degraded, 15 base fallback, 10 reduced. Sans Regular -> Serif Regular: IoU 0.514285 -> 0.509031, distance 2.365516 -> 2.297958, 17 improved, 14 degraded, 1 fallback, 1 reduced. Both zero topology signature failures. Cross-style transfer remains unproven; skeleton metric alone is insufficient.
- Identity Serif Regular -> same face revealed needless redraw: IoU 1 -> 0.897204, 21 degraded. Added exact-neutral guard (no alignment, shear effectively zero, all width factors 1, absolute tolerance 1e-9), matched blob 0e4ff23043ddd2fc1c18659f1bb969d8fa32b2ad on both branches. Re-ran identity holdout: IoU 1 -> 1, zero degraded, zero topology failures; bold holdout unchanged. Strength 0 currently counts neutral preserved masks as fallback, not necessarily a failed transformation. This protects normalized masks, not lossless preservation of original vector outlines.
- Browser worker overlays both updated v1 and topology modules, cache version candidate7. Exact engine blob 45ea885d8ffd8807d558e7564f40bf88948d702a passed 4 mock-runtime scenarios (normal and each of alignment/v1/topology assets missing). No UI layout changes.
- Container DNS still blocks GitHub and Pyodide CDN; full guide data, actual updated TTF generation, browser runtime, additional licensed skeletons and real handwriting held-out quality still open. Do not merge/publish as completed.
