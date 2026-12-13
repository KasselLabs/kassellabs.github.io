# Kassel Labs predecessor website

This Gatsby project publishes the [legacy storefront](https://kassellabs-github-io.vercel.app/)
from `main` on Vercel. The primary site lives in `KasselLabs/kassellabs.io`.
The blog mirror on `engineering-pages` has a separate build with patched Node 22.

## Local checks

Use `nvm use` for Node 24.22.1 or a later security patch within major 24.
Keep optional npm dependencies enabled for Sharp's platform binaries.

```sh
npm ci --ignore-scripts
npm test
```

These checks use local fixtures and require no production credentials or live
catalog. A normal deployment fetches the public intro catalog during install
and reads published blog entries from Sanity at build time. Run ESLint with
a local fixture at `src/contants/intros.json` or an existing generated catalog.
Keep that file out of Git.

## Deployment configuration

- Set `GATSBY_KASSEL_API_URL` to the HTTPS origin of the storefront API.
- Set `GATSBY_PAYMENT_PAGE_URL` to the HTTPS checkout URL. The checkout must
  recognize this storefront's exact parent origin.
- Use the existing Sanity project settings and server-only read token for blog
  data. Public Gatsby variables are compiled into browser assets.

Staff can enter the upload password in the page. It stays in memory during
the transfer and retries. The legacy saved value is consumed once and removed.
The signed storage destination must match the API's bucket and intro path.
If storage moves, update the destination check and its tests together.
