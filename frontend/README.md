# Хикма LMS frontend

Use the independent npm application from the repository root. Node 24.24.0 bundles npm 11.21.3. Check [.nvmrc](.nvmrc) and [packageManager](package.json). The example uses NVM for shell-local selection. Skip the NVM commands if already using the pinned versions. Run `npm ci` on a fresh checkout or to restore dependencies from the lockfile.

```sh
cd frontend
nvm install
nvm use
node --version
npm --version
npm ci
npm run dev
```

Open [the dev server](http://127.0.0.1:5174). Vite stops if port 5174 is busy. Using localhost or another port changes the browser origin and may fail the backend CORS check.

The Russian home page works without a backend. Leave `VITE_API_BASE_URL` unset to see the explicit “API не настроен” state on auth screens, or copy [.env.example](.env.example) to a private `.env.local` and restart Vite. The local API base is `http://127.0.0.1:3100` without an `/api` prefix. All `VITE_*` values are public. Never put secrets there.

```sh
npm run check
./node_modules/.bin/playwright install chromium --only-shell
npm run test:e2e
```

`npm run test:e2e` builds a test-configured production bundle (default API `http://127.0.0.1:3100`) and starts its own preview on port 4173. Auth scenarios mock that API in the browser, so no backend is required. For manual inspection use `npm run build` then `npm run preview` separately.

See [frontend documentation](../docs/frontend/README.md), [testing](../docs/frontend/TESTING.md) and [agent instructions](AGENTS.md). For a new session start with [AI onboarding](../docs/frontend/AI_ONBOARDING.md).

## Local Storybook

With the same environment and dependencies, run `npm run storybook` and open
[Foundations](http://127.0.0.1:6006/?path=/story/foundations--colors).
Use the toolbar to switch between «Бумага» and «Ночь». Inspect the Accessibility panel
and the [six foundation examples](../docs/frontend/design-system/README.md). Stop the server with Ctrl+C.
No application server, API, database or external font service is required.

The [three fullscreen stories](../docs/frontend/design-system/README.md#f12-screen-review) demonstrate the design in context. Their local interactions are experimental. The application includes the public home page, authentication screens and [role-based workspaces through F8 A–E](../docs/frontend/CURRENT_STATE.md).

## Hikma UI components

Open [Components](http://127.0.0.1:6006/?path=/story/components--button) with the same
Storybook command. See the [18 families and usage examples](../docs/frontend/design-system/components.md).
Build the catalog once with `npm run build-storybook` (output in storybook-static). With Chromium installed run `npm run test:foundations` and `npm run test:components`
sequentially. Both suites use an isolated loopback preview on port 6007.

## Learning materials

See the [F8 delivery plan](../docs/frontend/F8.md) and [Stage 5 setup](../docs/modules/f8-handoff.md).
Open a teacher course and choose «Материалы курса». Create a section and lesson.
Select «Начать урок», then «＋ Текст» or «＋ Добавить блок». Type / in an empty paragraph
to search the block list. Ctrl+S or Cmd+S saves the draft immediately. Open «Библиотека»
and «Мои файлы» to upload and link a version. Select an active offering to publish the
section. Students enter through «Открыть материалы» on an enrollment card.
The [four learning stories](stories/learning/Learning.stories.ts) run without the API.
