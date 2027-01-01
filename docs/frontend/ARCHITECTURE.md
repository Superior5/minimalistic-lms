# Frontend architecture

The ESM entry `src/main.ts` mounts the app built in `src/app/index.ts`. Each factory call creates its own router, Pinia and QueryClient with default cache policies. Tests supply memory history to the same factory. The browser uses HTML5 history under Vite BASE_URL. A host must serve index.html on client route reloads. Global CSS imports Tailwind 4 via the Vite plugin. The [F1 style entry](design-system/README.md) combines shared tokens, local fonts and type classes. Brand SFCs import leaf motion on demand. The local Storybook preview imports global CSS via stories/catalog.css and extends source discovery to story files. Stories and their fixtures stay outside src. Only the screen stories opt into the spacing-free wrapper via parameters.screen. The preview still applies the toolbar theme. Vue DevTools stays available in application development and is omitted from npm run storybook.

## Imports

Dependencies flow down app → pages → modules → shared. Skipping layers is allowed. App owns composition and routing. Pages compose domain capabilities. Shared code has no knowledge of pages, modules or providers. Add a module only with its first real feature. Expose a small index.ts and keep api, model, ui and lib private where present.

For a future users module, a page may import from `@/modules/users` or `../../modules/users/index.ts`. Importing `@/modules/users/model` from a page bypasses the public API. A groups module may never import users directly. Within users use relative imports such as `../model` from ui. Never import the module's own public index internally.

[ESLint](../../frontend/tooling/layers.ts) checks literal imports, re-exports and dynamic imports in application scripts. Keep paths static so ESLint can inspect them. The @ alias maps to src in both TypeScript and Vite.

## Shared UI

[Hikma UI](design-system/components.md) owns each family under src/shared/ui with a named index.ts export. Keep the public surface small and dependencies local. FormField uses instance-scoped injection. Portals mirror their nearest theme and Toast queues live inside providers. Storybook is the only composition surface for these examples. Business validation and persistence remain outside shared UI.

## Login presentation

The router loads [LoginPage](../../frontend/src/pages/auth/LoginPage.vue) on demand.
It uses the auth module's real LoginForm and session states. The password-change page
keeps AuthLayout. Theme and motion come from the shared settings module, apply to
`document.documentElement` and persist separately from the access token.
[LoginIllustration](../../frontend/src/pages/auth/LoginIllustration.vue) selects a
single illustration once per mount. [Shared artwork](../../frontend/src/shared/artwork/)
owns the three reviewed SVGs and namespaces their IDs, references and animation names
for login and the Storybook cover adapter. Only bundled SVG markup reaches v-html.
Catalog fixtures and ambient playback stay in Storybook.

After a successful login the application's existing session watcher owns the single
redirect to the workspace or password change. LoginForm clears the password and emits a
payload-free success event. Only that event can opt the outgoing login view into the
[route transition](../../frontend/src/app/App.vue). The destination mounts immediately.
Vue keeps the inert outgoing DOM for the visual effect and releases it on completion,
cancellation, interaction, visibility change or teardown. Session restoration, retry and
other navigations skip the effect. Other routes use the shared
[page transition helper](../../frontend/src/shared/motion/pageTransition.ts): a short
opacity/rise entrance on `App.vue` and nested `SpaceLayout` content, keyed by path
without query, skipped on the login route (`meta.pageTransition = 'none'`) and disabled
for reduced motion, forced colours or the shared motion switch.

## State and integration

Keep shared client state in Pinia and remote data in Vue Query. Component drafts and isolated story fixtures can stay local. Future workspace selection and list parameters belong in routes. The server determines roles, permissions, ownership and business constraints. Preserve multiple roles and historical records. Request missing contracts through the backend session.

The only application setting is optional public `VITE_API_BASE_URL`. Startup validates an explicit HTTP(S) URL and rejects empty or malformed values without echoing input. Keep it independent of Vite `BASE_URL`. The local API starts at `http://127.0.0.1:3100`, with business routes such as `/auth/login` at the root. Only Swagger uses `/api/docs` and `/api/docs-json`. When the setting is absent, the client starts in an explicit `unconfigured` state: the public home page still opens, while auth and future protected screens explain that the API address is missing. There is no implicit localhost fallback.

