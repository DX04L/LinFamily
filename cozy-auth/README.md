# Opening Cozy Reader with the LF login

The LF tile opens `https://cozy-reader.darren710404.workers.dev/auth?from=lf`: in LF's frame
(`open.html`) when its 開啟方式 is 站內開啟, in its own tab when it is 在瀏覽器另開. That
page goes to LF's `/cozy-auth/`, which posts a fresh LF Firebase ID token to Cozy Reader's
`/api/cozy/entry` and leaves. The tile must not open `/cozy-auth/` itself: it is inside the scope of
the installed LF app, so Cozy Reader would load in LF's window under an address bar. LF decides nothing and
keeps nothing here: LF needs no secret, no Function and no Firestore rule for it.

Cozy Reader's server verifies the token (signature, issuer, audience, expiry, single use) against
the sites a Superuser allowed in its admin page, 「跨站登入授權」, and then creates a login in its own
Firebase project. LF roles are not passed on.

The address also gets `#same=<SHA-256 of the person's address>` (`cozySame` in `js/app-warm.js`).
When that person is still signed in to Cozy Reader in this browser, it goes straight to the books
and skips the steps above. The digest signs nobody in, and a fragment is not sent to any server. The
tile that opens its own tab has it in its link. For LF's frame, LF's home page leaves it in
`sessionStorage` (`lf_cozy_same`) and `open.html` adds it to the frame only, because the address of
`open.html` can be copied and shared.

Signing out of LF also signs out the Cozy Reader inside LF: LF's home page loads
`/clc-logout` of Cozy Reader in a hidden frame (`js/cozy-logout.js`). A Cozy Reader opened in its
own tab keeps its login, because browsers store the two apart.

The waiting screen is the shared `verse-wait.js`, which `functions/_lib/dx-mount.js` adds to the page.
Entering goes through several pages but shows one waiting screen: Cozy Reader sends the verse and the
page colour along (`?verse=`, `?bg=`), and every page paints it with its first frame. A frame still goes
blank between pages, so in LF's frame `open.html` lays the same screen over it until Cozy Reader posts
`cozy-ready` (15 seconds at most).

Code: `apps/readest-app/src/services/cozyEntry.ts` in the Cozy Reader repository.

Rule source: Core AI `development/guidelines/06-auth.md`, 「獨立子站／跨網域 App 的登入信任」.
