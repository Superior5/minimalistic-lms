# AI development in Хикма

Follow [agent instructions](../../frontend/AGENTS.md). Keep repository rules, lockfile, scripts, checks and skills shared. Keep permissions, credentials, private browser profiles, tool caches and MCP tokens local. No local Storybook MCP is configured. Use the local toolbar, Accessibility panel and Playwright checks. No global installation is required for the project skills.

## Verify the environment

1. Follow [setup](../../frontend/README.md), compare node -v and npm -v with .nvmrc and packageManager, run npm ls --all and [checks](TESTING.md).
2. For interactive inspection use [hikma-testing](../../.agents/skills/hikma-testing/SKILL.md) with local Chrome. Confirm the named session, level-one heading and closure. Snapshot YAML belongs under frontend/.playwright-cli and is ignored. CLI and Playwright Test are separate tools.
3. In a fresh Codex session opened at the repository root, inspect the available skill list before requesting any skill by path. Confirm all four hikma names and descriptions. Ask for a read-only test plan for a Хикма routing change without naming a skill and check which skill loads. Repeat with an explicit $hikma-testing mention to distinguish automatic selection from discovery. If unavailable, check workspace trust and skills configuration locally and use the linked instructions directly. File validation alone cannot confirm discovery.

## Design work

Use [hikma-design](../../.agents/skills/hikma-design/SKILL.md) and [hikma-component](../../.agents/skills/hikma-component/SKILL.md). The approved direction is «Библиотека и Эссе», with the «Бумага» light theme, Lora for editorial titles, Golos Text for UI and JetBrains Mono for code. Use the [F1 sources and Storybook](design-system/README.md). Check both themes and reduced motion. Keep fictional examples in stories and tests. The initial sizing and spacing await design review.

Plan horizontal navigation with a contextual panel hidden during reading. Users select route-backed workspaces through the profile. Reuse an editorial cover collection and custom animated SVG navigation icons. These are future principles only.

## Visual review policy

Run relevant static and functional checks after ordinary work. F0 and F0.1 need technical smoke only. Run [full visual acceptance](../../.agents/skills/hikma-visual-review/SKILL.md) after F1.2, F2.1, F3.1, F4, F5, F6.2, F7, F8.1, F10, F12, F13 and F15.

Use 1440×900, 1366×768 and 390×844 for focused visual checks. Include 1920×1080, 1024×768, 768×1024 and 360×800 for new layouts and every full review. Inspect actual screenshots. Record environment, fonts, deterministic data, time, illustration selection and motion state. Check both themes as implemented and reduced motion. Report concrete defects and repeat after fixes. Only create baselines after user approval of the design. Updating baselines requires separate approval.
