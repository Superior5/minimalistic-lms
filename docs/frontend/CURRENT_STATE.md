# Frontend state

Updated 2026-12-18. F0 provides one Russian route at /, isolated Vue providers, Tailwind CSS compilation and optional validated public configuration. F0.1 provides [agent guidance](AI_DEVELOPMENT.md), four repository skills and a pinned local browser CLI.

F1 provides [Design Foundations](design-system/README.md), two CSS themes, local variable fonts, the SVG favicon, HikmaLogo, HikmaLoader and six Russian stories with accessibility checks. The neutral F0 route is unchanged.

F1.1 adds [15 shared UI families](design-system/components.md), each with an interactive Russian story. Blocks A, B and C cover native form controls, choice and feedback, and portalled interactions. The local examples include a form, a compact score table and a dialog with nested selection and queued notifications. No new application route or data service was introduced.

[Motion & Microinteractions](design-system/motion.md) governs component acceptance. Field focus, password visibility, Select input modality, error disclosure and portalled feedback use F1 timing. Toast measures the available space and queues messages beyond four visible entries.

F1.2 adds [three fullscreen stories](design-system/README.md#f12-screen-review) alongside all 21 earlier examples. The layouts and interactions await visual acceptance. No visual baselines have been recorded.

## Toolchain

- Node 24.24.0, npm 11.21.3, Vue and compiler 3.5.47, Vue Router 5.3.1, Pinia 4.0.3.
- Vite 8.4.4, TypeScript 6.0.3, ESLint 10.17.0, Prettier 3.9.5.
- Vue Query 5.108.8, Tailwind and Vite plugin 4.3.5.
- Vitest 5.1.2, Vue Test Utils 2.6.0, jsdom 31.3.0, Playwright Test 1.66.0 and CLI 0.1.26. The CLI pins its own prerelease Playwright internally.
- Storybook, Vue 3 Vite framework and addon-a11y 11.0.7. Fontsource Variable Golos Text, Lora and JetBrains Mono 5.3.1.
- Reka UI 2.12.0, lucide-vue-next 1.0.0 and @axe-core/playwright 4.14.1. The requested Lucide package is deprecated upstream. Review migration to @lucide/vue separately.

## Local verification and limitations

On macOS arm64, npm ci, npm ls --all, [checks](TESTING.md) (52 Vitest tests), two Playwright application tests, build-storybook and eight Foundations tests passed. Chromium 160 verified 49 contrast pairs per theme, six local font subsets, toolbar changes, focus, motion, favicon rendering and 36 story/theme/viewport combinations. Local axe checks found no violations within the six story roots in either theme. Coverage includes configuration, application mounting, 22 virtual boundary examples, type checking, production CSS and a Chromium reload smoke. The isolated Chrome CLI session exposed a level-one heading “Хикма” and was closed. GitHub-hosted CI and automatic skill discovery in a new agent session remain unverified. Vue Test Utils pulls deprecated glob 13 through js-beautify. The local audit reports five moderate findings in this development chain and zero with --omit=dev. Recheck upstream fixes before upgrading.

All 27 component browser scenarios passed on the local static build, including 90 combinations of story, theme and viewport. Checks include keyboard-only nested selection, cleanup on story changes, theme changes while open, focus return, forced colors, reduced motion and rendered contrast. Nine additional repeated runs verified the eight-message and ten-message stack scenarios, including 180 ms movement in the production catalog. See [axe scope and landmark diagnostics](TESTING.md#f11-components) for the distinction between page-level recommendations and component results. No visual baselines were created.

## Backend Stage 3.1

Vite now binds to the agreed development origin `http://127.0.0.1:5174` with strict port selection. [Backend verification](../CURRENT_STATE.md#stage-31--frontend-integration-readiness) covers local CORS in Chromium, including rejected reads from a different port. Production reverse proxy behavior still needs separate verification. Assign CORS to one owner per environment.

The backend owns the [OpenAPI snapshot](../api/openapi.json). Its offline deterministic exporter and [CI freshness check](../../.github/workflows/backend-openapi.yml) are implemented. The workflow runs `npm run openapi:check` twice in separate processes. Hosted execution remains unconfirmed.

No product screens, API traffic or authentication yet. [F2 contract checks](TESTING.md#planned-f2-contract-checks) remain frontend work.
