# Frontend state

Updated 2026-12-18. F0 provides one Russian route at /, isolated Vue providers, Tailwind CSS compilation and optional validated public configuration. F0.1 provides [agent guidance](AI_DEVELOPMENT.md), four repository skills and a pinned local browser CLI.

## Toolchain

- Node 24.24.0, npm 11.21.3, Vue and compiler 3.5.47, Vue Router 5.3.1, Pinia 4.0.3.
- Vite 8.4.4, TypeScript 6.0.3, ESLint 10.17.0, Prettier 3.9.5.
- Vue Query 5.108.8, Tailwind and Vite plugin 4.3.5.
- Vitest 5.1.2, Vue Test Utils 2.6.0, jsdom 31.3.0, Playwright Test 1.66.0 and CLI 0.1.26. The CLI pins its own prerelease Playwright internally.

## Local verification and limitations

On macOS arm64, npm ci, npm ls --all, [checks](TESTING.md) (32 Vitest tests) and one Playwright smoke passed. Coverage includes configuration, application mounting, 22 virtual boundary examples, type checking, production CSS and a Chromium reload smoke. The isolated Chrome CLI session exposed a level-one heading “Хикма” and was closed. GitHub-hosted CI and automatic skill discovery in a new agent session remain unverified. Vue Test Utils pulls deprecated glob 13 through js-beautify. The local audit reports five moderate findings in this development chain and zero with --omit=dev. Recheck upstream fixes before upgrading.

## Backend Stage 3.1

Vite now binds to the agreed development origin `http://127.0.0.1:5174` with strict port selection. [Backend verification](../CURRENT_STATE.md#stage-31--frontend-integration-readiness) covers local CORS in Chromium, including rejected reads from a different port. Production reverse proxy behavior still needs separate verification. Assign CORS to one owner per environment.

The backend owns the [OpenAPI snapshot](../api/openapi.json). Its offline deterministic exporter and [CI freshness check](../../.github/workflows/backend-openapi.yml) are implemented. The workflow runs `npm run openapi:check` twice in separate processes. Hosted execution remains unconfirmed.

Next is F1 after the approved design specification. No product screens, design assets, API traffic or authentication yet. [F2 contract checks](TESTING.md#planned-f2-contract-checks) remain frontend work.
