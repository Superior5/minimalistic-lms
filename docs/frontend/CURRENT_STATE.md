# Frontend state

Updated 2026-12-19 for [M0 handoff](AI_ONBOARDING.md). **Next functional stage — F2
API Integration & Auth.** Start with [open decisions](ARCHITECTURE.md#questions-before-f2-implementation).
The [shared state](../CURRENT_STATE.md) tracks backend stages independently.

## Implemented

| Stage | Available in this checkout |
| --- | --- |
| F0 | One Russian route at /, isolated application providers, public configuration validation, Tailwind and checks. |
| F0.1 | Agent instructions, four repository skills, local browser CLI and review policy. |
| F1 | [Foundations](design-system/README.md), Paper and Night, local fonts, logo, loader, favicon and six stories. |
| F1.1 | [15 Hikma UI families](design-system/components.md), 15 interactive stories, form controls, portals, notification queues and [motion rules](design-system/motion.md). |
| F1.2 | [Three fullscreen stories](design-system/README.md#f12-screen-review), original SVG covers, local interaction examples and browser checks. The catalog contains 24 stories. |

Use the [public Storybook](https://hikma-storybook.opendeploy.ru/) as an additional
visual reference. Its revision may differ. Use repository code and documentation for
decisions and the local catalog to verify changes.

## Accepted direction

- [Layer boundaries and state ownership](ARCHITECTURE.md) apply to the application.
  Each mount creates its own providers. Reuse shared UI and semantic tokens.
- Retain «Библиотека и Эссе», Paper by default, Night as an alternative, Lora, Golos Text
  and JetBrains Mono. Preserve accessible focus, immediate actions and reduced motion.
- Backend owns identity, authorization and [OpenAPI](../api/openapi.json).
  Frontend owns client integration and future generated types.

## Experimental scope

The student overview, binary search lesson and teacher group run only in Storybook.
Navigation, profile placement, contextual panels, course artwork assignments, filters,
scores and draft edits are examples. They establish no routes, permissions, persistence,
product workspace specification or API requirements. Ambient cover motion is opt-in.
No visual baselines exist. Creating or updating them requires explicit approval.

## Deferred work and limitations

- F2 design can begin. The application validates an optional API URL but has no HTTP
  client, generated API types, authentication, session storage or business screens.
  Authentication UI is F2.1. Shell and workspace behavior belong to F3 and F3.1.
  See the [roadmap](ROADMAP.md) and [planned checks](TESTING.md#planned-f2-contract-checks).
- [Backend Stage 3.1](../CURRENT_STATE.md#stage-31--frontend-integration-readiness)
  verified local CORS. Production proxy behavior and CORS ownership need verification.
  There is no refresh or logout endpoint.
- Chromium checks do not establish cross-browser support or accessibility conformance.
  See [portal diagnostics](TESTING.md#f11-components). Hosted CI and automatic skill
  discovery in other tools have not been verified here.

## Technical debt

The [lockfile](../../frontend/package-lock.json) records the current dependency tree.
Review the deprecated lucide-vue-next package and the Vue Test Utils → js-beautify → glob
chain separately. An earlier local audit reported five moderate development findings and
none with `--omit=dev`. Recheck before dependency work. Storybook warns about large
iframe and axe bundles. Keep catalog assets out of the application build.

## Last local verification

- F1.2 on macOS arm64 with Chromium 160 passed the application and Storybook builds,
  53 Vitest tests, 2 application browser tests, 8 Foundations tests and 34 component
  suite tests (27 component and 7 screen scenarios). The screen subset passed again
  after the contents highlight fix. The visual pass covered 3 screens × 2 themes × 7 sizes.
  Initial screen axe scans at widths 1440 and 390 reported no violations.
- M0 is documentation-only. Node 24.24.0 and npm 11.21.3 matched
  [.nvmrc](../../frontend/.nvmrc) and [packageManager](../../frontend/package.json).
  `npm ls --all` and `npm run check` passed, including 53 Vitest tests and the application build.
  Browser results above are from F1.2.
