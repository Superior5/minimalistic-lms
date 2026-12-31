<div align="center">
  <img src="frontend/src/shared/brand/hikma.svg" width="88" alt="">

  <h1>Hikma LMS</h1>

  <p><strong>An open-source learning platform for teachers and students</strong><br>
  From the first lesson to independent practice, students can always return to the material they studied.</p>

  <p>
    <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-104B39?style=flat-square"></a>
    <img alt="AI-native development" src="https://img.shields.io/badge/development-AI--native-A54D2C?style=flat-square">
    <img alt="Vue 3" src="https://img.shields.io/badge/Vue-3-104B39?style=flat-square">
    <img alt="NestJS 11" src="https://img.shields.io/badge/NestJS-11-A54D2C?style=flat-square">
    <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-315B78?style=flat-square">
  </p>

  <p>
    <a href="#platform">Features</a> ·
    <a href="#mentor">AI mentor</a> ·
    <a href="#development">AI-native development</a> ·
    <a href="#start">Quick start</a> ·
    <a href="#licenses">Licenses</a>
  </p>

  <img src="frontend/src/shared/artwork/botanical-atlas.svg" width="32%" alt="Botanical atlas">
  <img src="frontend/src/shared/artwork/architecture.svg" width="32%" alt="The architecture of thought">
  <img src="frontend/src/shared/artwork/computation.svg" width="32%" alt="Computation">
</div>

## Why we’re building Hikma

A student returns to a tricky example a month later. Their teacher has already rewritten the lesson for a new group. How can the student find the explanation they originally saw, revisit their question, and pick up where they left off?

In Hikma, teachers can run the same course for several groups and publish different versions of the material for each one. Questions and notes stay attached to the exact passage the student read. That gives students a way back to the original explanation and will give a future AI mentor the context to help.

<a id="platform"></a>

## What works today

| Role | Capabilities |
| :--- | :--- |
| **Administrator** | Manage the academic calendar, subject catalog, and teacher and student accounts. |
| **Teacher** | Create groups, enroll students, and run a course across multiple terms. The API also supports drafting lessons and publishing sections. |
| **Student** | View enrolled courses. The API provides access to published lessons and course libraries. |

The API also supports progress tracking, private notes, questions for teachers, and group discussions. The learning interface is under development. Assignments, submissions, reviews, and a gradebook are on the roadmap.

[Backend status](docs/CURRENT_STATE.md) · [Frontend status](docs/frontend/CURRENT_STATE.md) · [Roadmap](docs/frontend/ROADMAP.md)

<a id="mentor"></a>

## An AI mentor at every stage of learning

> [!NOTE]
> The AI mentor is a planned feature. Hikma currently runs without a language model.

We want students to be able to ask for help right where a question comes up. At each stage, the mentor should be able to draw on the topic, the lesson version available to the student, their attempts, and their teacher’s feedback.

Here’s how that could work in a lesson on binary search.

| Stage | How the mentor could help |
| :--- | :--- |
| **Before the lesson** | Check whether the student understands sorted arrays and offer a short warm-up. |
| **While reading** | Walk through a highlighted line of pseudocode using an example from the lesson the student has open. |
| **During practice** | If the loop gets stuck, ask the student to trace the search bounds on a two-element array. |
| **After an attempt** | Help the student find the first step where the result differed from their prediction and design a test for that case. |
| **After teacher feedback** | Connect a teacher’s comment to a specific part of the solution and suggest what to try next. |
| **During review** | Revisit the sticking point a few lessons later and invite the student to apply the same technique to a new problem. |

Teachers set the learning goals, decide how much help is appropriate, and make grading decisions. The mentor should cite materials the student can access and explain the reasoning behind each hint. Teacher drafts and other students’ work must remain private.

[Lesson structure](docs/modules/lesson-document-v2.md) · [Versioning and publication](docs/decisions/ADR-014-versioned-course-materials.md) · [Material access](docs/modules/learning-content.md)

<a id="development"></a>

## AI-native development

We designed Hikma for people and AI agents to build together. The repository lets contributors trace a product decision through to the test that verifies its implementation.

1. **Find your starting point.** [AGENTS.md](AGENTS.md) and the [AI onboarding guide](docs/frontend/AI_ONBOARDING.md) point to the relevant modules, constraints, and verification commands.
2. **Understand the decisions.** The [architecture guide](docs/ARCHITECTURE.md) maps module boundaries. The [decision records](docs/decisions/) explain why we chose them.
3. **Keep the client and server in sync.** NestJS exports an [OpenAPI document](docs/api/openapi.json) that the frontend uses to generate [TypeScript types](frontend/src/shared/api/openapi.d.ts). Contributors can check contract changes before starting the application.
4. **Verify the change.** [Agent skills](.agents/skills/) cover components, design, testing, and visual review. [Automated checks](.github/workflows/) complement code review.

