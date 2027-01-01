# Frontend state

Updated 2026-12-31. **F8 Learning Content in progress.** F3, F3.1, F4
Teachers Management, F5 Academic Structure, F6 Students Management, F6.1 Groups
Management, F6.2 Memberships and F7/F7.1 Subjects & Courses are implemented; the
[shared state](../CURRENT_STATE.md) tracks backend stages independently. See
[API client and session](ARCHITECTURE.md#api-client-and-session),
[application shell and settings](ARCHITECTURE.md#application-shell-and-settings),
[domain modules](ARCHITECTURE.md#domain-modules-and-authenticated-api),
[ADR-009](../decisions/ADR-009-frontend-session-and-api-integration.md),
[ADR-010](../decisions/ADR-010-application-shell-and-shared-settings.md),
[ADR-011](../decisions/ADR-011-workspace-model-and-navigation.md),
[ADR-012](../decisions/ADR-012-authenticated-api-client-for-domain-modules.md),
[ADR-015](../decisions/ADR-015-frontend-academic-calendar-scope.md) and
[ADR-016](../decisions/ADR-016-frontend-subjects-and-courses-scope.md).

## F8 A–E

The desktop workspace menu collapses when entering author materials. The first
section is selected by default and each section supports direct lesson creation.
The sidebar control remains accessible beside the logo, with section metadata editing
next to lesson creation. Videos use a 16∶9 frame. Recovery copies use the shared
accordion. Vue code is highlighted in the editor and reader with themed surfaces.

The article editor now starts directly in a blank paragraph and shares one picker
between plus and slash. Course files can be inserted from the library. App dialogs,
preview and manually opened outlines participate in contextual Back navigation.
See [navigation](ARCHITECTURE.md#contextual-navigation) and [editing](F8.md).

[Learning Content](F8.md) now connects F7 course workspaces to the Stage 5 contract.
Authors manage section outlines, edit lesson documents, recover drafts and publish
immediately to one active offering. Quick publication refuses to replace an explicit
release selection. Students open released articles and standalone resources by enrollment.
The editor, reader and [catalog](../../frontend/stories/learning/) cover the first delivery.
Scheduling, history, progression and conversations remain in F–H. A
[backend request](F8-backend-request.md) covers publication attribution.

## Loading feedback

[Loading regions](design-system/motion.md#loading-regions) smooth the transition from
initial request placeholders to results in directories, calendar, membership screens,
dialogs and session checks. The minimum visible time applies to mounted placeholders.
Cached content and query execution remain independent of it.

## Workspace navigation

The sidebar and mobile menu share role-specific [custom animated icons](design-system/motion.md#workspace-navigation-icons), including the new «Дисциплины» and «Курсы» sections. The header controls retain their existing icons.

## Workspace and form refinements

The desktop sidebar stays in view during page scrolling. Shared selects truncate long
values and expose the full option on hover or in the list. Textareas resize automatically
and form fields align at the top. Additional filters expand and collapse smoothly on
group, student, history and course screens. Offering selectors avoid repeating the year.
Select triggers keep the keyboard ring inside the field and skip refocusing after pointer
dismissal. Text links and link-style buttons share pointer and hover feedback. The offering
header uses HkAccordion to group semester, hours, credits, assessments and update time.
The workload column separates hours and credits from the individual assessments.

## F7.1 workspace improvements

The course list has quick status filters and direct links to open offerings with
active student counts. ADMIN rows include owner names. The teacher sidebar uses
«Состав групп» for membership history. Inside a course, «Потоки» are term-specific
deliveries of the reusable course. Empty courses and draft offerings guide setup.
A breadcrumb returns to the filtered list. Management menus keep completion and
archiving separate from day-to-day actions. «Студенты», «Группы» and «Изменения»
show available counts. The review link opens the proposed changes without applying
them. The student period filter uses server-side classification and resets paging.

## F7 subjects and courses

The `courses` module owns the global subject catalog at `/space/admin/subjects`, the
course directory at `/space/admin/courses` and `/space/teacher/courses`, and the student
read-only `/space/student/courses` view that replaces the former «Обучение» placeholder.
Subjects support route-backed search, pagination and create/edit dialogs. Courses use a
route-backed master-detail workspace with `page`, `search`, `status`, `subjectId` and
selected `course` query parameters; creation and editing include cover/color preview,
and activation, archiving and restoration use confirmation dialogs. ADMIN-only accounts
can manage existing courses but cannot create them because course creation requires the
`TEACHER` role.

A selected course shows its offerings with route-backed `offeringPage`, `offeringStatus`,
`offeringTermId` and selected `offering`. Offering create/edit validates optional stream
title/code, academic hours, credits and unique assessment types; activation, completion,
reopening, archiving and editing honor open terms and active-course rules from the server.
Inside an offering, a route-backed `panel` switch opens:
- `enrollments` (default): search/status/pagination via `enrollmentSearch`,
  `enrollmentStatus` and `enrollmentPage`; manual enrollment of an active student with a
  required reason; status transitions with required reason creating a standing manual
  decision; clearing a manual decision with a required reason. Admin workspaces search
  students through the admin directory and teacher workspaces through their scoped
  student directory.
- `groups`: offering group links with assigned/ended badges, end participation with
  optional reason and delete with confirmation. New assignments pick active owned groups
  with an active state in the offering term's academic year. ADMIN-only accounts can
  view/end/delete links but cannot choose arbitrary groups because no global ADMIN group
  directory exists in the contract.
- `sync`: read-only `enrollment-diff` preview with add/remove/none summary, student
  grounds, manual decisions and reasons; local selection of eligible students; explicit
  confirmation; optional sync comment. A successful sync invalidates course queries and
  clears selection. `ENROLLMENT_SYNC_CONFLICT` shows structured conflict details,
  refreshes the preview, prunes invalidated selections and requires a fresh confirmation.

The student page lists own enrollments with a status filter and hides single-page
pagination. All course queries use the `['courses']` prefix. Cover and color identifiers
from the Stage 4 demo map to the three existing bundled artwork plates and palette
tokens; no new artwork assets were added.

The F7 visual refinement keeps list-page editorial headers while opening course and
offering details directly with compact context: selecting an offering replaces the
course card with breadcrumbs, dates use Russian formatting and codes use the monospace
face. Course rows include a compact cover marker. Cover/color selection uses three visual
cover presets and color swatches instead of detached selects; legacy Stage 4 cover IDs map
to the matching artwork preset. Filter toolbars collapse under a disclosure on narrow
screens and hide reset until a filter is active. Sync separates actionable changes from
collapsed unchanged rows and localizes sync reasons; the status dialog shows the student
and current status, and helper copy avoids internal enum names.

## F6–F6.2 usability updates

The group list, each year in group details and each student history record link to the
corresponding roster. The membership section remains available in the sidebar. Directories
combine identity and contact information, expose counts, hide single-page pagination and
keep secondary filters in disclosures. Account access is independent of study status.
An uncopied temporary password prompts before dismissal via Escape, backdrop or close icon.
The explicit Done action also supports manual copying.

Enrollment defaults to an existing account. Switching to account creation retains the
email and clears obsolete validation and server errors. Rollover starts with no selection,
supports explicit batches of up to 500 and lists names for confirmation. A refreshed
preview never adds students to the teacher's selection.

## Implemented

| Stage | Available in this checkout                                                                                                                                                                                                                                                                                                                                                                             |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| F0    | One Russian route at /, isolated application providers, public configuration validation, Tailwind and checks.                                                                                                                                                                                                                                                                                          |
| F0.1  | Agent instructions, four repository skills, local browser CLI and review policy.                                                                                                                                                                                                                                                                                                                       |
| F1    | [Foundations](design-system/README.md), Paper and Night, local fonts, logo, loader, favicon and six stories.                                                                                                                                                                                                                                                                                           |
| F1.1  | [15 Hikma UI families](design-system/components.md), 15 interactive stories, form controls, portals, notification queues and [motion rules](design-system/motion.md).                                                                                                                                                                                                                                  |
| F1.2  | [Three fullscreen stories](design-system/README.md#f12-screen-review), original SVG covers, local interaction examples and browser checks. The catalog contains 25 stories after the F2.1 HkNote addition.                                                                                                                                                                                             |
| F2    | Generated [OpenAPI types](../../frontend/src/shared/api/openapi.d.ts), typed client, Pinia session coordinator, token-only localStorage with cross-tab sync, focus `/auth/me`, explicit unconfigured/offline states, centralized error policy and forced password flow.                                                                                                                                |
| F2.1  | Russian `/login` and `/change-password` screens built with Hikma UI, `HkNote`, `HikmaBackdrop`, validation, loading/error/retry states, cancel/logout and fresh-login notice after password change. Login uses one random interactive illustration, a neutral engraved divider and a temporary-password disclosure.                                                                                    |
| F3    | Protected `/space` shell with sticky header, desktop sidebar and mobile dialog navigation; role-filtered planned sections marked «Скоро» with placeholder pages; public `/` remains available to all; guarded `/space` redirects and role checks; shared theme and motion across login and shell. [Settings](ARCHITECTURE.md#appearance-settings) adds independent border and vignette choices, a preview and replay in all workspaces.                                                 |
| F3.1  | Workspace model and routes `/space/admin/…`, `/space/teacher/…`, `/space/student/…`; workspace switcher in desktop sidebar and mobile dialog; `/space` resolves last stored `hikma.workspace` or role priority; per-workspace overview and section guards; role-change recovery; breadcrumb and workspace context; shared page transitions animate route appearance while login keeps its custom wipe. |
| F4    | Teachers Management at `/space/admin/teachers`: route-backed search/status filters and pagination, responsive table, create/edit dialogs with validation, block/reactivate and reset confirmation dialogs, one-time temporary-password modal with copy, layout-matching list skeleton with animated logo loader, error/loading/empty states and centralized authenticated API client.                  |
| F5    | Academic Structure at `/space/admin/academic` and `/space/teacher/academic`: master-detail calendar with route-backed `status`, `page` and `year` parameters, compact active-year link, responsive year chooser, proportional term timeline, editable next-year draft, overlap feedback, layout-matching year and term skeletons, year create/edit/activate/close, term create/edit/close with optional reason and reopen with mandatory reason, blocking-offering feedback from Stage 4 conflicts, Russian date formatting and read-only teaching workspace even for multi-role ADMIN+TEACHER accounts. Adds the reusable 17th Hikma UI family `HkDatePicker` with Russian `дд.мм.гггг` display, ISO model, min/max bounds, keyboard navigation and touch targets. See [ADR-015](../decisions/ADR-015-frontend-academic-calendar-scope.md). |
| F6    | Students Management at `/space/admin/students` and `/space/teacher/students`: ADMIN global student directory with route-backed `page`, `search` and `isActive` filters, create without enrollment, edit profile, block/reactivate, reset password with one-time password modal, and profile details dialog with actions. TEACHER read-only directory of own-group students with route-backed account, group, academic year and membership-status filters, plus a details dialog with scoped membership history filters and pagination. Layout-matching student skeleton, empty/error/loading states, localized stable-code messages and no enrollment/transfer actions (deferred to F6.2). |
| F6.1  | Groups Management at `/space/teacher/groups`: route-backed `page`, `search`, `status`, `academicYearId` and `studyYear` filters, responsive group table with current annual state, create group together with its first annual state, edit active group, archive with confirmation, details dialog with current-year-first annual state history, add annual state with manual study year, edit study year before memberships exist, and archive an annual state when no open memberships remain. Archived groups and states stay read-only; conflicts use stable server codes. Uses the shared academic-year lookup, `HkNote` and existing Hikma UI only, plus a dedicated group list skeleton. |
| F6.2  | Memberships at `/space/teacher/memberships`: route-backed group and annual-state context (`group`, `state`, `panel`, `target`, `search`, `status`, `page`) with automatic canonical defaults, roster search/status/pagination, enrollment dialog with explicit `CREATE_NEW` and `EXISTING` modes (one-time temporary password only for a new account), membership details dialog, close and restore confirmations, transfer dialog limited to active own groups in the same open academic year, and a route-backed `?panel=rollover` panel with target state selection, preview summary and blocking reasons, eligible candidate selection, execution confirmation, conflict details and preview refresh. Archived/inactive contexts keep closing available while disabling enrollment, transfer and restore. All mutations invalidate `['memberships']` and student caches. |
| F7    | Subjects & Courses: ADMIN subjects catalog; ADMIN/TEACHER course directory and lifecycle; course offerings with lifecycle and calendar-backed term selection; offering panels for groups (assign/end/delete), enrollments (filters, manual enrollment, status changes, override clearing) and enrollment sync (diff preview, selection, confirmation, conflict refresh); read-only student courses. See [ADR-016](../decisions/ADR-016-frontend-subjects-and-courses-scope.md). |

Use the [public Storybook](https://hikma-storybook.opendeploy.ru/) as an additional
visual reference. Its revision may differ. Use repository code and documentation for
decisions and the local catalog to verify changes.

Successful login uses a 1.2s double-rimmed [circular transition](design-system/motion.md#reduced-motion-and-exceptions)
to `/space`, a validated space redirect or password change. The session watcher
navigates immediately. A disabled motion switch, reduced motion or forced colours skip
the effect.

## Accepted direction

- [Layer boundaries and state ownership](ARCHITECTURE.md) apply to the application.
  Each mount creates its own providers. Reuse shared UI and semantic tokens.
- Retain «Библиотека и Эссе», Paper by default, Night as an alternative, Lora, Golos Text
  and JetBrains Mono. Preserve accessible focus, immediate actions and reduced motion.
- Backend owns identity, authorization and [OpenAPI](../api/openapi.json).
  Frontend owns generated types, client integration, session storage and authentication UI.

## Experimental scope

The student overview, binary search lesson and teacher group run only in Storybook.
Navigation, profile placement, contextual panels, course artwork assignments, filters,
scores and draft edits are examples. They establish no routes, permissions, persistence,
product workspace specification or API requirements. Ambient cover motion is opt-in.
No visual baselines exist. Creating or updating them requires explicit approval.

## Deferred work and limitations

- F2, F2.1, F3, F3.1, F4, F5, F6, F6.1 and F6.2 provide API integration, session ownership,
  authentication screens, forced password change, a role-aware protected shell, explicit
  workspace navigation, teachers administration, the academic calendar, student
  directories, teacher group management and membership workflows. Academic management
  F6–F6.2 is complete and F7/F7.1 Subjects & Courses is implemented; F8 Learning Content is in progress. The public `/` home is intentionally available to everyone and is
  reserved for future optional games and puzzles as a separate feature.
- F6 student details are modal dialogs rather than standalone routes, so a detailed student
  URL is not deep-linkable. Teacher membership-history filters and pagination stay local to
  the details dialog; the directory filters remain route-backed. The contract has no admin
  student membership-history operation, so the ADMIN details dialog shows profile metadata
  and account state only.
- F6.1 group details and create/edit/archive flows use dialogs. The groups page consumes
  a one-time `group` query parameter to open details and retains directory filters. Archiving a group or an annual state is irreversible
  through the UI because the backend has no restore operation. Annual-state editing and
  archiving surface membership constraints from the server.
- F6.2 enroll, close, transfer and restore operations use dialogs, while rollover uses a
  route-backed panel inside `/space/teacher/memberships?panel=rollover`. Rollover requires an
  active target annual state for the next registered calendar year and a closed source
  academic year; the preview does not reserve places and a conflict refreshes the preview
  and requires a new confirmation. Enrollment is limited to 60 attempts per authenticated
  actor per minute per process and does not verify email ownership or request consent; the
  backend contract has no global student lookup.
- There is no refresh token or server logout endpoint; local logout clears the token,
  Pinia state and Vue Query cache. The token lives in localStorage and remains exposed
  to same-origin script execution. Password change uses the backend-owned
  `CURRENT_PASSWORD_INCORRECT` code for a wrong current password; all other 401
  responses clear the session.
- [Backend Stage 3.1](../CURRENT_STATE.md#stage-31--frontend-integration-readiness)
  verified local CORS. Production proxy behavior and CORS ownership need verification.
- F5 has no endpoint for term status history events or actor names. The interface shows
  the current term closure state and timestamp; `closedById` remains an internal UUID and
  is not rendered. Structured `blockingOfferings` details are preserved from documented
  Stage 4 error responses through `ApiError.details`.
- `HkDatePicker` uses a fixed Russian locale and `@internationalized/date` (now a direct
  dependency at the same version already used by Reka UI) for ISO date conversion; display
  format does not depend on the browser locale. Month/year quick typing is not provided;
  keyboard navigation uses arrows, Enter/Space, PageUp/PageDown and Shift+PageUp/PageDown.
- F7 limitations: ADMIN-only accounts cannot create courses because the backend requires
  the `TEACHER` role. There is no global ADMIN group directory in the current contract
  (`GET /teacher/groups` is TEACHER-owned), so ADMIN-only group assignment pickers are
  unavailable until a backend endpoint is added; teacher-owned selection and viewing/
  ending/deleting existing links work. There is no read endpoint for enrollment status
  history events, so the UI shows current status, status timestamp and standing override
  only. Teacher manual enrollment searches only the scoped teacher student directory;
  ADMIN uses the global student directory. The local cover/color catalog maps Stage 4
  demo identifiers to the three existing artwork plates; a richer artwork collection
  remains future work. Local manual data and demo accounts are described in
  [backend README](../../backend/README.md#demo-data-for-local-development) and
  [Stage 4 demo scenarios](../modules/subjects-courses.md#local-demo-data).
- Chromium checks do not establish cross-browser support or accessibility conformance.
  See [portal diagnostics](TESTING.md#f11-components). Hosted CI and automatic skill
  discovery in other tools have not been verified here. Automated F2.1 viewport and
  theme checks are not a substitute for human visual approval.

## Technical debt

The [lockfile](../../frontend/package-lock.json) records the current dependency tree.
`openapi-typescript` 7.13.0 declares a TypeScript 5 peer range while this project uses
TypeScript 6.0.3; [frontend/.npmrc](../../frontend/.npmrc) enables legacy peer resolution
so pinned `npm ci` remains reproducible. Review the deprecated lucide-vue-next package and
the Vue Test Utils → js-beautify → glob chain separately. An earlier local audit reported
five moderate development findings and none with `--omit=dev`. Recheck before dependency
work. Storybook warns about large iframe and axe bundles. Keep demo-only fixtures out of the
application build. The login route shares the three approved SVGs with the catalog.

## Last local verification

- 2027-01-01, workspace controls, Vue syntax highlighting and lesson video.
  Chromium on macOS, mocked API. npm run check (198 tests), npm run build-storybook,
  npm run test:foundations (9), npm run test:components (42) and npm run test:e2e
  (83) passed. Reviewed workspace and Vue listing screenshots at seven widths
  in Paper and Night. Checked 57 contrast pairs per theme and a generated
  portrait WebM in the editor and preview. Vite still warns about chunks over 500 kB.

- 2026-12-31, author workspace and media previews. Node 24.24.0, npm 11.21.3,
  Chromium on macOS. npm run check (195 tests), npm run build-storybook,
  npm run test:foundations (9), npm run test:components (42) and npm run test:e2e
  (82) passed. Reviewed the editor and media story at all seven widths in Paper
  and Night with reduced motion. Exercised panel reversal and keyboard recovery.
  Route mocks supplied a synthetic WebM. Real uploads and Safari were not retested.
  Vite still reports a main chunk above 500 kB.

- 2026-12-31, article editor and contextual history. npm run check passed
  (50 files, 195 tests), along with 80 application, 9 foundation and 42 component
  scenarios and the static Storybook build. The new creation, file selection and
  browser navigation tests use synthetic route responses in Chromium. The visual
  checks cover the seven target widths. Actual trackpad gestures and Safari remain
  unverified. The production build still reports a main chunk above 500 kB.

- 2026-12-31, F8 B–E. Node 24.24.0, npm 11.21.3, local Chromium on macOS.
  npm ci --offline, npm run check (49 files and 192 tests), 77 application tests,
  static Storybook, 9 foundations and 42 component scenarios passed. Vite still
  reports a large main chunk. Editor, listing and math bundles are lazy.
  On isolated PostgreSQL with the five Stage 5 migrations and synthetic demo users,
  tested section and lesson creation, the v2 example, draft isolation, republication,
  conflict resolution, upload, linking, version pinning, locked access, standalone
  publication, download and withdrawal. Reviewed editor and reader at all seven
  sizes in both themes with bundled fonts, a fixed example and reduced motion.
  Fixed lost clicks when leaving text controls, keyboard access to scrollable code
  and a width overflow in the typography story. The range test uses a mock WAV.
  Full-size video, real embedded providers, inline PDF across browsers, large-document
  performance, production proxies and visual approval remain unverified.

- 2026-12-31, F8 contract preparation. Node 24.24.0 and npm 11.21.3 passed
  api:generate, api:check, type-check and npm run check (47 files, 183 tests).
  Vite warned about the main chunk above 500 kB. No runtime or catalog changes.

- 2026-12-30 workspace and form changes on macOS with Chromium 160. Frontend check
  passed with 180 unit tests. All 74 application scenarios, 9 foundations and 38
  component tests passed. The local demo check covered both themes, long selections,
  filter reversals, automatic growth and shrinkage, aligned form fields and a short
  desktop viewport. At 1150×550 the sidebar stayed 486 px tall below the 64 px header.

- F7.1 on macOS, 2026-12-29, Node 24.24.0, npm 11.21.3. Frontend check passed
  with 180 Vitest tests, build, types, format, lint and API checks. Chromium passed
  74 application scenarios, 9 foundations and 36 component tests. Real local API
  checks used the Stage 4 demo roles and the ALG-26-1 roster in Chromium 160 at
  1920×1080, 1440×900, 1366×768, 1024×768, 768×1024, 390×844 and 360×800.
  Both themes used bundled fonts and the seeded course cover with reduced motion.
  Roster rows began at 565 CSS px at 1366×768 and 632 px at 390×844. No page
  overflow occurred. The management menu restored focus on Escape with motion
  enabled. The change confirmation was cancelled. No visual baselines were added.

- F7 visual refinement on macOS arm64 with Node 24.24.0 and npm 11.21.3: `npm run check`
  passed format, lint, `api:check`, type check, 46 Vitest files / 179 tests and the Vite
  build. `npm run test:e2e` passed 73 browser tests, including the visual cover/color
  radio picker and the existing F7 workflow scenarios. `npm run build-storybook`,
  `npm run test:foundations` (9 tests) and `npm run test:components` (36 tests) passed.
  Static visual inspection covered 1440×900, 1366×768 and 390×844 in Paper and Night with
  motion disabled, including course selected/offering detail, all three offering panels,
  course/offering/status/manual-enrollment dialogs, admin subjects, student courses and
  mobile filter disclosures; no horizontal overflow occurred. No visual baselines were
  created.
- F7 on macOS arm64 with Node 24.24.0, npm 11.21.3 and Playwright Chromium 1.66:
  `npm run check` passed format, lint, `api:check`, type check, 45 Vitest files / 178 tests
  and the Vite build. `npm run test:e2e` passed 73 browser tests, including 8 new
  `e2e/courses.spec.ts` scenarios covering subjects search/pagination/deep links/create/
  edit; teacher course filters/deep links/create/edit/activate/archive/restore; offering
  filters/deep links/create/edit/status lifecycle; group link assignment/end/delete;
  enrollment filters/manual enrollment/status change/override clearing; sync selection,
  conflict details and preview refresh; the ADMIN-only create restriction; and the student
  course skeleton/filter/pagination/deep links. `npm run build-storybook`,
  `npm run test:foundations` (9 tests) and `npm run test:components` (36 tests) passed; the
  icon gallery covers nine workspace symbols. No visual baselines were created.
- Latest loading-feedback, workspace-navigation and F6–F6.2 usability update
  (commit `785e39a`) on macOS arm64 with Node 24.24.0 and npm 11.21.3: `npm run check`
  passed format, lint, `api:check`, type check, 40 Vitest files / 161 tests and the Vite
  build. Browser suites (`npm run test:e2e`, `npm run test:foundations`,
  `npm run test:components`) were not re-run after these changes.
- F6.2 on macOS arm64 with Node 24.24.0, npm 11.21.3 and Playwright Chromium 1.66:
  `npm run check` passed format, lint, `api:check`, type check, 38 Vitest files / 157 tests
  and the Vite build. `npm run test:e2e` passed 61 browser tests, including 7 new
  `e2e/memberships.spec.ts` scenarios covering context selection, roster filters and deep
  links, explicit new/existing enrollment with one-time password cleanup and conflict
  handling, close/restore confirmations, transfer targets and request payload, blocked
  rollover preview, rollover selection/conflict refresh/completion, and context/roster
  skeletons with animations. Full visual acceptance covered 1920×1080, 1440×900,
  1366×768, 1024×768, 768×1024, 390×844 and 360×800 in Paper and Night for the roster and
  rollover panel, with enrollment, detail, close and transfer dialogs at 1440×900 and
  390×844 in both themes, plus reduced-motion roster (1366×768 Paper) and rollover
  (390×844 Night). No horizontal overflow occurred; dialogs fit the viewport and scroll
  internally on short mobile screens. No visual baselines were created; human design
  sign-off remains separate.
- F6.1 on macOS arm64 with Node 24.24.0, npm 11.21.3 and Playwright Chromium 1.66:
  `npm run check` passed format, lint, `api:check`, type check, 34 Vitest files / 144 tests
  and the Vite build. `npm run test:e2e` passed 54 browser tests, including 5 new
  `e2e/groups.spec.ts` scenarios covering directory filters/deep links/pagination, group
  creation with first annual state and validation, details/edit/archive/read-only
  archived state, annual-state add/edit/archive conflicts, and the animated group list
  skeleton with logo loader. Focused visual checks covered Paper and Night at 1440×900,
  1366×768 and 390×844 for the group directory, group details dialog and create-group
  form without horizontal overflow; tall mobile dialogs scroll inside their viewport
  bounds. No baselines were created; full visual acceptance remains on F6.2.
- F6 on macOS arm64 with Node 24.24.0, npm 11.21.3 and Playwright Chromium 1.66:
  `npm run check` passed format, lint, `api:check`, type check, 31 Vitest files / 136 tests
  and the Vite build. `npm run test:e2e` passed 49 browser tests, including 6 new
  `e2e/students.spec.ts` scenarios covering admin list search/filter/pagination/deep links,
  create validation with one-time password copy and cleanup, details/edit/block/activate/
  reset confirmations, the animated students skeleton with logo loader, teacher directory
  filters backed by owned groups and years, and read-only membership history filters and
  pagination. Focused visual checks covered Paper and Night at 1440×900, 1366×768 and
  390×844 for admin list, admin details dialog, admin create form, teacher list and teacher
  details dialog without horizontal overflow. The teacher filter search placeholder was
  shortened after the 1366×768 check. No baselines were created; F6 does not require full
  visual acceptance (the F6.2 gate remains pending).
- F5 on macOS arm64 with Node 24.24.0, npm 11.21.3 and Playwright Chromium 1.66:
  `npm run check` passed format, lint, `api:check`, type check, 27 Vitest files / 125 tests
  and the Vite build. `npm run test:e2e` passed 38 browser tests (2 home smoke, 31 auth,
  shell and teachers scenarios, and 5 academic scenarios covering active-year summary,
  filters/pagination/deep links, year lifecycle, term lifecycle with blockers and reopen
  reasons, read-only multi-role teaching workspace and pending-list skeleton). The
  regenerated OpenAPI types match the backend snapshot. `npm run build-storybook` passed
  with 26 stories; `npm run test:foundations` passed 8 tests and `npm run test:components`
  passed 35 tests.
  F5 visual review covered Paper and Night at 1920×1080, 1440×900, 1366×768, 1024×768,
  768×1024, 390×844 and 360×800 without horizontal overflow, a reduced-motion 1366×768
  check, the create-year dialog at 1440×900 Paper and the blocking-offerings dialog at
  390×844 Night. The review fixed cramped term cards in the split desktop layout and a
  stretched filter reset button. `HkDatePicker` was inspected open in Paper and Night at
  1440×900 and 390×844 plus a 360px coarse-pointer target check (44px cells) and bounded
  min/max dates; no baselines were created.
  Login transition frames were inspected on desktop in Paper and on mobile in Night,
  including a scrolled 360×540 viewport. The prior login review covered both themes at
  all seven review sizes with reduced motion. All three illustrations were checked at
  1366×768 with pointer movement and form focus.
- F2/F2.1/F3/F3.1/F4 previously passed 22 Vitest files / 111 tests, 33 browser tests,
  8 Foundations tests and 34 component suite tests.
- F1.2 previously passed 53 Vitest tests, 2 application browser tests, 8 Foundations tests
  and 34 component suite tests; its screen subset passed after the contents highlight fix.
- M0 is documentation-only. Node 24.24.0 and npm 11.21.3 matched
  [.nvmrc](../../frontend/.nvmrc) and [packageManager](../../frontend/package.json).
