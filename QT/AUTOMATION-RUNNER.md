# QT autonomous runner — local-first candidate

**Primary path: [Windows Local Runner](windows/README.md).** The Cloud Run procedure retained below is a future opt-in fallback. Do not create cloud resources or enable billing for the QT pilot.

## Archived cloud fallback (not activated)
Canonical engine: DX04L/shared-engines@a1da2478f6ebe7e13f471bfddf4b2ff4cd824a22 / engines/automation/runner.py (vendored byte-for-byte).
Existing QT sources, schema and seven-published-entry retention remain authoritative. UI date fix independent of runner activation.

## Prepare (authorized Cloud Shell; billing approval required)
Use the existing Firebase project linfamily-31cb6; confirm identity and billing first. Region asia-east1 is proposed, confirm supported/quota. Enable Cloud Run, Cloud Build, Artifact Registry, Secret Manager, Cloud Scheduler APIs. Create dedicated runtime service account qt-runtime and scheduler service account qt-scheduler. Runtime needs Firestore data read/write (roles/datastore.user, project-wide scope; acknowledge scope and use a dedicated service account), and secret accessor ONLY on GEMINI_API_KEY secret. No downloadable Firebase service-account JSON or GitHub token required. Add Gemini key directly in Secret Manager, not source, logs or shell history. Scheduler gets roles/run.invoker only on this job. Grant deployer required Cloud Build/Run and service account user roles; never grant public invoke.

From this repo's QT directory (review source and immutable revision; no GitHub Actions):
```sh
PROJECT=linfamily-31cb6
REGION=asia-east1
gcloud run jobs deploy daily-qt --source . --project="$PROJECT" --region="$REGION" \
  --service-account="qt-runtime@$PROJECT.iam.gserviceaccount.com" \
  --set-env-vars="QT_FIREBASE_PROJECT=$PROJECT" --set-secrets=GEMINI_API_KEY=GEMINI_API_KEY:latest \
  --tasks=1 --parallelism=1 --cpu=1 --memory=512Mi --task-timeout=30m --max-retries=0
gcloud run jobs add-iam-policy-binding daily-qt --project="$PROJECT" --region="$REGION" \
  --member="serviceAccount:qt-scheduler@$PROJECT.iam.gserviceaccount.com" --role=roles/run.invoker
```
Build uses Cloud Build, not GitHub Actions. Cost is not guaranteed zero; review billing, alerts and limits before activating. No schedule yet. Manual trigger is Cloud Run console / gcloud run jobs execute daily-qt --wait. Verify logs and Firestore with no unrelated writes. Raw child output intentionally suppressed; structured steps report status and exit codes.

## Cutover gates (operator only)
1. Confirm no legacy GitHub execution is in flight. Pause old schedule during controlled live write test; restore on failure. Cloud lease protects concurrent cloud runs only, not legacy GitHub executions.
2. Manually run once and confirm correct Taiwan date, correct actual source/scripture, adult and child content, seven published entries and optional next-day prefetch. Verify LF/DX and manual recovery; confirm costs.
3. Create Scheduler only after acceptance; use a single schedule (hourly at :07 Taiwan, including midnight; no retries because next hour retries), OAuth rather than public endpoint:
```sh
gcloud scheduler jobs create http daily-qt --project="$PROJECT" --location="$REGION" \
  --schedule='7 * * * *' --time-zone=Asia/Taipei --http-method=POST \
  --uri="https://run.googleapis.com/v2/projects/$PROJECT/locations/$REGION/jobs/daily-qt:run" \
  --oauth-service-account-email="qt-scheduler@$PROJECT.iam.gserviceaccount.com" \
  --oauth-token-scope=https://www.googleapis.com/auth/cloud-platform
```
4. Check actual scheduled execution, then keep GitHub workflow disabled. Existing web Superuser retry still calls GitHub; do not claim full cutover until independently authenticated manual repair replaces it. Cloud Console manual execute is the interim independent admin path. For rollback pause Scheduler and wait for active cloud executions to stop, then reenable old workflow.
5. Later: monitoring registry, richer sanitized diagnostics, authenticated app manual trigger, notification, Second Brain UI. No credentials, billing changes, deployment, scheduler or live DB writes performed by this PR.