### Repository map

| Directory | Contents | Start here |
| :--- | :--- | :--- |
| [frontend/](frontend/) | Vue 3, TypeScript, Vite, Pinia, Vue Query, Storybook | [Client setup](frontend/README.md) · [Design system](docs/frontend/design-system/README.md) |
| [backend/](backend/) | NestJS, REST API, TypeORM, PostgreSQL | [Server setup](backend/README.md) · [API](docs/API.md) · [Database](docs/DATABASE.md) |
| [docs/](docs/) | Learning model, specifications, and technical decisions | [Project overview](docs/PROJECT.md) · [Modules](docs/modules/) |

<a id="start"></a>

## Quick start

You’ll need Node.js 24 and npm. The frontend pins its Node.js version in [.nvmrc](frontend/.nvmrc). Start each service in a separate terminal from the repository root.

### Explore the interface

```sh
cd frontend
npm ci
npm run dev
```

The [home page](http://127.0.0.1:5174) works without the backend. To explore components and sample screens, run `npm run storybook` from `frontend/` and open [Storybook](http://127.0.0.1:6006).

<details>
<summary><strong>Set up PostgreSQL, the API, and sign-in</strong></summary>

Create a dedicated local PostgreSQL database. Before running migrations, enable `btree_gist` in that database and make sure `uuid-ossp` is available. See the [backend setup guide](backend/README.md) for details.

```sh
cd backend
npm ci
cp -n .env.example .env
```

In `backend/.env`, configure the local database, set a random `JWT_SECRET`, and set `LMS_BIND_HOST=127.0.0.1`. To create the first administrator, fill in `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_FIRST_NAME`, and `ADMIN_LAST_NAME`. Remove those administrator settings after the first successful seed.

```sh
npm run migration:run
npm run seed
npm run start:dev
```

Copy [frontend/.env.example](frontend/.env.example) to `frontend/.env.local` and restart Vite. The client will connect to the [local API](http://127.0.0.1:3100). When Swagger is enabled, you can open the [interactive documentation](http://127.0.0.1:3100/api/docs) or the [OpenAPI JSON](http://127.0.0.1:3100/api/docs-json).

Use demo accounts only in a [local development database](backend/README.md#demo-data-for-local-development). Run backend end-to-end tests against a separate database whose name ends in `_test`.

</details>

## Contributing

If you teach or study, [open an issue](https://github.com/Superior5/minimalistic-lms/issues) describing a moment when you could have used some help. Where did you get stuck? What hint would have helped you continue on your own? Use fictional examples and leave out personal information.

For code changes, include a short verification scenario and test results in your pull request. For UI changes, add screenshots using demo data. Check the [project guidelines](AGENTS.md) and [frontend testing guide](docs/frontend/TESTING.md) before submitting.

<a id="licenses"></a>

## Licenses

Hikma’s source code is available under the [MIT License](LICENSE). You can use, modify, and distribute it, including commercially. Keep the copyright and permission notices in all copies or substantial portions of the software.

| Third-party materials | Licenses and notices |
| :--- | :--- |
| Golos Text, Lora, JetBrains Mono | [SIL Open Font License 1.1](frontend/public/font-licenses.txt) |
| Reka UI and included portions of Vercel Labs UI | [MIT and Apache-2.0](frontend/public/ui-licenses.txt) |
| Lucide Vue Next and portions of Feather | [ISC and MIT](frontend/public/ui-licenses.txt) |

<details>
<summary>npm dependency licenses, including development tools</summary>

The [backend lockfile](backend/package-lock.json) and [frontend lockfile](frontend/package-lock.json) list package versions and license metadata. For packages without a `license` field, this summary uses the notices distributed with the packages.

- **Both applications** — `0BSD`, `Apache-2.0`, `BlueOak-1.0.0`, `BSD-2-Clause`, `BSD-3-Clause`, `CC-BY-4.0`, `ISC`, `MIT`, `(MIT OR CC0-1.0)`, `Python-2.0`.
- **Backend only** — `(MIT AND BSD-3-Clause)`, `PSF-2.0`, `Unlicense`.
- **Frontend only** — `MPL-2.0`, `OFL-1.1`.

Each package’s own license governs its use.

</details>
