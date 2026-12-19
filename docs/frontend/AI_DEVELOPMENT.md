# AI development in Хикма

Follow [agent instructions](../../frontend/AGENTS.md). Keep repository rules, lockfile, scripts, checks and skills shared. Keep permissions, credentials, private browser profiles, tool caches and MCP tokens local. No local Storybook MCP is configured. Use the local toolbar, Accessibility panel and Playwright checks. No global installation is required for the project skills.

## Shared workflow

Start with [onboarding](AI_ONBOARDING.md). Check the pinned environment and
[commands](TESTING.md) for the scope of the change. Use repository scripts and
a temporary browser context for local checks. Never attach a private browser profile.

The four [project skills](../../.agents/skills/) are Markdown workflows. Each directory
contains one SKILL.md with a matching name and a description. Open only relevant
workflows and resolve links relative to the file. The same files serve all agents.

## Optional tool checks

- **Codex.** In a fresh root session inspect the skill list for the four names and
  descriptions. Request a read-only routing test plan, then explicitly mention
  `$hikma-testing` to distinguish automatic selection from discovery. If unavailable,
  check local trust settings or read the file directly.
- **OpenCode and other agents.** Check which instructions the current session actually
  loaded. Read both AGENTS.md files and relevant skills manually if necessary.
  Do not assume automatic loading or duplicate the skill tree. File checks alone
  cannot establish tool compatibility.
- **Playwright CLI.** For optional interactive diagnostics follow
  [hikma-testing](../../.agents/skills/hikma-testing/SKILL.md). Keep snapshots in the
  ignored frontend/.playwright-cli directory. The CLI and Playwright Test are separate.

## Design work

Use [hikma-design](../../.agents/skills/hikma-design/SKILL.md) and [hikma-component](../../.agents/skills/hikma-component/SKILL.md). The approved direction is «Библиотека и Эссе», with the «Бумага» light theme, Lora for editorial titles, Golos Text for UI and JetBrains Mono for code. Use the [F1 sources and Storybook](design-system/README.md). Check both themes and reduced motion. Keep fictional examples in stories and tests. Use [F1.2 screens](design-system/README.md#f12-screen-review)
to evaluate density, reading and navigation. The visual direction stands. Product workspace
structure, role selection and detailed workflows remain open for their roadmap stages.

## Visual review policy

Run relevant static and functional checks after ordinary work. F0 and F0.1 need technical smoke only. Run [full visual acceptance](../../.agents/skills/hikma-visual-review/SKILL.md) after F1.2, F2.1, F3.1, F4, F5, F6.2, F7, F8.1, F10, F12, F13 and F15.

Use 1440×900, 1366×768 and 390×844 for focused visual checks. Include 1920×1080, 1024×768, 768×1024 and 360×800 for new layouts and every full review. Inspect actual screenshots. Record environment, fonts, deterministic data, time, illustration selection and motion state. Check both themes as implemented and reduced motion. Report concrete defects and repeat after fixes. Only create baselines after user approval of the design. Updating baselines requires separate approval.
