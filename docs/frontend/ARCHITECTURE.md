# Frontend architecture

The ESM entry `src/main.ts` mounts the app built in `src/app/index.ts`. Each factory call creates its own router, Pinia and QueryClient with default cache policies. Tests supply memory history to the same factory. The browser uses HTML5 history under Vite BASE_URL. A host must serve index.html on client route reloads. Global CSS imports Tailwind 4 via the Vite plugin.

## Imports

Dependencies flow down app → pages → modules → shared. Skipping layers is allowed. App owns composition and routing. Pages compose domain capabilities. Shared code has no knowledge of pages, modules or providers. Add a module only with its first real feature. Expose a small index.ts and keep api, model, ui and lib private where present.

For a future users module, a page may import from `@/modules/users` or `../../modules/users/index.ts`. Importing `@/modules/users/model` from a page bypasses the public API. A groups module may never import users directly. Within users use relative imports such as `../model` from ui. Never import the module's own public index internally.

[ESLint](../../frontend/tooling/layers.ts) checks literal imports, re-exports and dynamic imports in application scripts. Keep paths static so ESLint can inspect them. The @ alias maps to src in both TypeScript and Vite.

## State and integration

Keep client state in Pinia and remote data in Vue Query. Future workspace selection and list parameters belong in routes. The server determines roles, permissions, ownership and business constraints. Preserve multiple roles and historical records. Request missing contracts through the backend session.

The only application setting is optional public VITE_API_BASE_URL. Startup validates an explicit HTTP(S) URL and rejects empty or malformed values without echoing input. Preserve the supplied path independently of BASE_URL. Swagger lives at /api/docs-json and implies no REST prefix. No HTTP client or session storage exists yet.
