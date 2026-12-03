# Quick Drop deployment (L1 only)
Status: development branch; not yet deployed or production-tested.
Quota: 5,000,000,000 bytes including pending uploads; 2,000,000,000 bytes/file; 500 files; seven days after completion. Keep the other planned 5 GB of R2 Standard free allowance for future development; account-wide actual consumption must be checked.
 
## Cloudflare setup (account owner)
1. Enable R2; create private Standard bucket `lf-quick-drop`. Do not enable r2.dev or a public custom domain.
2. Set lifecycle expiration to 7 days for all objects and abort incomplete multipart uploads after 7 days. The coordinator additionally sweeps expired records hourly. Only this worker may write the dedicated bucket.
3. From the repository checkout: `cd quick-drop && npx wrangler deploy`. The config creates the SQLite Durable Object and binds the R2 bucket. Confirm Workers/Durable Objects plan and usage.
4. Copy the deployed HTTPS Worker URL. In index.html before lf-quick-drop.js, set `window.LF_QUICK_DROP_ENDPOINT = 'https://YOUR-WORKER.workers.dev';` in a script. Do not put credentials in the browser. Until configured the dialog fails closed.
5. Validate the preview and both LF entry points, then merge only after acceptance. The existing Firebase API key is a public project identifier, not a secret; role checking uses Firebase Auth and Firestore own-document access. Viewer is read-only, other authorized LF members can upload/delete; this is a shared family space. Downloads use a two-minute bearer ticket; do not share these links.
 
## Acceptance
- Existing Notes/Photo and Family layout remain intact; popup closes on tab switch and sign-out.
- Unauthorized token rejected; viewer cannot mutate; disabled member rejected; no public bucket access.
- Upload/download identical bytes on mobile/desktop; multiple files, 2 GB multipart, concurrent quota reservation; cancellation and interrupted upload; deletion and lifecycle expiration.
- Run `node --check` for the three JS files (worker as ESM via stdin). Run existing LF regression suite; manual Android/iOS checks required.
- Known limits: interrupted uploads may reserve capacity until expiration; first version does not resume across browser restarts. No production deployment or live R2 test has been performed.
