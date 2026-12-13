# ruflo audit of NOVAMART

Date: 12 December 2026. ruflo version 3.87.0, run in this folder.

## Commands run

| Command | Result |
| --- | --- |
| `npx ruflo analyze code` | 79 files, 18,615 lines, 565 functions, 400 imports, 5 TODO/FIXME |
| `npx ruflo analyze complexity` | 10 files over the complexity limit (mostly the `.claude/helpers` files that ruflo installed, not app code) |
| `npx ruflo security scan` | 6 high findings, all "Hardcoded Password" |
| `npx ruflo security secrets` | 7 findings (6 passwords plus one connection string) |
| `npx ruflo metaharness score` | harnessFit 46, compileConfidence 12, taskCoverage 66, toolSafety 82, memoryUsefulness 33 |
| `npx ruflo analyze deps` | failed: "No package.json found in current directory" |

## What the findings are

The six "Hardcoded Password" hits are not secrets. They are validation messages in
`server/src/routes/auth.js` and `server/src/routes/account.js`, for example
`'Password needs at least 8 characters'`. The scanner matches the word "Password" plus a
quoted string. The connection string hit is the local development fallback
`mongodb://127.0.0.1:27017/novamart` in `server/src/db.js`, which is not a credential.

No API keys, tokens or real passwords are in the source. Secrets come from `server/.env`,
which is git-ignored.

## Changes made from the audit

1. Added a root `package.json` with `install:all`, `seed`, `api`, `web`, `build` and `check`.
   ruflo's dependency analysis and dependency security scan need a `package.json` at the
   scan root, and one command now runs the project.
2. Added `scripts/check.mjs`, run by `npm run check`. It syntax-checks every server file and
   then builds the client. This targets the low `compileConfidence` score (12).
3. Removed duplicated validation. Address, phone, PIN and registration checks now live in
   `server/src/utils/validate.js` and are used by the auth, account and order routes. The
   client uses `client/src/lib/validate.js` in checkout. This lowers the complexity of the
   two routers ruflo flagged (`server/src/routes/admin.js`, `orders.js`) and keeps the rules
   in one place.

## Open items from the audit

- `client/src/pages/Admin.jsx` is 1,273 lines. It works but it deserves a split into modules.
- Five TODO/FIXME comments remain in the `.claude/helpers` files that ruflo installed. They
  are not part of the store.
- `memoryUsefulness` is low because this project does not use ruflo memory. Add a model API
  key and run `ruflo memory store` to start filling it.
- No automated tests. `npm run check` covers syntax and the build only.
