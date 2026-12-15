# LF Messenger Identity Engine candidate | issue #198 / PR #200

Purpose: the site's existing verified owner login aliases should appear as one logical Messenger person, including historical messages, without rewriting message author UID or cross-service permissions. Reuse the existing PR and Firebase Auth, rules and Testing Engine. Core AI governance: [Owner Identity](https://github.com/DX04L/core-AI/blob/main/identity/README.md), [change-release](https://github.com/DX04L/core-AI/blob/main/dev-guidelines/16-change-release.md). No new login provider, broader role, merge of Firebase Auth records or production data migration.

Baseline: LF main a9aaa41e21295d40649dec5662b344cb5079f140 and original draft PR #200 head 3501ef621dc4a1c03a3cfe673135b676f0f1d10c. Latest source integrated; old draft history retained. Shared source pinned in migration/identity-engine-lock.json. Reuse Firebase token/UID and existing rules; no AI inference or duplicate service.

| Scope and feature inventory | Candidate acceptance |
|---|---|
| Identity, profiles, historical bubbles, owner/ordinary separation, PINKY bot | Local model and structural tests pass; live all accounts and history pending |
| Member list, phone lookup/edit, mention, read counts, reactions | Model tests pass; live phone/profile conflict inventory and browser review pending |
| Send text/photo/sticker, drafts and replies, search/history, share, pin, albums/notes/polls existing behavior | Existing local Messenger tests pass; actual browser/device regression required |
| Recall only authenticated registered aliases; original author/ts immutable on cross-alias recall; silent recall stays current UID only | Firestore isolated emulator tests pass; production rule comparison and browser test pending |
| LF independent and DX-mounted LF, existing role/session/SSO, push subscriptions, offline data | No platform auth edits; real host/device and latest-version check pending |
| Nested notes, polls/events, album ownership, personal Family layout, local hidden state and push settings | Existing storage/permissions preserved. Reconciliation requires verified source inventory and explicit scope, not automatic copying. |

Local validation: 22/22 existing+new UI/model tests; 9/9 Firestore emulator suite using demo-lf-messenger, synthetic fixtures; Shared Engines model 4/4 and matching source blob. No live access to production rules, UID records or deployment, no production data writes. Existing rules for reactions and administrative deletion are not redesigned by this candidate; explicitly review these existing privileges before any wider authorization change.

Release: check the shared candidate and LF PR against current main, CI, actual preview/auth and existing features; compare live Firebase rules with candidate message/profile/binding blocks and preserve all unrelated production rules. Publish coordinated rules and source only with release gates satisfied; refresh each verified account once online to register its actual UID. Confirm old and new messages align to the same self side with every login, one contact and no duplicate read/reaction/mention, ordinary accounts unchanged. If an old message uses an unregistered or replaced UID, stop and verify historical Firebase Auth records; display name/editable email is never proof. Reconcile data conflicts separately and non-destructively.

Rollback: revert only the relevant source/rule diff; no destructive rollback of historical message data. A trusted Firebase administrator can revoke an alias by changing the owner allowlist and removing its binding after inventory; preserve original UID/audit records. Never bulk-delete messages or merge accounts to repair presentation.
