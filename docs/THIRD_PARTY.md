# Third-party software

Runtime rendering uses Babylon.js core under Apache License 2.0. Its license and notices are included in `public/legal/` and shipped with the built game. No third-party character, arena, jersey, audio, or texture assets are included.

Development and validation tools include TypeScript (Apache-2.0), Vite (MIT), Playwright (Apache-2.0), Wrangler (MIT OR Apache-2.0), Prettier (MIT), and @sparticuz/chromium (MIT wrapper, with Chromium's own included notices). Dependencies and their exact versions are locked in `package-lock.json`; consult each installed package for its full notices and transitive dependencies.

A future asset import needs its own license/provenance record before it is included in a distributable build.
