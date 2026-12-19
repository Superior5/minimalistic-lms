# Frontend verification

Run commands in frontend after [setup](../../frontend/README.md). For documentation-only work check local links, referenced commands and `git diff --check`. Verify skill metadata when editing skills. Use npm ci for lockfile changes and npm ls --all to diagnose peers. Run `npm run check` for code changes. Its sequential stages stop on failure. For runtime changes follow with `npm run test:e2e`. For catalog, UI or style changes also build Storybook and run both catalog suites sequentially.

| Command | Scope |
| --- | --- |
| npm run format:check | Prettier, read-only |
| npm run lint | ESLint including hikma/layers in Vue and TypeScript |
| npm run type-check | vue-tsc project references including tests, tooling and configs |
| npm test | Vitest runs src and tooling *.test.ts once. Use npm run test:watch while iterating |
| npm run test:e2e | Application smoke against the existing dist build on 4173 |
| npm run build-storybook | Local static catalog in storybook-static |
| npm run test:foundations | Chromium checks against the static catalog on 6007 |
| npm run test:components | 15 interactive families and three screens against the same Storybook build on 6007 |
| npm run build-only | Vite production output under dist. npm run build also checks types |

Only `npm run lint:fix` and `npm run format` intentionally rewrite sources. Review changes. The layer tests use ESLint on virtual files and require exact rule and message IDs. The component test mounts independent applications with real routing in jsdom.

## Browser

Run `./node_modules/.bin/playwright install chromium --only-shell` after installing or changing Playwright. On supported Linux runners include --with-deps. Build with check or build first. Then run `npm run test:e2e`. Playwright runs e2e/*.spec.ts against a fresh loopback preview of dist on 4173. Stop your own conflicting preview first. The smoke checks language, title, heading, reload and page errors without external requests. No baselines are generated.

[Frontend CI](../../.github/workflows/frontend-ci.yml) checks Node and bundled npm versions, installs from lock, runs check, builds Storybook once and reuses both outputs for the three Chromium suites. A local pass cannot verify GitHub runner behavior.

Keep test-results, playwright-report, blob-report, .playwright-cli, .playwright, traces, screenshots, playwright/.auth, coverage, dist and tool caches local. Never commit browser state. Follow [AI development](AI_DEVELOPMENT.md) for interactive diagnostics and visual review.

## F1 foundations

After check, run `npm run build-storybook` and `npm run test:foundations`. Keep 6007 free. The local development catalog uses 6006. See [examples](design-system/README.md) for the toolbar and Accessibility panel. The app smoke also rasterizes its SVG icon at 16 and 32 pixels under both color schemes.

Vitest checks complete aliases in each source theme to detect missing overrides masked by inheritance. Playwright repeats the same 49 unrounded comparisons per theme from computed styles. Check normal text at 4.5:1 and significant outlines at 3:1. This covers the specified pairs only. Automated checks cannot certify WCAG compliance.

Browser checks cover the theme toolbar, utility mappings, local font responses and loaded FontFace objects, focus, one-shot leaf motion, loader removal and reduced motion. Inspect all six examples at 390×844, 1366×768 and 1440×900 in both themes for overflow, clipping and console errors. Long source lines may scroll inside pre. Keep storybook-static out of version control. The F1 technical review creates no baselines.

## F1.1 components

Require the [microinteraction acceptance checks](design-system/motion.md#acceptance-for-every-new-or-revised-component) for each new or revised component. Browser regressions cover field geometry, SVG identity, Select input modality in and outside Dialog, stacks of eight and ten messages, viewport constraints and reduced motion.

Build the catalog once, then run `npm run test:foundations` and `npm run test:components` sequentially. Both Playwright configurations use port 6007. The component suite reuses the Foundations server settings and picks up e2e/*.components.ts. CI runs both after the application smoke. Vitest covers local models, events, accessible relationships, isolation and teardown. Browser tests exercise real focus movement, form submission, menu commands, cancellation, timer pause and resume, nested portals, theme switching and unmount. The timeout test intentionally spans two five-second pauses.

Check all 15 examples in both themes at 390×844, 1366×768 and 1440×900. The short-screen dialog case uses 360×260. Additional checks exercise coarse touch targets, system colors, reduced motion and rendered contrast against the selected surface. The contrast test composites computed colors on a canvas before comparing luminance.

Axe runs all rules on each initial preview. For open surfaces it runs WCAG A/AA tags on the document and all rules on the active flyout. As a separate diagnostic, full-document best-practice rules can report region on portalled lists, menus and tooltips outside main. While Select is open Reka hides the background main and h1 from assistive technology, which also triggers landmark-one-main and page-has-heading-one. Check the focused option, Escape and restoration after closing. Keep these diagnostics distinct from the widget results and review with assistive technology before visual sign-off.

## F1.2 screens

After building Storybook, run `npm run test:components -- screens.components.ts` for the
screen subset. Chromium checks both themes at all seven [review sizes](AI_DEVELOPMENT.md),
including full-document axe checks on the initial 1440 and 390 px views. Tests exercise
course filtering, lesson anchors, cover motion, search, empty results, Controls, nested Escape,
rapid dialog reopening and saving. Vitest mounts duplicate copies of all three SVGs.
Review temporary screenshots separately. Baselines require design approval.

## OpenAPI contract checks

Vitest checks in `frontend/tooling/openapi.test.ts` read the backend-owned `docs/api/openapi.json` snapshot offline. They require no server, database, network or extra dependencies, and run as part of `npm test` and `npm run check`. Use `npm test -- tooling/openapi.test.ts` for the focused check.

The tests cover core document sections, documented authentication operations and their success response `$ref` schemas, `accessToken` and `mustChangePassword`, the bearer JWT scheme and protected auth operations, nullable `allOf` semantics for `GroupView.currentAcademicYear` and `Candidate.student`, and the absence of an `/api` prefix on business paths. They check named invariants without asserting total path, operation or schema counts, so adding documented backend capabilities does not break them.

These checks are not a general OpenAPI validator, type generator or runtime client test. They do not exercise authentication or HTTP responses and do not replace backend `npm run openapi:check` or the backend workflow, which own snapshot generation, schema validation and exact export comparison. Backend owns and updates `docs/api/openapi.json`; frontend reports mismatches and never edits the snapshot to make checks pass.

## Planned F2 contract checks

These frontend scripts and triggers are pending. The existing port 4173 smoke is independent of the backend's Chromium CORS test.

1. Add `npm run api:generate` to generate client types from `../docs/api/openapi.json` with pinned `openapi-typescript`. No running API or live Swagger endpoint should be needed.
2. Add `npm run api:check` to regenerate in isolation and fail on missing or stale types without overwriting tracked output. Type-check the `openapi-fetch` client against those types.
3. Add compile-time assertions for the required nullable `allOf` fields. Verify `GroupView.currentAcademicYear` accepts `StateView | null` and `Candidate.student` accepts `StudentIdentity | null`. Reject omitted fields and unrelated types.
4. Include `docs/api/openapi.json` in both push and pull request path filters of frontend CI. Run the type freshness and compatibility checks even for snapshot-only changes.
5. Test the [forced password flow](ARCHITECTURE.md#f2-integration-requirements), including restricted startup, cancelled changes, invalid current password, revoked-token rejection and successful re-login. Cover simultaneous failures and stale responses after account changes using the agreed [session policy](ARCHITECTURE.md#questions-before-f2-implementation).
