"""Cloud Run / local QT entrypoint. Does not fetch code from GitHub."""
import os
import json
import sys
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
import firebase_admin
from firebase_admin import firestore, credentials
from automation_runner import emit, run_steps

def main():
    project = os.environ.get("QT_FIREBASE_PROJECT")
    if not project:
        raise RuntimeError("QT_FIREBASE_PROJECT is required")
    raw = os.environ.get("FIREBASE_SERVICE_ACCOUNT")
    if raw:
        identity = json.loads(raw)
        if identity.get("project_id") != project:
            raise RuntimeError("Service account project mismatch")
        firebase_admin.initialize_app(credentials.Certificate(identity), {"projectId": project})
    else:
        firebase_admin.initialize_app(options={"projectId": project})
    db = firestore.client()
    lease = db.collection("automation_leases").document("daily-qt")
    token = uuid.uuid4().hex
    @firestore.transactional
    def acquire(tx):
        now = datetime.now(timezone.utc)
        data = lease.get(transaction=tx).to_dict() or {}
        if data.get("expires_at", now) > now:
            return False
        tx.set(lease, {"owner": token, "expires_at": now + timedelta(minutes=40)})
        return True
    @firestore.transactional
    def release(tx):
        if (lease.get(transaction=tx).to_dict() or {}).get("owner") == token:
            tx.delete(lease)
    if not acquire(db.transaction()):
        emit("job_skipped", reason="lease_held")
        return 75
    try:
        taipei = timezone(timedelta(hours=8))
        today = datetime.now(taipei).date()
        env = dict(os.environ, QT_RETRY_IF_MISSING="true", QT_DATE=today.isoformat(), QT_YOUTUBE_ONLY="false")
        env.pop("QT_RECHECK_DATE", None)
        script = str(Path(__file__).resolve().parent / "daily_qt.py")
        tomorrow = dict(env, QT_DATE=(today+timedelta(days=1)).isoformat(), QT_YOUTUBE_ONLY="true")
        steps = [("today", [sys.executable,script],env,900,True)]
        if os.environ.get("QT_PREFETCH_TOMORROW", "true") == "true":
            steps.append(("tomorrow", [sys.executable,script],tomorrow,600,False))
        return run_steps(steps)
    finally:
        release(db.transaction())

if __name__ == "__main__":
    sys.exit(main())
