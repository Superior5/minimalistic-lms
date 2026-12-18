---
name: hikma-component
description: Build or revise a reusable Hikma UI component for Хикма LMS when a component task and design inputs are available.
---

Follow [frontend rules](../../../frontend/AGENTS.md). Search Hikma UI, existing uses and available stories first. Extend an existing component where its semantics fit. Choose native elements for simple controls or an approved accessible primitive for composite behavior. Use the [roadmap](../../../docs/frontend/ROADMAP.md) to check availability.

Derive the smallest typed props, emits and slots from actual callers. Keep domain state outside shared UI. Document applicable default, focus, disabled, busy and error states. Exercise keyboard operation, accessible name, focus entry and return, and controlled value changes.

Add behavioral Vue tests and Storybook stories for supported states. Run [checks](../../../docs/frontend/TESTING.md) and report the reuse decision, supported API, keyboard results and any unverified states.

Use the [F1 foundations and local stories](../../../docs/frontend/design-system/README.md) for the approved tokens, type and brand.

Implement immediate actions and reversible visual feedback in the component according to [Motion & Microinteractions](../../../docs/frontend/design-system/motion.md).
