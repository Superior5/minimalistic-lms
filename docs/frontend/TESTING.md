# Frontend verification

Run commands in frontend after [setup](../../frontend/README.md). Use npm ci for lockfile changes and npm ls --all to diagnose peers. Run `npm run check` before handoff. Its sequential stages stop on failure.

| Command | Scope |
| --- | --- |
| npm run format:check | Prettier, read-only |
| npm run lint | ESLint including hikma/layers in Vue and TypeScript |
| npm run type-check | vue-tsc project references including tests, tooling and configs |
| npm test | Vitest runs src and tooling *.test.ts once. Use npm run test:watch while iterating |
| npm run build-only | Vite production output under dist. npm run build also checks types |

Only `npm run lint:fix` and `npm run format` intentionally rewrite sources. Review changes. The layer tests use ESLint on virtual files and require exact rule and message IDs. The component test mounts independent applications with real routing in jsdom.

## Browser

Run `./node_modules/.bin/playwright install chromium --only-shell` after installing or changing Playwright. On supported Linux runners include --with-deps. Build with check or build first. Then run `npm run test:e2e`. Playwright runs e2e/*.spec.ts against a fresh loopback preview of dist on 4173. Stop your own conflicting preview first. The smoke checks language, title, heading, reload and page errors without external requests. No baselines are generated.

[Frontend CI](../../.github/workflows/frontend-ci.yml) checks Node and bundled npm versions, installs from lock, runs check and reuses dist for Chromium. A local pass cannot verify GitHub runner behavior.

Keep test-results, playwright-report, blob-report, .playwright-cli, .playwright, traces, screenshots, playwright/.auth, coverage, dist and tool caches local. Never commit browser state. Follow [AI development](AI_DEVELOPMENT.md) for interactive diagnostics and visual review.
