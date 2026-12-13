# Repository instructions

## Node runtime security

Use Node.js 24.22.1 or a newer security patch within major 24 for
local builds (see `.nvmrc`). Exact runtime inputs address CVE-2026-111497;
keep the pins aligned and rebuild artifacts after runtime updates.
The blog workflow checks out `engineering-pages` and uses patched Node 22.
This predecessor site is distinct from the current `KasselLabs/kassellabs.io`
monorepo. Installation hooks and blog sync can fetch live application data;
use `npm ci --ignore-scripts` for isolated checks and never run them as a test.

`assert-node-runtime.cjs` fails closed before install/build/development/serve
(and direct mirror sync) on unsupported or unpatched Node. Older npm 6 can
ignore root engine constraints during `ci`; keep these executable guards and
exact CI selectors. `npm run test:runtime` checks the supported security floors.

## Checkout and delivery

- Authenticate a payment completion against the current checkout iframe and the
  configured HTTPS origin. Only a successful, finite amount (including zero)
  and three-letter currency go to analytics. A browser message changes the
  page only. Payment status is decided on the server.
- Keep API requests and signed uploads separate. Bind the file to the expected
  intro and HTTPS storage path. Staff authorization goes to the API only.
  Keep the password in memory during retries and clear it after a successful
  upload. Consume and remove the previous local cache on first use.
- Both legacy imagemin plugin entry points deliberately resolve to the local
  Sharp adapter under `tools/sharp-codecs`. Keep both explicit overrides and
  the Sharp version aligned. Run `npm test` with lifecycle hooks disabled
  to check the checkout contract and real Gatsby JPEG and PNG processing.
- Apply private cache and referrer headers to the entire upload route, including
  the static directory URL with a trailing slash. Keep checkout referrers at
  origin level for the embedded payment flow.
