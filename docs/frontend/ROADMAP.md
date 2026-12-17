# Frontend roadmap

F0 Project Foundation provides the runnable scaffold and checks. F0.1 AI Development Environment adds local agent workflows. See [current state](CURRENT_STATE.md) for verification limits.

## Planned

- Foundation — F1 Design Foundations, F1.1 UI Components, F1.2 Design System Verification. Wait for approved design specifications. Introduce Storybook and accessibility checks as the system emerges from F1. Reka UI, shadcn-vue, Lucide and the first 12–15 Hikma UI components belong to F1.1. Exclude PrimeVue.
- Application — F2 [API & Authentication](ARCHITECTURE.md#f2-integration-requirements) (openapi-typescript, openapi-fetch, MSW and [contract checks](TESTING.md#planned-f2-contract-checks)), F2.1 Authentication UI, F3 Application Shell, F3.1 Navigation & Workspaces.
- Academic management — F4 Teachers Management, F5 Academic Structure, F6 Students Management, F6.1 Groups Management, F6.2 Memberships.
- Learning — F7 Subjects & Courses, F8 Learning Content, F8.1 Reading Experience, F9 Assignments, F10 Submissions, F11 Reviews & Grades, F12 Gradebook & Progress.
- Completion — F13 Dashboard & Search, F14 Personalization, F15 Production Readiness.

Add TanStack Form, Zod, TanStack Table, VueUse and Day.js only for concrete use cases.
