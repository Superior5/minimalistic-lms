# LMS agent guide

This monorepo contains an LMS with a NestJS/PostgreSQL backend in `backend/` and a separate frontend in `frontend/`.

Before implementing a task, read `docs/PROJECT.md`, `docs/CURRENT_STATE.md`, and `docs/ARCHITECTURE.md`, plus the relevant files under `docs/modules/` and `docs/decisions/`. Update those documents when behavior or architecture changes.

Keep one shared `User` model, database-backed roles through explicit `UserRole` entities, UUID identifiers, PostgreSQL `TIMESTAMPTZ`, and TypeORM migrations with `synchronize: false`. Do not change frontend or deployment infrastructure for backend-only work.

Documentation provides architectural context; code remains the implementation source of truth. TypeORM entities and migrations are the source of truth for database structure. A feature described only in documentation is not implemented.

Preserve accepted ADRs. When a decision changes, document its replacement in a new ADR, link the previous decision, and mark the previous ADR Superseded with a link back.

Read the academic and groups module notes and ADRs 002–005 before calendar or roster work. Protect business endpoints with JwtAuthGuard, RBAC and explicit group ownership checks. Preserve yearly states and membership intervals. Keep Swagger DTOs current. Provision btree_gist before the academic migration. Use the isolated local *_test database for E2E and rollback checks (see backend/README.md).

Identify global student accounts by normalized email. Teachers own groups. Only ADMIN manages global profiles. Enrollment must preserve existing accounts. Permit simultaneous memberships, keep completed periods immutable and append new records on transfer or restoration. Rollover is manual and transactional. See [students](docs/modules/students.md), [groups](docs/modules/groups.md), [rollover](docs/modules/academic-rollover.md) and [ADRs 006–008](docs/decisions/).

For client work, read [frontend instructions](frontend/AGENTS.md) and [frontend onboarding](docs/frontend/AI_ONBOARDING.md), even if your tool loads only this file. The [frontend index](docs/frontend/README.md) links the client-specific state and architecture. Repository skills can be read directly under `.agents/skills/`.
