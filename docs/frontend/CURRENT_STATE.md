# Frontend state

Updated 2026-12-20. **Next functional stage — F3 Application Shell.** F2 and F2.1 are
implemented; the [shared state](../CURRENT_STATE.md) tracks backend stages independently.
See [API client and session](ARCHITECTURE.md#api-client-and-session) and
[ADR-009](../decisions/ADR-009-frontend-session-and-api-integration.md).

## Implemented

| Stage | Available in this checkout                                                                                                                                                                                                                                                                                                |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F0    | One Russian route at /, isolated application providers, public configuration validation, Tailwind and checks.                                                                                                                                                                                                             |
| F0.1  | Agent instructions, four repository skills, local browser CLI and review policy.                                                                                                                                                                                                                                          |
| F1    | [Foundations](design-system/README.md), Paper and Night, local fonts, logo, loader, favicon and six stories.                                                                                                                                                                                                              |
| F1.1  | [15 Hikma UI families](design-system/components.md), 15 interactive stories, form controls, portals, notification queues and [motion rules](design-system/motion.md).                                                                                                                                                     |
| F1.2  | [Three fullscreen stories](design-system/README.md#f12-screen-review), original SVG covers, local interaction examples and browser checks. The catalog contains 25 stories after the F2.1 HkNote addition.                                                                                                                |
| F2    | Generated [OpenAPI types](../../frontend/src/shared/api/openapi.d.ts), typed client, Pinia session coordinator, token-only localStorage with cross-tab sync, focus `/auth/me`, explicit unconfigured/offline states, centralized error policy and forced password flow.                                                   |
| F2.1  | Russian `/login` and `/change-password` screens built with Hikma UI, `HkNote`, `HikmaBackdrop`, validation, loading/error/retry states, cancel/logout and fresh-login notice after password change. The login backdrop supports approved ambient/pointer motion with a `Движение фона` switch and reduced-motion default. |

Use the [public Storybook](https://hikma-storybook.opendeploy.ru/) as an additional
visual reference. Its revision may differ. Use repository code and documentation for
decisions and the local catalog to verify changes.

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

- F2 and F2.1 provide API integration, session ownership, authentication screens and
  forced password change. There is no application shell, workspace, navigation or
  business screen yet; those belong to F3, F3.1 and later stages.
- There is no refresh token or server logout endpoint; local logout clears the token,
  Pinia state and Vue Query cache. The token lives in localStorage and remains exposed
  to same-origin script execution. The backend request for a stable password-change
  error code is still pending; the temporary `/auth/me` probe is active.
- [Backend Stage 3.1](../CURRENT_STATE.md#stage-31--frontend-integration-readiness)
  verified local CORS. Production proxy behavior and CORS ownership need verification.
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
work. Storybook warns about large iframe and axe bundles. Keep catalog assets out of the
application build.

## Last local verification

- F2/F2.1 on macOS arm64 with Node 24.24.0, npm 11.21.3 and Playwright Chromium 1.66:
  `npm run check` passed format, lint, `api:check`, type check, 16 Vitest files / 87 tests
  and the Vite build. `npm run test:e2e` passed 13 browser tests (2 home smoke and 11 auth
  scenarios, including login backdrop motion, reduced-motion opt-in and paper/night review
  viewports). `npm run build-storybook` passed with 25 stories; `npm run test:foundations`
  passed 8 tests and `npm run test:components` passed 34 tests.
  Temporary screenshots of login and change-password were inspected in paper/night at
  1440×900 and 390×844. No baselines were created; human visual approval remains separate.
- F1.2 previously passed 53 Vitest tests, 2 application browser tests, 8 Foundations tests
  and 34 component suite tests; its screen subset passed after the contents highlight fix.
- M0 is documentation-only. Node 24.24.0 and npm 11.21.3 matched
  [.nvmrc](../../frontend/.nvmrc) and [packageManager](../../frontend/package.json).
