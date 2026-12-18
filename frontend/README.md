# Хикма LMS frontend

Use the independent npm application from the repository root. Node 24.24.0 bundles npm 11.21.3. Use a shell-local selection with NVM. Keep the system default unchanged.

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

The Russian home page works without a backend. Leave `VITE_API_BASE_URL` unset or copy [.env.example](.env.example) to a private `.env.local` and restart Vite. The local API base is `http://127.0.0.1:3100` without an `/api` prefix. All `VITE_*` values are public. Never put secrets there.

```sh
npm run check
./node_modules/.bin/playwright install chromium --only-shell
npm run test:e2e
```

The smoke test starts its own preview on port 4173 using the existing build. For manual inspection use `npm run build` then `npm run preview` separately.

See [frontend documentation](../docs/frontend/README.md), [testing](../docs/frontend/TESTING.md) and [agent instructions](AGENTS.md).

## Local Storybook

After the same Node selection and `npm ci`, run `npm run storybook` and open
[Foundations](http://127.0.0.1:6006/?path=/story/foundations--colors).
Use the toolbar to switch between «Бумага» and «Ночь». Inspect the Accessibility panel
and the [six examples](../docs/frontend/design-system/README.md). Stop the server with Ctrl+C.
No application server, API, database or external font service is required.

Run `npm run build-storybook` for a local static build in storybook-static, then
`npm run test:foundations` with Chromium installed. This starts its own preview on 6007.

## Hikma UI components

Open [Components](http://127.0.0.1:6006/?path=/story/components--button) with the same
Storybook command. See the [15 families and usage examples](../docs/frontend/design-system/components.md).
After building the catalog once, run `npm run test:foundations` and `npm run test:components`
sequentially. Both suites use an isolated loopback preview on port 6007.
