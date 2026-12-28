# First session in Хикма LMS

Хикма manages teaching, groups and learning. The NestJS/PostgreSQL backend and Vue client
ship separately. The client serves a public home at `/`, `/login`, `/change-password`
and protected workspaces at `/space/admin/**`, `/space/teacher/**` and
`/space/student/**`; the richer LMS demo screens still live in Storybook. F2, F2.1, F3,
F3.1, F4, F5, F6, F6.1 and F6.2 are implemented; **F7 Subjects & Courses is in progress**
with subjects, the course directory/lifecycle and the student course view implemented,
while offerings, group assignments, enrollments and enrollment diff/sync remain.

## Start at the repository root

1. Check `git status --short --branch` and `git log -1 --oneline`. Preserve existing changes.
   Read [root rules](../../AGENTS.md), [project](../PROJECT.md), [shared state](../CURRENT_STATE.md)
   and [shared architecture](../ARCHITECTURE.md).
2. Read [client rules](../../frontend/AGENTS.md), [client state](CURRENT_STATE.md),
   [architecture](ARCHITECTURE.md) and [roadmap](ROADMAP.md). Use the
   [index](README.md) to select module notes and ADRs for the task.
3. Check the actual code, tests and [npm scripts](../../frontend/package.json).
   Resolve drift explicitly. A planned feature or demo alone establishes no product behavior.

## Find the code

Paths below are relative to [frontend](../../frontend/). The client uses Vue 3, strict
TypeScript, Vite, Tailwind 4, Vue Router, Pinia and TanStack Vue Query.

| Location                                                                        | Responsibility                                                                                                                                                                      |
| ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [src/app](../../frontend/src/app/)                                              | Mount through src/main.ts. Create a router, Pinia and query client per application.                                                                                                 |
| [src/pages](../../frontend/src/pages/)                                          | Compose routes and domain modules.                                                                                                                                                  |
| `src/modules/<name>/`                                                           | Modules: `auth`, `settings`, `space`, `teachers`, `academic`, `students`, `groups`, `memberships` and `courses` (authenticated API, query/filter models and UI). Expose index.ts, use relative internal imports and avoid sibling dependencies. |
| [src/shared](../../frontend/src/shared/)                                        | Configuration, API client, UI, brand and styles. Keep business behavior out.                                                                                                        |
| [stories](../../frontend/stories/) and [.storybook](../../frontend/.storybook/) | Catalog, fictional fixtures, isolated preview and theme toolbar.                                                                                                                    |
| [tooling](../../frontend/tooling/) and [e2e](../../frontend/e2e/)               | Layer checks, tooling tests and Playwright suites. Other Vitest tests live beside source.                                                                                           |

Import down app → pages → modules → shared. Keep transient view state local, shared client
state in Pinia, remote data in Vue Query and workspace/list parameters in routes.

## Choose a workflow

Read the relevant SKILL.md directly if discovery is unavailable. See [agent guidance](AI_DEVELOPMENT.md)
for tool-specific notes and review milestones.

- [hikma-design](../../.agents/skills/hikma-design/SKILL.md) checks layout, typography, tokens and artwork.
- [hikma-component](../../.agents/skills/hikma-component/SKILL.md) guides reuse, accessible APIs and tests.
- [hikma-testing](../../.agents/skills/hikma-testing/SKILL.md) selects checks and diagnoses failures.
- [hikma-visual-review](../../.agents/skills/hikma-visual-review/SKILL.md) guides viewport review and approval.

Use [Hikma UI family exports](design-system/components.md) first. Preserve «Библиотека и Эссе».
For query-backed views follow [loading states](design-system/components.md#loading-states):
mount the page immediately, use a layout-matching `HkSkeleton` list or detail placeholder
with `HikmaLoader` status text for initial loads, and reserve `HikmaLoader` for
indeterminate waits without a stable layout.
Use semantic tokens in [src/shared/styles](../../frontend/src/shared/styles/) and follow
[foundations and SVG rules](design-system/README.md). Keep demo covers local, namespaced
and separate from brand artwork. Follow [motion](design-system/motion.md) for immediate
actions, reversible feedback, keyboard focus and reduced motion. Check Paper and Night.
F1.2 illustrates possibilities. Confirm product layouts independently.

For API work read the [browser contract](../API.md#browser-integration-and-contract-ownership),
[auth](../modules/auth.md), [session decisions](ARCHITECTURE.md#api-client-and-session),
[shell and settings](ARCHITECTURE.md#application-shell-and-settings),
[ADR-009](../decisions/ADR-009-frontend-session-and-api-integration.md),
[ADR-010](../decisions/ADR-010-application-shell-and-shared-settings.md),
[ADR-011](../decisions/ADR-011-workspace-model-and-navigation.md) and
[ADR-012](../decisions/ADR-012-authenticated-api-client-for-domain-modules.md).
Use the same-revision [snapshot](../api/openapi.json). Respect server roles and ownership.
Report gaps with the use case and expected behavior. Never invent endpoints or expose credentials or real student data.

## Run and hand off

Follow [setup](../../frontend/README.md) for pinned Node, npm and browser prerequisites.
From `frontend/` run `npm run dev` (127.0.0.1:5174) and `npm run storybook`
(127.0.0.1:6006) in separate shells as needed. Both work without the API.

Follow [testing](TESTING.md). Run `npm run check` for code, then `npm run test:e2e` for
runtime changes. For UI or catalog work run `npm run build-storybook`, `npm run test:foundations`
and `npm run test:components` in order. Review the diff, untracked files and `git diff --check`.

Write Russian UI and English technical docs. Update state and relevant architecture,
tests, design notes or roadmap with changes. Follow the [ADR replacement rule](../../AGENTS.md).
Report scope and files, decisions and assumptions, commands and results, skipped checks,
risks, outstanding contract requests and the next step. Distinguish prior results from this run.
