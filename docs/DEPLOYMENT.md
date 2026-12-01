# Deployment handoff — not deployed

This edition is a static application. `wrangler.jsonc` serves the Vite `dist/` directory with a single-page fallback from one Cloudflare Worker named `auto-basketball`.

## Before publishing

1. Use the intended Cloudflare account. Run `npx wrangler whoami` after signing in.
2. Confirm `auto-basketball` is the intended Worker name and that replacing a Worker with that name is safe.
3. Run `npm ci`, `npm run check`, and the browser checks.
4. Inspect `npm run preview` on the intended desktop and phone browsers.
5. Run `npm run deploy` only when deployment is authorized.

An optional package-only check is:

```sh
npx wrangler deploy --dry-run --outdir artifacts/worker
```

The dry run does not publish a Worker. The local `worker:dev` command can exercise Cloudflare’s local asset server if Workerd is supported on the machine.

## Hosting details

- All runtime geometry, sounds, fonts, and game data are local. No external art CDN or database is required.
- The application is served from `/`. If embedding under a subpath, set Vite’s base and check asset URLs.
- `public/_headers` adds nosniff/referrer headers and long-lived cache headers for hashed assets. The HTML entry point should not receive that immutable cache policy.
- Saves belong to the browser origin. A localhost save will not automatically appear on the Worker URL; export it in Settings and import it on the new origin.
- Service-worker caching is not enabled. An already-loaded game does not need a network connection, but offline reload is not promised.
- No authentication, paid purchases, or competitive backend is configured. Those need a separate design and security review before introduction.

The production build and local Worker checks reduce deployment risk but cannot guarantee an untested account, domain, browser, or Cloudflare configuration has no issues. Verify the actual URL after tomorrow’s authorized publish.
