# Frontend verification

Run commands in frontend after [setup](../../frontend/README.md). For documentation-only work check local links, referenced commands and `git diff --check`. Verify skill metadata when editing skills. Use npm ci for lockfile changes and npm ls --all to diagnose peers. Run `npm run check` for code changes. Its sequential stages stop on failure. For runtime changes follow with `npm run test:e2e`. For catalog, UI or style changes also build Storybook and run both catalog suites sequentially.

| Command                  | Scope                                                                                                         |
| ------------------------ | ------------------------------------------------------------------------------------------------------------- |
| npm run format:check     | Prettier, read-only                                                                                           |
| npm run lint             | ESLint including hikma/layers in Vue and TypeScript                                                           |
| npm run api:generate     | Generate tracked types from `../docs/api/openapi.json` into `src/shared/api/openapi.d.ts`                     |
| npm run api:check        | Regenerate in isolation and fail on stale tracked types without overwriting them; included in `npm run check` |
| npm run type-check       | vue-tsc project references including tests, tooling and configs                                               |
| npm test                 | Vitest runs src and tooling *.test.ts once. Use npm run test:watch while iterating                            |
| npm run test:e2e         | Builds a test-configured dist bundle and runs home, auth and workspace tests on 4173                               |
| npm run build-storybook  | Local static catalog in storybook-static                                                                      |
| npm run test:foundations | Chromium checks against the static catalog on 6007                                                            |
| npm run test:components  | 18 interactive families and three screens against the same Storybook build on 6007                            |
| npm run build-only       | Vite production output under dist. npm run build also checks types                                            |

Only `npm run lint:fix` and `npm run format` intentionally rewrite sources. Review changes. The layer tests use ESLint on virtual files and require exact rule and message IDs. The component test mounts independent applications with real routing in jsdom.

## Browser

Run `./node_modules/.bin/playwright install chromium --only-shell` after installing or changing Playwright. On supported Linux runners include --with-deps. Then run `npm run test:e2e`. Its web server script builds a test-configured bundle with `VITE_API_BASE_URL` (default `http://127.0.0.1:3100`) before starting a fresh loopback preview on 4173, so auth scenarios mock the API with `page.route` and need no backend. Stop your own conflicting preview first. The smoke checks language, title, heading, reload and page errors without external requests. No baselines are generated.

[Frontend CI](../../.github/workflows/frontend-ci.yml) checks Node and bundled npm versions, installs from lock, runs check, builds Storybook once and reuses both outputs for the three Chromium suites. Its path filters include `docs/api/openapi.json` and the job supplies `VITE_API_BASE_URL=http://127.0.0.1:3100` for the configured browser tests. A local pass cannot verify GitHub runner behavior.

Keep test-results, playwright-report, blob-report, .playwright-cli, .playwright, traces, screenshots, playwright/.auth, coverage, dist and tool caches local. Never commit browser state. Follow [AI development](AI_DEVELOPMENT.md) for interactive diagnostics and visual review.

## F1 foundations

After check, run `npm run build-storybook` and `npm run test:foundations`. Keep 6007 free. The local development catalog uses 6006. See [examples](design-system/README.md) for the toolbar and Accessibility panel. The app smoke also rasterizes its SVG icon at 16 and 32 pixels under both color schemes.

Vitest checks complete aliases in each source theme to detect missing overrides masked by inheritance. Playwright repeats the same 57 unrounded comparisons per theme from computed styles. Check normal text at 4.5:1 and significant outlines at 3:1. This covers the specified pairs only. Automated checks cannot certify WCAG compliance.

Browser checks cover the theme toolbar, utility mappings, local font responses and loaded FontFace objects, focus, one-shot leaf motion, loader removal and reduced motion. Inspect all six examples at 390×844, 1366×768 and 1440×900 in both themes for overflow, clipping and console errors. Long source lines may scroll inside pre. Keep storybook-static out of version control. The F1 technical review creates no baselines.

## F1.1 components

