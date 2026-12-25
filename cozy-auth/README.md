# Opening Cozy Reader with the LF login

LF opens `/cozy-auth/`, which posts a fresh LF Firebase ID token to
`https://cozy-reader.darren710404.workers.dev/api/cozy/entry` and leaves. LF decides nothing and
keeps nothing here: LF needs no secret, no Function and no Firestore rule for it.

Cozy Reader's server verifies the token (signature, issuer, audience, expiry, single use) against
the sites a Superuser allowed in its admin page, 「跨站登入授權」, and then creates a login in its own
Firebase project. LF roles are not passed on, and signing out of LF does not sign out of Cozy
Reader. Code: `apps/readest-app/src/services/cozyEntry.ts` in the Cozy Reader repository.

Rule source: Core AI `dev-guidelines/06-auth.md`, 「獨立子站／跨網域 App 的登入信任」.
