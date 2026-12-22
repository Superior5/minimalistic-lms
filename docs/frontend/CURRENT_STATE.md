# Frontend state

Updated 2026-12-22. **Next functional stage — F5 Academic Structure.** F3, F3.1 and F4
Teachers Management are implemented; the [shared state](../CURRENT_STATE.md) tracks
backend stages independently. See [API client and session](ARCHITECTURE.md#api-client-and-session),
[application shell and settings](ARCHITECTURE.md#application-shell-and-settings),
[domain modules](ARCHITECTURE.md#domain-modules-and-authenticated-api),
[ADR-009](../decisions/ADR-009-frontend-session-and-api-integration.md),
[ADR-010](../decisions/ADR-010-application-shell-and-shared-settings.md),
[ADR-011](../decisions/ADR-011-workspace-model-and-navigation.md) and
[ADR-012](../decisions/ADR-012-authenticated-api-client-for-domain-modules.md).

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
| F3    | Protected `/space` shell with sticky header, desktop sidebar and mobile dialog navigation; role-filtered planned sections marked «Скоро» with placeholder pages; public `/` remains available to all; guarded `/space` redirects and role checks; shared theme/motion settings persisted separately from the token and applied across login and shell.                                                 |
| F3.1  | Workspace model and routes `/space/admin/…`, `/space/teacher/…`, `/space/student/…`; workspace switcher in desktop sidebar and mobile dialog; `/space` resolves last stored `hikma.workspace` or role priority; per-workspace overview and section guards; role-change recovery; breadcrumb and workspace context; shared page transitions animate route appearance while login keeps its custom wipe. |
| F4    | Teachers Management at `/space/admin/teachers`: route-backed search/status filters and pagination, responsive table, create/edit dialogs with validation, block/reactivate and reset confirmation dialogs, one-time temporary-password modal with copy, layout-matching list skeleton with animated logo loader, error/loading/empty states and centralized authenticated API client.                  |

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

- F2, F2.1, F3, F3.1 and F4 provide API integration, session ownership, authentication
  screens, forced password change, a role-aware protected shell, explicit workspace
  navigation and teachers administration. Remaining academic screens belong to F5–F6.2
  and later stages. The public `/` home is intentionally available to everyone and is
  reserved for future optional games and puzzles as a separate feature.
- There is no refresh token or server logout endpoint; local logout clears the token,
  Pinia state and Vue Query cache. The token lives in localStorage and remains exposed
  to same-origin script execution. Password change uses the backend-owned
  `CURRENT_PASSWORD_INCORRECT` code for a wrong current password; all other 401
  responses clear the session.
- [Backend Stage 3.1](../CURRENT_STATE.md#stage-31--frontend-integration-readiness)
  verified local CORS. Production proxy behavior and CORS ownership need verification.
- Backend Stage 4 routes are in the updated [OpenAPI snapshot](../api/openapi.json), but their frontend screens/modules are not connected yet. Local manual data and demo accounts are described in [backend README](../../backend/README.md#demo-data-for-local-development) and [Stage 4 demo scenarios](../modules/subjects-courses.md#local-demo-data); regenerate tracked API types with `npm run api:generate` before building those modules.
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

- F2/F2.1/F3/F3.1/F4 on macOS arm64 with Node 24.24.0, npm 11.21.3 and Playwright Chromium 1.66:
  `npm run check` passed format, lint, `api:check`, type check, 22 Vitest files / 111 tests
  and the Vite build. `npm run test:e2e` passed 33 browser tests (2 home smoke and 31 auth,
  shell and teachers scenarios, including teacher list filters/pagination, create/edit,
  one-time password copy/cleanup, block/activate/reset confirmations, anchored menus and
  selects during scroll, modal veil and header-menu layering, immediate page transition
  with list skeleton/logo loader during a pending request, workspace routes, page
  transitions and paper/night review viewports). `npm run build-storybook` passed with 25
  stories; `npm run test:foundations` passed 8 tests and `npm run test:components` passed
  34 tests.
  Login transition frames were inspected on desktop in Paper and on mobile in Night,
  including a scrolled 360×540 viewport. The prior login review covered both themes at
  all seven review sizes with reduced motion.
  All three illustrations were checked at 1366×768 with pointer movement and form focus.
  No baselines were created.
- F1.2 previously passed 53 Vitest tests, 2 application browser tests, 8 Foundations tests
  and 34 component suite tests; its screen subset passed after the contents highlight fix.
- M0 is documentation-only. Node 24.24.0 and npm 11.21.3 matched
  [.nvmrc](../../frontend/.nvmrc) and [packageManager](../../frontend/package.json).