## API client and session

The [backend-owned snapshot](../api/openapi.json) remains the source of truth. `npm run api:generate` writes tracked types to [src/shared/api/openapi.d.ts](../../frontend/src/shared/api/openapi.d.ts); `npm run api:check` regenerates in isolation and fails if the tracked file is stale without overwriting it. Do not hand-edit the generated file. Shared HTTP primitives live in [src/shared/api](../../frontend/src/shared/api/) and use `openapi-fetch` with the generated `paths`; the client sends an explicit Bearer header, never cookies, and combines request cancellation with the session signal.

The first module is [src/modules/auth](../../frontend/src/modules/auth/). It owns the auth API wrapper, Pinia auth store, session coordinator and login/password-change forms. `createApplication` creates isolated providers, provides the coordinator to pages and composes the routes `/`, `/login`, `/change-password` and `/space/**`. The coordinator is the only owner of session transitions:

- Only the access token is stored in `localStorage` under `hikma.accessToken`. Identity, roles and `mustChangePassword` stay in memory and are validated with `GET /auth/me` at startup with a stored token and on window focus/visibility return. Concurrent validation calls share one in-flight request. A `storage` event synchronizes token additions and removals between tabs.
- States are `unconfigured`, `checking`, `anonymous`, `authenticated`, `password-change-required` and `offline`. Storage failures and offline startup preserve the token and show an explicit retry state. Network failures during background refresh preserve the current authenticated session.
- Local logout or session expiry cancels active requests by aborting the session signal, increments the session epoch so late responses are ignored, clears the Vue Query cache and updates Pinia. A successful password change discards the revoked token, clears the session, records the `password-changed` notice and requires a fresh login.
- The router waits for initialization. A temporary-password session is confined to `/change-password`; direct navigation and reloads redirect there. Anonymous visits to `/change-password` or protected `/space/**` routes redirect to `/login` (protected visits retain a validated `/space` redirect query); authenticated sessions leaving `/login` or `/change-password` go to the safe redirect or `/space`. The public home `/` stays accessible to authenticated users with a "Перейти к работе" action. Cancelling a forced change logs out locally and returns to `/login`.
- `POST /auth/login` reads roles as an array and checks `user.mustChangePassword` immediately. `GET /auth/me` supplies the current `IdentityView`, including `isActive`; permissions are never derived from JWT claims. On `POST /auth/change-password`, `401` with `CURRENT_PASSWORD_INCORRECT` keeps the session and marks the current password as wrong; any other `401` clears the session and requires a fresh login. No extra session probe is sent.
- The central error policy preserves the session for non-restricted 403 responses, network failures and validation errors; `403 PASSWORD_CHANGE_REQUIRED` enters the restricted state; validation `message` values (string or array) are shown without matching prose; unknown codes fall back by HTTP status. Login and forced-change forms never log credentials or tokens.

See [ADR-009](../decisions/ADR-009-frontend-session-and-api-integration.md) for the accepted session and integration decision. There is still no server logout or refresh operation. Tests use MSW in Vitest and Playwright route mocks; no real credentials or student data are required.

## Application shell and settings

[ADR-010](../decisions/ADR-010-application-shell-and-shared-settings.md) defines the protected shell under the technical `/space` prefix without using "Пространство" as an interface label; [ADR-011](../decisions/ADR-011-workspace-model-and-navigation.md) defines the workspace model. [src/pages/space/SpaceLayout.vue](../../frontend/src/pages/space/SpaceLayout.vue) composes a sticky header with logo, theme/motion controls, account menu and mobile dialog navigation, a desktop sidebar with workspace switcher and role-scoped sections, and a shared main region. Workspaces are `admin` («Администрирование»), `teacher` («Преподавание») and `student` («Обучение»), with routes `/space/<workspace>` and `/space/<workspace>/<section>`. `/space` resolves the last stored workspace (`hikma.workspace`) or the priority conflict `ADMIN → TEACHER → STUDENT`; switching always opens the target workspace overview. [OverviewPage](../../frontend/src/pages/space/OverviewPage.vue) shows workspace greeting, description, account/roles and its planned-section cards without fake data. [PlaceholderPage](../../frontend/src/pages/space/PlaceholderPage.vue) includes a workspace breadcrumb and marks future sections "Скоро" with their roadmap stage. The public home remains available to every visitor; games and puzzles there are a deferred separate feature.

