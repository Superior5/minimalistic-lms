---
name: hikma-testing
description: Choose and diagnose functional checks or inspect a local browser session for Хикма LMS frontend changes.
---

Read [test commands](../../../docs/frontend/TESTING.md) and [privacy rules](../../../frontend/AGENTS.md). Use Vitest for logic, routing and isolated component behavior. For code changes run `npm run check` for integration of types, lint, tests and build. Run `npm run test:e2e` for runtime changes against the built app. Add scenario E2E for browser workflows when available. Reserve visual acceptance for [review gates](../../../docs/frontend/AI_DEVELOPMENT.md).

For UI, style or story work run `npm run build-storybook`, then `npm run test:foundations` and `npm run test:components` sequentially on 6007. The latter includes [screen scenarios](../../../frontend/e2e/screens.components.ts). The running development catalog on 6006 is independent. Check the actual npm scripts before using any planned F2 commands.

### Optional Playwright CLI diagnosis

For interactive diagnosis in frontend, start `npm run preview -- --host 127.0.0.1 --port 4173 --strictPort` after building. Keep 4173 free for the automated smoke when done. In a separate shell with the pinned Node version use a fresh name and the local CLI.

```sh
session=hikma-$$
npm run pw -- --version
npm run pw -- -s="$session" open http://127.0.0.1:4173/ --browser=chrome
npm run pw -- -s="$session" snapshot
```

Read the snapshot file linked by the CLI and check the visible level-one heading before closing. Always close only that session with `npm run pw -- -s="$session" close`, even on failure. Stop only your own server. Use installed Chrome in a temporary context. Never attach a private profile.

### Reporting

On failure isolate build, server readiness, browser installation and application errors in that order. Reproduce the failing check after correction. Report versions, commands, test counts, observations and unverified scope.

Use the [F1 foundations and local stories](../../../docs/frontend/design-system/README.md) for the approved tokens, type and brand.

Test immediate effects, interruption, layout stability and reduced motion using [Motion & Microinteractions](../../../docs/frontend/design-system/motion.md).
