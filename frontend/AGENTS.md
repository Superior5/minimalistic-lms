# Хикма frontend

1. Follow [root instructions](../AGENTS.md) and read the shared project, state and architecture documents first. Then read [frontend state](../docs/frontend/CURRENT_STATE.md), [architecture](../docs/frontend/ARCHITECTURE.md), relevant module notes and ADRs. Check Git status and preserve parallel work.
2. Use strict TypeScript, checked indexed access, Vue Composition API and `<script setup lang="ts">` for scripted SFCs. Write Russian UI text and English technical docs.
3. Import down app → pages → modules → shared. Compose modules on pages via public index.ts files. Use relative imports internally. Avoid sibling module dependencies and self-index imports.
4. Keep local state in Pinia, server state in Vue Query and workspace/list parameters in routes. Respect server roles and ownership. If a contract is missing, file a separate request for the backend session with the use case and expected behavior. Never invent endpoints.
5. Never include JWTs, temporary passwords or real student data in logs, test data, screenshots or reports. Treat VITE_* as public.
6. Reuse Hikma UI when available. Follow approved design materials and [review gates](../docs/frontend/AI_DEVELOPMENT.md). Use [F1 foundations](../docs/frontend/design-system/README.md) for tokens, artwork and Storybook.
7. Run [checks](../docs/frontend/TESTING.md) in frontend. Use npm run check for code changes and npm run test:e2e for runtime changes after building. Update relevant docs and report scope, actual commands, results, limitations and pending contract requests.
8. Apply [Motion & Microinteractions](../docs/frontend/design-system/motion.md) to every UI change. Actions must be immediate. Verify reversible visual feedback, keyboard focus and reduced motion before acceptance.
