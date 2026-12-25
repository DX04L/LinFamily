# Cozy Reader: LF Google identity broker (disabled until verified)
Source of truth: Core AI dev-guidelines/06-auth.md and identity/README.md;
the LF vendored Shared Engines identity.v1.js projects the verified UID,
never substitutes the UID used for Firebase authentication.

This is the auth stage only. It neither moves books nor enables cloud sync.
The independent Cozy account is not an upstream Readest account.

## Who can sign in (owner decision, 2026-12-25)
Any verified Google account. The three Owner logins share `person:owner`;
everyone else is `uid:<Firebase UID>`. Each sign-in records email, name and
last sign-in time in cozy_reader_users/{uid}. Superusers manage this in
admin-users.html (全站設定 > Cozy Reader): block or restore an account, or close
sign-in for everyone else via cozy_reader_config/access.enabled. A missing
config document means open. Firestore rules enforce all of this.

## Activation gate
1. Publish the Cozy block in firestore.rules (same as the fragment) in Firebase
   Console. Rules are published by hand; compare with the live rules first and
   do not replace unrelated LF rules. Tests: tests/firestore/cozy-rules.test.mjs.
2. No registry document is needed.
3. Set LF Pages encrypted secret COZY_AUTH_KEY to a randomly generated
   32-byte base64url value (43 chars, no padding), and COZY_AUTH_ENABLED=true
   after the rules are published. No key is committed.
4. Set NEXT_PUBLIC_COZY_LF_AUTH_ENABLED=true in the Cozy build alongside
   private mode only after LF broker is deployed and validated. The current
   default has no enabled sign-in. No new external Firebase authorized
   domain is needed because all Google login occurs on LF's trusted origin.
5. Confirm Android Chrome/PWA, desktop, three real Owner Google accounts,
   standalone login, LF launch, explicit logout and account switching.
   The independent Google login runs in a separate named Firebase instance;
   it does not replace LF's persistent Firebase session.

## Boundaries and residual work
The broker returns a 90-second encrypted PKCE-bound grant with a one-time
Firestore create precondition. Cozy receives a separate encrypted opaque
session for the canonical person (maximum 29 min, no automatic refresh).
No LF bearer token is accessible from Cozy outside the encrypted envelope.
Keys and rules are required; missing configuration fails closed. Explicit
LF homepage logout/switch/force logout attempts revoke the entry. If the
network is unavailable, revocation is not guaranteed before session expiry;
other LF logout entry points still require integration and real validation.
The app session is separate from the upstream AuthContext. No Firebase
storage or replica adapter is provided in this stage; cross-device books,
progress, annotations and settings are not yet synchronized. Do not enable
on production as a completed reader account until the next stage and test.
