# LMS

Learning management system monorepo.

- `backend/` — NestJS REST API backed by PostgreSQL and TypeORM.
- `frontend/` — separate frontend application.
- `docs/` — product, architecture, database, API, module, and decision documentation.

See [backend state](docs/CURRENT_STATE.md) and [frontend state](docs/frontend/CURRENT_STATE.md) for implemented features. [Subjects and courses](docs/modules/subjects-courses.md) covers Stage 4 and its [F7 workspaces](docs/decisions/ADR-016-frontend-subjects-and-courses-scope.md). See `backend/.env.example` for backend configuration.

[Backend setup and testing](backend/README.md) covers PostgreSQL extensions, local configuration and migrations. See [API conventions](docs/API.md), [calendar](docs/modules/academic.md) and [teacher groups](docs/modules/groups.md). When enabled, the local server exposes [Swagger UI](http://127.0.0.1:3100/api/docs) and [OpenAPI JSON](http://127.0.0.1:3100/api/docs-json).

[Student administration and enrollment](docs/modules/students.md) use shared accounts. Teachers manage membership history and [manual rollover](docs/modules/academic-rollover.md) for their own groups.
