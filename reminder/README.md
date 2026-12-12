# Reminder Center · LF adapter

Chronological, private list. The cabinet registration is one-time, preserves deletion markers and positions, and uses the existing inside-app layout. Pilot tile is not open to other LF roles by default. No browser-local reminder store or fallback scheduler.

The shared engine is DX04L/shared-engines PR #17 (engine/reminders-v1), not yet production. LF Pages must bind REMINDER_SERVICE to a separately configured, authenticated Worker implementing its /reminders POST contract. The Worker must verify LF Firebase ID tokens server-side, enforce approved account/UID and source-specific permissions, and explicitly support center edits of existing source records. No service binding means 503; no data is shown or written. No production push, private database or credential settings changed here.

Source is immutable; edit/cancel preserve ID/source and advance revision. Cancellation does not delete the original task. All entry points need to share the same canonical record and read its state, not create copies. The current engine has no independent type field; UI type derives from source. Independent type, recurrence, task/Pinky adapters, authenticated cross-site routing, real-time remote sync and actual phone delivery require further integration. Refresh re-reads server state. Do not present this adapter as a working production notification service until tested.

Tests: node --test tests/reminder-center.test.cjs. Verify signed-out, no binding, authorized binding, account switch, LF/DX/Pinky shared record, source-preserving edits, cancellation, mobile/desktop, notification delivery and no duplicate scheduling before full rollout.