On desktop the sidebar sticks below the 4rem header and occupies the remaining dynamic viewport height. Its inner column scrolls independently on shorter screens. The mobile menu remains a dialog.

[src/modules/settings](../../frontend/src/modules/settings/) owns Pinia appearance state and its controller. `hikma.theme`, `hikma.motion`, `hikma.border` and `hikma.flower` live separately from `hikma.accessToken`; logout does not remove them. Theme applies to `document.documentElement` (paper default); motion follows `prefers-reduced-motion` until the user overrides it; storage events sync tabs. [src/modules/space](../../frontend/src/modules/space/) owns workspace/section metadata and the `hikma.workspace` preference. Route guards enforce `meta.requiresAuth`, workspace and role access, safe `/space` redirects and workspace-overview fallbacks; the role-change watcher moves a user out of a workspace that is no longer allowed, while the session watcher owns post-login navigation and keeps the login exit transition intact. Root and workspace child views use the shared page transition helper, each under a single keyed transition host element so pages with provider or fragment roots still animate and pending queries never gate the entrance; nested transitions key by route path without query so list/filter changes do not replay them, and `meta.pageTransition` can select `rise`, `fade` or `none`.

### Appearance settings

Each protected workspace has a lazy `/space/<workspace>/settings` route with
the same access rules as its overview. The sidebar footer and mobile navigation
link to this page separately from academic sections. All controls share the
existing settings store and controller. Border and flower values are validated
against [the shared options](../../frontend/src/shared/brand/ornaments.ts).
Missing or unsupported values fall back to braid and rosette independently.
Storage events synchronize tabs. Preferences are browser-local across accounts
and workspaces. When storage is unavailable, the current mount keeps its choices.
The shell provides reactive flower and motion state via `ornamentKey` so domain
modules can render dividers without importing the settings module.
The root App provides a single bloom schedule per application instance.
The first workspace mount starts both timers. The page divider gets a separate
one-time entrance when it first appears, even after an overview without one.
Route components replace their drawings without restarting either timer.
See [workspace ornaments](design-system/README.md#workspace-ornaments).

## Domain modules and authenticated API

[ADR-012](../decisions/ADR-012-authenticated-api-client-for-domain-modules.md) centralizes authenticated API access in [shared/api/authenticated.ts](../../frontend/src/shared/api/authenticated.ts) and provides it through `apiKey`. The auth coordinator exposes token/epoch/signal context and handles 401 expiry and `403 PASSWORD_CHANGE_REQUIRED`; domain modules wrap typed `openapi-fetch` calls with `AuthenticatedApi.request` instead of importing `modules/auth`. The first domain module is [src/modules/teachers](../../frontend/src/modules/teachers/): `/space/admin/teachers` uses Vue Query with route-backed `page`, `search` and `isActive` filters, Hkma dialogs for create/edit, block and reset confirmations, and a one-time temporary-password dialog. While the list is pending it renders `TeacherListSkeleton`, which pairs the animated `HikmaLoader` status with desktop/mobile-matched skeleton rows; dialog details use `HikmaLoader` directly. List endpoints and responses come from the backend OpenAPI contract.

[src/modules/academic](../../frontend/src/modules/academic/) owns the F5 calendar API, query/validation/date/error models and UI. [AcademicPage](../../frontend/src/pages/space/AcademicPage.vue) composes it for `/space/admin/academic` and `/space/teacher/academic`; the administration workspace enables mutations for server-identity ADMIN, while the teaching workspace stays read-only for every account, including multi-role ADMIN+TEACHER accounts ([ADR-015](../decisions/ADR-015-frontend-academic-calendar-scope.md)). The master-detail screen keeps `status`, `page` and `year` in route query, shows the active year summary, reuses layout-matching year/term skeletons, and invalidates the `['academic']` Vue Query prefix after each mutation. `AcademicStatusDialog` shows server business errors by stable code and renders `blockingOfferings` from `ApiError.details`. Calendar date fields use the shared [HkDatePicker](../../frontend/src/shared/ui/date-picker/) family: a Russian-locale Reka UI Calendar popover with ISO `YYYY-MM-DD` string model, `дд.мм.гггг` display, optional `minDate`/`maxDate`, keyboard navigation, focus return and Paper/Night tokens.

[src/modules/students](../../frontend/src/modules/students/) owns the F6 student directories for ADMIN and TEACHER. [StudentsPage](../../frontend/src/pages/space/StudentsPage.vue) selects the workspace mode from the route and composes the module's public export; the module never imports the sibling `space` module. The ADMIN workspace at `/space/admin/students` keeps `page`, `search` and `isActive` in route query, while the TEACHER workspace at `/space/teacher/students` also keeps `groupId`, `academicYearId` and `membershipStatus` (default `ACTIVE`) in route query. Teacher group and academic-year choices load from the existing owned-group endpoints. Student details are modal dialogs (`AdminStudentDetailDialog`, `TeacherStudentDetailDialog`) rather than separate routes; the teacher dialog loads the limited identity and owned-group membership history with local filters and pagination. ADMIN dialogs cover create/edit forms, block/reactivate and password-reset confirmations, and one-time password display with copy. The teacher workspace is read-only and exposes no enrollment, close, transfer, restore or rollover actions, which belong to F6.2. All student queries and mutations use the `['students']` Vue Query prefix; temporary passwords live only in dialog state and are never logged or persisted.

[src/modules/groups](../../frontend/src/modules/groups/) owns the F6.1 teacher group management API, query/validation/error/status models and UI. [GroupsPage](../../frontend/src/pages/space/GroupsPage.vue) mounts the module for `/space/teacher/groups`. The directory keeps `page`, `search`, `status` (default `ACTIVE`), `academicYearId` and `studyYear` in route query and shows each group's current active annual state. Group details open in a dialog with the current annual state first, followed by the remaining states in reverse calendar order, and create/edit group, add/edit annual state and archive confirmations use separate dialogs on top of the directory. Allowed academic years come from the shared `/academic-years` lookup and exclude closed years already linked to the group. Group mutations invalidate `['groups']`, `['students']` and `['memberships']` to refresh group labels and year choices. The module uses the existing Hikma UI families only.

[src/modules/memberships](../../frontend/src/modules/memberships/) owns the F6.2 membership API, context/query/validation/error/rollover models and UI. [MembershipsPage](../../frontend/src/pages/space/MembershipsPage.vue) mounts the module for `/space/teacher/memberships`. The screen reads all pages of owned group summaries and loads annual states for the chosen group, stores `group`, `state`, `panel`, `target`, `search`, `status` and `page` in route query, and canonicalizes defaults into the URL. The roster shows membership periods with row actions; membership details, enrollment, close, transfer and restore use focused dialogs, while rollover uses the route-backed `?panel=rollover` view with its own preview query, target selection, candidate checkboxes, confirmation, conflict details and preview refresh. Enrollment mode is explicit and `CREATE_NEW` shows a one-time password only in dialog state. Archived groups, inactive annual states and closed years keep closing available while disabling enrollment, transfer and restore in the UI as well as on the server. Membership mutations invalidate `['memberships']` lists/details/previews and student caches. The module uses the existing Hikma UI families and the shared membership list skeleton pattern.

[src/modules/courses](../../frontend/src/modules/courses/) owns F7 subjects, courses, offerings, group links, enrollments, enrollment sync and the student course projection. [SubjectsPage](../../frontend/src/pages/space/SubjectsPage.vue) composes the ADMIN catalog at `/space/admin/subjects` with route-backed `page` and `search`. [CoursesPage](../../frontend/src/pages/space/CoursesPage.vue) selects the ADMIN directory at `/space/admin/courses`, the TEACHER directory at `/space/teacher/courses`, or the read-only STUDENT view at `/space/student/courses`. Course directories keep `page`, `search`, `status`, `subjectId` and selected `course` in route query, use `CourseListSkeleton`/`CourseTable`, and replace the list with `CourseDetailPanel` plus `OfferingsSection` while a course is selected; ADMIN-only accounts see existing courses but cannot create one because `POST /courses` requires the `TEACHER` role. Subject, course and offering forms validate client input, map stable server error codes and preview cover/color combinations with `CourseCover`: the course form offers three visual presets backed by the existing bundled artwork plates (legacy Stage 4 IDs map to the matching preset) and color swatches from existing palette tokens. Detail screens hide the list-page header and ornament; selecting an offering replaces the course card with breadcrumbs and a compact offering header. Course list shortcuts use the scoped `openOfferings` projection and clear nested enrollment filters.

A selected course lists offerings with route-backed `offeringPage`, `offeringStatus`, `offeringTermId` and selected `offering`; forms use the shared academic-year/term calendar lookups filtered to open periods for creation. A selected offering shows `OfferingDetailPanel` and route-backed panels (`panel=enrollments|groups|sync`) through `OfferingPanels`: enrollments use `enrollmentSearch`, `enrollmentStatus` and `enrollmentPage` with manual-enrollment, status-change and override-clear dialogs; groups use active owned groups and states for assignment, optional end reason and delete confirmation; sync renders `enrollment-diff`, separates actionable changes from collapsed unchanged rows, localizes sync reasons, keeps selection local, confirms selected items transactionally, displays structured `ENROLLMENT_SYNC_CONFLICT` details, refreshes the preview and clears the confirmation. Because `GET /teacher/groups` is TEACHER-owned, ADMIN-only accounts cannot open the owned-group assignment picker and see an explanatory note instead. OfferingPanels shares the group and enrollment-diff query keys with its child panels. Background reads supply active counters, current group codes and the change notice. Only the sync panel submits confirmed changes. Student courses keep `page`, `period` and `status` in route query and hide single-page pagination. All module queries use the `['courses']` Vue Query prefix and mutations invalidate it; see [ADR-016](../decisions/ADR-016-frontend-subjects-and-courses-scope.md).

### Roster navigation and selection

Group and student history links use the named teacher memberships route with `group` and
`state` identifiers. History also sets the period status. Explicit unmatched identifiers
show an unavailable state. Legacy state-only links resolve across groups. Other active
groups' years are fetched when the transfer dialog opens. The rollover calendar loads on
demand. A missing target links to group details via the consumed `group` parameter.

Enrollment uses native radio controls for the two explicit API modes. The preview query
owns eligibility and the panel owns the selected membership IDs. A preview change closes
confirmation and intersects the previous selection with eligible IDs. A context change,
successful operation or uncertain network result clears the selection. Failed refreshes
block submission. Every batch needs a fresh confirmation and is limited to 500 IDs.

### Calendar presentation

The selected year remains route-backed. Below the xl breakpoint the local year
chooser collapses on selection and returns focus to its trigger. The timeline
orders terms by start date independently of their numbers, uses inclusive UTC
date arithmetic for widths and marks today in Europe/Moscow for the active year.
Gaps have no inferred vacation status. The new-year shortcut shifts the selected
year's dates by one calendar year into an editable draft. It never writes terms.
Term drafts suggest a start after the last term and check overlaps against the
loaded terms. The server still validates all writes. Activation waits for a
successful active-year lookup with no active year. Closing remains explicit.

## F2 integration requirements

Backend Stage 3.1 provides the versioned [OpenAPI snapshot](../api/openapi.json). The [backend workflow](../../.github/workflows/backend-openapi.yml) checks the snapshot twice, and frontend CI includes it in path filters and runs `api:check` through `npm run check`.

| Operation                  | Contract and implications                                                                                                                                                                                                                                                                              |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| POST /auth/login           | 201 LoginView contains accessToken and user (LoginUser). Read roles as an array and check user.mustChangePassword immediately. Invalid credentials return 401.                                                                                                                                         |
| GET /auth/me               | 200 IdentityView is the current identity directly and includes isActive. Roles can change. Avoid deriving identity or permissions from JWT claims.                                                                                                                                                     |
| POST /auth/change-password | 201 PasswordChanged contains a message. Changing the password revokes all existing tokens for the account across devices. A wrong current password returns 401 with `code: CURRENT_PASSWORD_INCORRECT`; missing, expired or revoked tokens and version conflicts return generic 401 without that code. |

Workspace metadata mirrors the roadmap sections: administration has teachers, calendar, students, subjects and courses; teaching has calendar, courses, students, groups and memberships; learning has courses. Unknown routes fall back to `/`; role-forbidden workspaces redirect to the resolved workspace overview with a visible notice; unknown sections inside an allowed workspace redirect to that workspace overview.

See the [controller](../../backend/src/auth/auth.controller.ts), [service](../../backend/src/auth/auth.service.ts),
[guard](../../backend/src/auth/guards/jwt-auth.guard.ts), [identity ADR](../decisions/ADR-001-user-role-model.md)
and [revocation ADR](../decisions/ADR-005-jwt-token-invalidation.md). ApiError.message can be a string or string array. ApiError.code is optional and open-ended; the snapshot documents `CURRENT_PASSWORD_INCORRECT` for a wrong current password on the change operation.

The compiler checks generated nullable `allOf` fields in [src/shared/api/contract.test.ts](../../frontend/src/shared/api/contract.test.ts): `GroupView.currentAcademicYear` is `StateView | null` and `Candidate.student` is `StudentIdentity | null`. `openapi-typescript` currently declares a TypeScript 5 peer range while this project uses TypeScript 6; [frontend/.npmrc](../../frontend/.npmrc) enables legacy peer resolution so pinned `npm ci` remains reproducible.

## Contextual navigation

[Contextual history](../../frontend/src/app/navigation.ts) wraps Vue Router history per
application. Opening a course, offering, academic year, section or lesson pushes a route.
Search and canonical filter updates replace the current entry. A close action can use
returnTo to consume a matching parent entry or replace a deep link.

HkDialog and local views using [useBackLayer](../../frontend/src/shared/navigation.ts)
register a same-location entry for each live surface. Back closes the most recent one
before invoking route guards for a real navigation. Manual dismissal consumes the
entry and navigation waits for that pop. The stack contains callbacks in memory only.
Forward restores route destinations. It does not replay a transient confirmation.
Typing, formatting and autosave do not add navigation steps. The lesson guard flushes
changes before switching documents and leaves the editor open on save failure.

The desktop workspace menu stores its ordinary open state in SpaceLayout. Author
materials start with a separate closed menu state, reset when leaving or changing
the course. The outline belongs to LearningWorkspace and stays mounted while hidden.
Both panels become inert immediately when closed. Width, grid tracks and opacity
follow the motion preference. The mobile workspace dialog keeps its own state.

## Learning Content

[CoursesPage](../../frontend/src/pages/space/CoursesPage.vue) composes F7 slots with the
lazy [learning workspace](../../frontend/src/modules/learning/). Existing course queries
stay intact. Selecting materials adds materials=1 and section/lesson IDs. Students add
enrollment from StudentCourseView. The page supplies the authenticated identity, active
workspace, teacher capability and course/active offering loader. Vue Query keys include
the actor, workspace and course or enrollment. Lesson reads use separate draft and
publication keys. The editor keeps a local copy. Leaving a lesson flushes pending edits.
The application removes account-scoped recovery records on identity loss.

[Editor design](F8.md#editing-model) uses recursive Vue controls with ProseMirror inline
regions. Code, math and editing dependencies load separately. The shared reader renders
literal user text, passes LaTeX to restricted KaTeX and renders only highlight.js output
as highlighted HTML. [Syntax rendering](../../frontend/src/modules/learning/model/syntax.ts)
tokenizes the whole file to preserve Vue script and style context. The reader balances
generated spans at line boundaries. The editor uses the same escaped output in an
inert visual layer behind HkTextarea. The textarea remains the only input and supplies
literal text in forced colors. YouTube and Vimeo references use restricted frames. Other valid
HTTPS embeds keep a link. The [media worker](../../frontend/public/lesson-media.js) handles
only temporary __lesson_media__/ paths. It asks the initiating page for a stream through
a MessageChannel. The page performs each authenticated read, including Range. The worker
stores neither credentials nor bytes. Serve the worker under the application base on
HTTPS or loopback. Inline PDF and image previews use revocable blob URLs.
