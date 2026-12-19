---
name: hikma-component
description: Build or revise a reusable Hikma UI component for Хикма LMS when a component task and design inputs are available.
---

Follow [frontend rules](../../../frontend/AGENTS.md). Search Hikma UI, existing uses and available stories first. Extend an existing component where its semantics fit. Choose native elements for simple controls or an approved accessible primitive for composite behavior. Check [family exports](../../../frontend/src/shared/ui/) and [component contracts](../../../docs/frontend/design-system/components.md) for availability. Keep F1.2 fixtures and screen-specific interactions in stories. A demo alone does not justify a new shared API.

Derive the smallest typed props, emits and slots from actual callers. Keep domain state outside shared UI. Document applicable default, focus, disabled, busy and error states. Exercise keyboard operation, accessible name, focus entry and return, and controlled value changes.

Add behavioral Vue tests and Storybook stories for supported states. Run [checks](../../../docs/frontend/TESTING.md) including the static catalog build and both browser suites in sequence and report the reuse decision, supported API, keyboard results and any unverified states.

Use the [F1 foundations and local stories](../../../docs/frontend/design-system/README.md) for the approved tokens, type and brand.

Implement immediate actions and reversible visual feedback in the component according to [Motion & Microinteractions](../../../docs/frontend/design-system/motion.md).