[Loading region tests](../../frontend/src/shared/ui/loading-region/loading-region.test.ts)
use fake clocks for immediate data, fast and slow requests, interruption and cleanup.
The groups browser test compares the header position and column alignment across a fast response.
The skeleton story exercises reversal during fade-out, focus retention and final height.
Measure contrast after the finite entrance settles while the decorative leaves continue.

Require the [microinteraction acceptance checks](design-system/motion.md#acceptance-for-every-new-or-revised-component) for each new or revised component. Browser regressions cover field geometry, SVG identity, Select input modality in and outside Dialog, stacks of eight and ten messages, viewport constraints and reduced motion.

Build the catalog once, then run `npm run test:foundations` and `npm run test:components` sequentially. Both Playwright configurations use port 6007. The component suite reuses the Foundations server settings and picks up e2e/*.components.ts. CI runs both after the application smoke. Vitest covers local models, events, accessible relationships, isolation and teardown. Browser tests exercise real focus movement, form submission, menu commands, cancellation, timer pause and resume, nested portals, theme switching and unmount. The timeout test intentionally spans two five-second pauses.

Check all 16 examples in both themes at 390×844, 1366×768 and 1440×900. The short-screen dialog case uses 360×260. Additional checks exercise coarse touch targets, system colors, reduced motion and rendered contrast against the selected surface. The contrast test composites computed colors on a canvas before comparing luminance.

Axe runs all rules on each initial preview. For open surfaces it runs WCAG A/AA tags on the document and all rules on the active flyout. As a separate diagnostic, full-document best-practice rules can report region on portalled lists, menus and tooltips outside main. While Select is open Reka hides the background main and h1 from assistive technology, which also triggers landmark-one-main and page-has-heading-one. Check the focused option, Escape and restoration after closing. Keep these diagnostics distinct from the widget results and review with assistive technology before visual sign-off.

## F1.2 screens

After building Storybook, run `npm run test:components -- screens.components.ts` for the
screen subset. Chromium checks both themes at all seven [review sizes](AI_DEVELOPMENT.md),
including full-document axe checks on the initial 1440 and 390 px views. Tests exercise
course filtering, lesson anchors, cover motion, search, empty results, Controls, nested Escape,
rapid dialog reopening and saving. Vitest mounts duplicate copies of all three SVGs.
Review temporary screenshots separately. Baselines require design approval.

## Workspace and form checks

The scrolling test checks the desktop sidebar position alongside menu anchoring.
Group scenarios exercise filter reversal and compare the code and name field boxes.
The catalog checks trigger height and full hover text on long selections, plus textarea
growth, shrinkage, disabled resizing and reduced motion. The geometry scan permits
horizontal clipping only for a select label with single-line ellipsis styling.

## F7.1 checks

Run the full browser suite after `npm run check`. The course tests cover management
menus, course status shortcuts, admin owner names, student period requests and a
360 px shortcut to the change preview without a write. For the real API, inspect
the active ALG-26-1 offering. Check that the change notice and preview agree,
then cancel confirmation to preserve the fixture. The roster count includes active
enrollments only. Filters can also show inactive students.

## Local demo data for backend Stage 4

For manual checks against a real local API, seed the development database with `cd backend && npm run seed:demo`. The idempotent dataset, synthetic demo accounts and ignored credentials/ID file (`backend/seed-demo.local.md`) are documented in [backend README](../../backend/README.md#demo-data-for-local-development); Stage 4 scenarios are listed in [subjects and courses](../modules/subjects-courses.md#local-demo-data). Sign in with the corresponding demo role. Check the subject catalog at `/space/admin/subjects` and the full course directory at `/space/admin/courses`. At `/space/teacher/courses`, select a course and an offering to inspect groups, enrollments and the sync preview. Check the read-only student view at `/space/student/courses`.

## OpenAPI contract checks

Vitest checks in `frontend/tooling/openapi.test.ts` read the backend-owned `docs/api/openapi.json` snapshot offline. They require no server, database, network or extra dependencies, and run as part of `npm test` and `npm run check`. Use `npm test -- tooling/openapi.test.ts` for the focused check.

The tests cover core document sections, documented authentication operations and their success response `$ref` schemas, `accessToken` and `mustChangePassword`, the bearer JWT scheme and protected auth operations, nullable `allOf` semantics for `GroupView.currentAcademicYear` and `Candidate.student`, and the absence of an `/api` prefix on business paths. They check named invariants without asserting total path, operation or schema counts, so adding documented backend capabilities does not break them.

These checks are not a general OpenAPI validator, type generator or runtime client test. They do not exercise authentication or HTTP responses and do not replace backend `npm run openapi:check` or the backend workflow, which own snapshot generation, schema validation and exact export comparison. Backend owns and updates `docs/api/openapi.json`; frontend reports mismatches and never edits the snapshot to make checks pass.

## F8 contract checks

The [type assertions](../../frontend/src/shared/api/contract.test.ts) cover both document
versions in draft, edit and student DTOs, required expectedRevisionId and the difference
between omitted releases on write and nullable releases in history. Run npm run type-check
for compile-time verification. The [F8 plan](F8.md) tracks remaining scenarios.

Run npm test -- src/modules/learning for model checks (references, copies, size,
conversion, rich text, concurrent edits and conflict handling). Run npm run test:e2e --
learning.spec.ts for mocked publication isolation, keyboard save, autosave, failed
write recovery and private media range handling. Additional scenarios cover creation
from an empty course, split and join, version selection, nested Back and save on Back
followed by Forward. The outline scenario covers initial selection, independent panel
controls, rapid reversal, reduced motion and cross-section insertion. A synthetic
portrait WebM checks decoding without autoplay and the 16∶9 layout in both editing
and preview. A pasted Vue example exercises syntax colors and listing actions.
The Vue story includes TypeScript, template markup and scoped CSS. The Media story checks an image preview
and keyboard operation of the recovery accordion in both themes. Set LEARNING_SHOTS=1 locally to capture fictional editor and
workspace screenshots in /tmp for inspection. Run npm test -- src/app/navigation.test.ts
for memory history, nested dismissal and navigation from dialogs. The learning component suite checks
the four Storybook examples at seven widths in both themes with reduced motion,
keyboard entry and scoped axe checks. For real API testing use only isolated synthetic
data and the [handoff](../modules/f8-handoff.md).

## F2 contract and auth checks

`npm run api:generate` generates tracked types from `../docs/api/openapi.json` with pinned `openapi-typescript`; no running API, database, network or live Swagger endpoint is needed. `npm run api:check` regenerates into a temporary directory, compares bytes and fails on stale or missing tracked output without overwriting it. It runs as part of `npm run check`. The generated file is excluded from Prettier and ESLint because it is owned by the generator; [src/shared/api/client.ts](../../frontend/src/shared/api/client.ts) is type-checked against it. [src/shared/api/contract.test.ts](../../frontend/src/shared/api/contract.test.ts) keeps compile-time assertions for nullable `allOf` fields: `GroupView.currentAcademicYear` accepts `StateView | null`, `Candidate.student` accepts `StudentIdentity | null`, and both reject omitted fields and unrelated types. Frontend CI path filters include `docs/api/openapi.json`.

Vitest uses MSW in [src/modules/auth/model/coordinator.test.ts](../../frontend/src/modules/auth/model/coordinator.test.ts) and [src/app/auth.test.ts](../../frontend/src/app/auth.test.ts) to cover token-only localStorage, startup and focus `/auth/me`, single-flight refreshes and simultaneous 401 responses, offline preservation and retry, logout cancellation and late-response suppression, cross-tab storage sync, route restrictions, `CURRENT_PASSWORD_INCORRECT` handling without an extra `/auth/me` probe, revoked-session clearing, successful password change and validation/network errors. [src/modules/auth/model/errorText.test.ts](../../frontend/src/modules/auth/model/errorText.test.ts) covers the central Russian error mapping without matching response prose. [e2e/auth.spec.ts](../../frontend/e2e/auth.spec.ts) uses Playwright route mocks for the [forced password flow](ARCHITECTURE.md#f2-integration-requirements): restricted startup, cancelled changes, invalid current password, revoked-token rejection, successful re-login, offline retry and invalid login. Login checks cover illustration stability during theme changes, help, validation and resize, the responsive divider, keyboard disclosure, pointer response, form-focus quieting, the `Движение` switch and reduced-motion opt-in. The application test checks one redirect without animation support. Browser tests pause the outgoing login animation to verify both destinations, password clearing, the timing and alignment of both clip paths with the double rim, keyboard interruption and cleanup. Other cases cover the motion switch, reduced motion and forced colours. Backend `npm run openapi:check` and the backend workflow still own snapshot generation and exact export comparison; frontend reports mismatches and never edits the snapshot to make checks pass.

[SpaceNavIcon tests](../../frontend/src/pages/space/SpaceNavIcon.test.ts) check decorative SVGs for every section and stable geometry nodes when motion changes. The foundations suite exercises row hover and reversal in both themes. The authentication suite checks keyboard focus, the motion switch, forced colors and reduced motion in the sidebar.

F3/F3.1 coverage adds app routing tests in [src/app/auth.test.ts](../../frontend/src/app/auth.test.ts) for protected deep links, safe redirects after login, workspace fallbacks, role-forbidden workspaces, the public home link, unknown workspace sections and temporary-password confinement; [src/modules/space/space.test.ts](../../frontend/src/modules/space/space.test.ts) checks workspace definitions, priority fallback and `hikma.workspace` validation; [src/modules/settings/model/settings.test.ts](../../frontend/src/modules/settings/model/settings.test.ts) checks theme/motion persistence separate from the token and system reduced-motion defaults; `e2e/auth.spec.ts` checks workspace navigation and switching, persistence across reload, forbidden redirects, public-home access/logout, mobile dialog navigation, page-transition content animation with the motion switch and space review viewports. [src/shared/motion/pageTransition.test.ts](../../frontend/src/shared/motion/pageTransition.test.ts) covers the rise/fade keyframes, disabled/none fallbacks and reduced-motion/forced-colors skipping.

F4 coverage adds [src/shared/api/authenticated.test.ts](../../frontend/src/shared/api/authenticated.test.ts) for Bearer headers, 401 session notification, `PASSWORD_CHANGE_REQUIRED`, unconfigured and network errors; [src/modules/teachers/model/query.test.ts](../../frontend/src/modules/teachers/model/query.test.ts) for route filters; and `e2e/auth.spec.ts` scenarios for teacher list search/filter/pagination/deep links, create validation with one-time password copy and cleanup, edit, block/activate confirmation and password reset. Temporary passwords must never appear in localStorage, logs, URLs or after closing the modal. A browser regression also scrolls the page while a dropdown menu, select list and sticky-header account menu are open and verifies each surface keeps its gap and alignment to its trigger. Layering checks confirm the modal veil covers the sticky header, contact on that area closes the dialog, and the account menu overlaps above the header. A pending-request browser check confirms the teachers route entrance still animates immediately and shows the desktop/mobile list skeleton with the animated `HikmaLoader` status until the response resolves.

F5 coverage adds Vitest checks for academic query parsing, date validation/formatting, form validation, stable-code error messages and `blockingOfferings` extraction in [src/modules/academic/model](../../frontend/src/modules/academic/model/), plus [HkDatePicker](../../frontend/src/shared/ui/date-picker/date-picker.test.ts) display, label association, hidden input, selection, repeated selection, clear and min/max bounds. [e2e/academic.spec.ts](../../frontend/e2e/academic.spec.ts) uses Playwright route mocks for active-year summary, filters, pagination, deep links to years outside the current page, year create/edit/activate/close, active-year date locking, term create/edit/close/reopen with reason validation and blocker feedback, read-only teacher workspace for a multi-role ADMIN+TEACHER account, and the calendar skeleton with animated loader while list data is pending. The component suite's date-picker story covers keyboard arrows, month navigation, Enter selection, Escape and focus return, Delete clearing, min/max disabled days, 44px coarse targets, both themes, local portal themes, axe and review viewports. No real calendar or student data is required.

F7 coverage adds Vitest checks in [src/modules/courses/model](../../frontend/src/modules/courses/model/) for subject/course/offering/student/enrollment route query parsing and serialization, subject/course/offering form validation and payloads, offering action availability, stable course/enrollment error codes, sync conflict parsing/reason labels, sync reason localization and the local three-preset cover/color artwork catalog with legacy ID mapping. [e2e/courses.spec.ts](../../frontend/e2e/courses.spec.ts) covers ADMIN subjects search/pagination/deep links/create/edit; teacher course filters/deep links/selected-course detail/create/edit/activate/archive/restore with the visual cover/color radio picker; offering filters/deep links/create/edit/activate/complete/reopen/archive; group link assignment/end/delete; enrollment filters/manual enrollment/status changes/override clearing; enrollment sync diff selection, conflict details and preview refresh; the ADMIN-only course creation restriction and STUDENT course loading skeleton/status filter/pagination/deep links. Cover artwork uses only the three existing bundled plates; no new visual assets are required for tests.

F6–F6.2 browser regressions cover rapid search clearing, additional filter disclosures,
group and history links, closed-year restrictions, uncopied password dismissal, enrollment
mode changes, blocked access on an active roster, later group pages and mismatched links.
Rollover checks verify the names in confirmation, a deselected candidate staying unchecked
after a conflict and the 500-person limit with 501 fictional candidates.

F6 coverage adds Vitest checks for student list filter parsing and admin/teacher query serialization, history query construction and stable-code student error messages in [src/modules/students/model](../../frontend/src/modules/students/model/). [e2e/students.spec.ts](../../frontend/e2e/students.spec.ts) uses Playwright route mocks for the admin directory search/status/pagination/deep links, create validation and one-time password copy/cleanup, details/edit/block/activate/reset confirmations, the animated students skeleton with logo loader, teacher directory filters backed by owned groups and academic years, read-only membership history filters and pagination. Temporary student passwords must never appear in localStorage, URLs or after closing the modal. No real student data is required.

F6.1 coverage adds Vitest checks for group query parsing/serialization, group and annual-state form validation and stable-code group error messages in [src/modules/groups/model](../../frontend/src/modules/groups/model/). [e2e/groups.spec.ts](../../frontend/e2e/groups.spec.ts) uses Playwright route mocks for the group directory search/status/year/course/pagination/deep links, group creation with its first annual state and validation, details/edit and irreversible archive with read-only archived state, annual-state add/edit/archive with membership conflicts, and the animated group list skeleton with logo loader. No real group or student data is required.

F6.2 coverage adds Vitest checks for membership query parsing/serialization, context resolution/defaults, transfer and rollover target choices, enrollment and close validation, stable-code errors, rollover conflict parsing and selection helpers in [src/modules/memberships/model](../../frontend/src/modules/memberships/model/). [e2e/memberships.spec.ts](../../frontend/e2e/memberships.spec.ts) uses Playwright route mocks for context selection and canonical deep links, roster filters/pagination, explicit `CREATE_NEW` and `EXISTING` enrollment with one-time password cleanup and no automatic fallback, details/close/restore, transfer targets and payloads, blocked rollover preview, selection/conflict refresh/completion, and context/roster skeletons with animations. Full visual acceptance for F6.2 covers both themes at all seven review sizes for the roster and rollover panel, the enrollment/detail/close/transfer dialogs at desktop and mobile sizes, and reduced motion; no baselines are created. No real student data is required.
