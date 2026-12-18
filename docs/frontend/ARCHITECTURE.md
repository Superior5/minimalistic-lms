# Frontend architecture

The ESM entry `src/main.ts` mounts the app built in `src/app/index.ts`. Each factory call creates its own router, Pinia and QueryClient with default cache policies. Tests supply memory history to the same factory. The browser uses HTML5 history under Vite BASE_URL. A host must serve index.html on client route reloads. Global CSS imports Tailwind 4 via the Vite plugin. The [F1 style entry](design-system/README.md) combines shared tokens, local fonts and type classes. Brand SFCs import leaf motion on demand. The local Storybook preview imports global CSS via stories/catalog.css and extends source discovery to story files. Stories and their fixtures stay outside src. Vue DevTools stays available in application development and is omitted from npm run storybook.

## Imports

Dependencies flow down app → pages → modules → shared. Skipping layers is allowed. App owns composition and routing. Pages compose domain capabilities. Shared code has no knowledge of pages, modules or providers. Add a module only with its first real feature. Expose a small index.ts and keep api, model, ui and lib private where present.

For a future users module, a page may import from `@/modules/users` or `../../modules/users/index.ts`. Importing `@/modules/users/model` from a page bypasses the public API. A groups module may never import users directly. Within users use relative imports such as `../model` from ui. Never import the module's own public index internally.

[ESLint](../../frontend/tooling/layers.ts) checks literal imports, re-exports and dynamic imports in application scripts. Keep paths static so ESLint can inspect them. The @ alias maps to src in both TypeScript and Vite.

## Shared UI

[Hikma UI](design-system/components.md) owns each family under src/shared/ui with a named index.ts export. Keep the public surface small and dependencies local. FormField uses instance-scoped injection. Portals mirror their nearest theme and Toast queues live inside providers. Storybook is the only composition surface for these examples. Business validation and persistence remain outside shared UI.

## State and integration

Keep client state in Pinia and remote data in Vue Query. Future workspace selection and list parameters belong in routes. The server determines roles, permissions, ownership and business constraints. Preserve multiple roles and historical records. Request missing contracts through the backend session.

The only application setting is optional public `VITE_API_BASE_URL`. Startup validates an explicit HTTP(S) URL and rejects empty or malformed values without echoing input. Keep it independent of Vite `BASE_URL`. The local API starts at `http://127.0.0.1:3100`, with business routes such as `/auth/login` at the root. Only Swagger uses `/api/docs` and `/api/docs-json`. No HTTP client or session storage exists yet.

## F2 integration requirements

Consume the [backend-owned snapshot](../api/openapi.json) from the same revision. Backend generates it offline with `npm run openapi:export` and checks it against the server contract. Frontend will generate TypeScript types with `openapi-typescript` and use them with `openapi-fetch`. Report contract gaps to the backend session and leave the snapshot untouched.

Follow the [browser contract](../API.md#browser-integration-and-contract-ownership). The local backend allowlist must include exactly the Vite origin `http://127.0.0.1:5174`. Send an explicit Bearer token without cookies. If `mustChangePassword` is true, restrict authenticated calls to `GET /auth/me` and `POST /auth/change-password`. Handle `403 PASSWORD_CHANGE_REQUIRED` separately from role denial. After a successful change discard the revoked token and require a fresh login. The [auth response](../modules/auth.md) supplies no replacement token.
