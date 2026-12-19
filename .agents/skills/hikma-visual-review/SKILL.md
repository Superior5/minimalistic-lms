---
name: hikma-visual-review
description: Conduct visual review for Хикма LMS at scheduled milestones or on an explicit visual review request.
---

Read [review gates and sizes](../../../docs/frontend/AI_DEVELOPMENT.md) and [privacy rules](../../../frontend/AGENTS.md). Identify approved references and repeatable fixtures. Record browser, platform, fonts, data, time, cover selection and animation state.

For [screen stories](../../../docs/frontend/design-system/README.md#f12-screen-review), use the local standalone Canvas at 100% zoom. Verify actual CSS dimensions, wait for local fonts and all visible SVGs, and set motion to static for captures. Exercise motion separately. The public catalog is supplemental and F1.2 layouts are experimental.

Capture and inspect each required viewport. Compare composition, density, long Russian labels, responsive overflow, reading layout, implemented themes and reduced motion. For every defect note route, viewport, actual and expected behavior. Fix in-scope defects and repeat the same checks. Keep temporary images local.

Report inspected combinations, fixes, remaining differences and skipped environments. Keep reviewer approval distinct from automated results. Missing references limit visual conclusions. Create baselines only after user design approval and obtain separate approval for every baseline update. F0 and F0.1 need only technical smoke.

Use the [F1 foundations and local stories](../../../docs/frontend/design-system/README.md) for the approved tokens, type and brand.

Inspect rapid reversals, focus and reduced motion in both themes against [Motion & Microinteractions](../../../docs/frontend/design-system/motion.md).
