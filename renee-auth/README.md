# Opening Renee (news admin) with the LF login

Same pattern as [cozy-auth](../cozy-auth/README.md). The LF tile opens
`https://renee.darren710404.workers.dev/auth/?from=lf&return=<page>`: in LF's frame (`open.html`) when its
開啟方式 is 站內開啟, in its own tab when it is 在瀏覽器另開 (the default). That page goes to LF's
`/renee-auth/`, which posts a fresh LF Firebase ID token to Renee's `/api/auth/lf` and leaves. When LF is not
signed in on that browser, `/renee-auth/` offers Google sign-in (Firebase popup, LF-000001) first.
Renee's sign-in button also comes here, so Google sign-in always goes through LF.

Renee's server (DX04L/Renee `worker/lf-token.mjs`) verifies the token (signature, issuer, audience, freshness,
verified email, single use, Origin) and decides on its own list who may enter; LF roles are not passed on.
People not on the list are recorded as a request that a Renee admin approves. LF keeps nothing here: no secret,
no Function, no Firestore rule.

Not done yet: signing out of LF does not sign out of Renee (Cozy Reader does this with `js/cozy-logout.js`).
A Renee session lasts 14 days, and a Renee admin can end anyone's sessions at once.

Rule source: Core AI `development/guidelines/06-auth.md`, 「獨立子站／跨網域 App 的登入信任」.
