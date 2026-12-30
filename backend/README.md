# LMS backend

NestJS 11 REST API using PostgreSQL, TypeORM migrations, bearer JWT authentication, and database-backed RBAC.

## Setup

```bash
npm install
cp -n .env.example .env
# Configure the environment and provision the extensions below first.
npm run migration:run
npm run seed
npm run start:dev
```

Set `DB_HOST`, `DB_PORT` (default 5432), `DB_USERNAME`, `DB_PASSWORD`, `DB_DATABASE`, a random private `JWT_SECRET` and `JWT_EXPIRES_IN` (default 1d). PostgreSQL must provide `uuid-ossp` and `btree_gist`. Before migration, a database administrator must provision `btree_gist` separately in each target database. The initial migration creates `uuid-ossp` if permitted. TypeORM extension auto-installation is off.

For an authorized local database owner, run `CREATE EXTENSION IF NOT EXISTS btree_gist;` in each development and test database. Verify the database name first. On an existing Stage 1 database run `npm run migration:show`, then `npm run migration:run`. AuthTokenVersion must precede AcademicStructure. Clients must log in again. See [database notes](../docs/DATABASE.md) before considering a rollback.

Set `SWAGGER_ENABLED=true` locally for [Swagger UI](http://127.0.0.1:3100/api/docs) and [OpenAPI JSON](http://127.0.0.1:3100/api/docs-json). Production requires both explicit enablement and an access-controlled proxy as described in [API](../docs/API.md).

`npm run seed` upserts ADMIN, TEACHER and STUDENT. Set `ADMIN_EMAIL`, `ADMIN_PASSWORD` (8–200 characters), `ADMIN_FIRST_NAME` and `ADMIN_LAST_NAME` to bootstrap an administrator. `ADMIN_MIDDLE_NAME` is optional. Missing required admin settings skip bootstrap. An existing account with that normalized email gains ADMIN without changing its password. Check the target email before running and remove bootstrap credentials after use.

## Local development on macOS

Run these commands from `backend/` with Node 24. Use `LMS_BIND_HOST=127.0.0.1` in `.env` to keep the API local. Leaving the variable unset preserves the default NestJS binding.

- Use `.env` for the development database (`lms_dev`), its credentials and JWT secret. Keep development `ADMIN_*` values in `.env.local` and load them only for the initial seed with `node --env-file=.env.local -r ts-node/register src/database/seeds/seed.ts`.
- Use `.env.test.local` for a separate database (`lms_test`), its own credentials, JWT secret and test `ADMIN_*` values. Keep all three files private and out of Git. Exported shell variables take precedence over Node environment files.
- PostgreSQL can start at login via `brew services start postgresql@18`. Check with `brew services info postgresql@18`. Run `npm run start:dev` for the API on port 3100. In another terminal run `npm --prefix ../frontend run dev -- --host 127.0.0.1 --port 5174 --strictPort` for the Vue scaffold.

After adding migrations, update both databases. The following assumes an existing seeded development account.

```bash
npm run migration:run
node --env-file=.env.test.local -r ts-node/register node_modules/typeorm/cli.js migration:run -d src/database/data-source.ts
node --env-file=.env.test.local -r ts-node/register src/database/seeds/seed.ts
npm run test:e2e:local
```

## Demo data for local development

With the development database migrated (`npm run migration:run`) and the base roles seeded (`npm run seed`), run:

```bash
npm run seed:demo
```

The idempotent script creates or updates a realistic synthetic dataset in the database selected by `backend/.env`: academic years and terms (including closed history), demo ADMIN/TEACHER/STUDENT accounts, teacher groups and membership history, subjects, courses in different statuses, offerings, group assignments, enrollment history/manual overrides and a pending enrollment diff case. Existing non-demo accounts are not modified. The generated credentials and dataset summary are written to the ignored local file `backend/seed-demo.local.md`; do not commit that file.

Demo account emails (synthetic passwords stay in the local generated file):

- ADMIN: `admin.demo@lms.test`
- TEACHER: `teacher.demo@lms.test`, `teacher.demo2@lms.test`
- STUDENT: `student.demo1@lms.test` through `student.demo8@lms.test`

The Stage 4 scenario examples and data-model context are in [subjects and courses](../docs/modules/subjects-courses.md#local-demo-data).

## Database commands

```bash
npm run migration:show
npm run migration:run
npm run migration:revert
npm run migration:create -- src/database/migrations/Name
npm run migration:generate -- src/database/migrations/Name
```

For compiled builds, use `node node_modules/typeorm/cli.js migration:show -d dist/database/data-source.js` (or `migration:run`) and `node dist/database/seeds/seed.js`. Reverting the initial migration deletes all five domain tables and their data.

Schema synchronization is disabled. Review generated migrations before running them.

## Verification

```bash
npm run build
npm run lint
npm test -- --runInBand
```

For HTTP tests use an isolated local PostgreSQL database with no existing academic years, with a name ending in `_test`, a test JWT secret and test admin credentials. With these settings exported, run `npm run migration:run`, `npm run seed`, then `npm run test:e2e -- --runInBand`. Tests update the admin login timestamp and create and remove a random teacher.

Repository-level architecture and API documentation lives in `../docs/`.

## Student management

See [student workflows](../docs/modules/students.md), [membership rules](../docs/modules/groups.md) and [manual rollover](../docs/modules/academic-rollover.md). Stage 3 uses the existing migrations and environment settings. Run `npm run build`, `npm run lint -- --no-fix`, `npm test -- --runInBand` and `npm run test:e2e:local` after configuring the isolated test database. The last command includes parallel HTTP writes and transaction rollback tests.

## Stage 3.1 — Browser access

For local development set `CORS_ALLOWED_ORIGINS=http://127.0.0.1:5174` in the private backend `.env` and restart the API. Use the exact frontend origin, including the port. The API base URL is `http://127.0.0.1:3100`. Multiple canonical origins are comma-separated. A blank or missing setting leaves Nest CORS off. Invalid values, wildcards, credentials, paths and trailing slashes fail validation.

The planned production origin is `https://lms.its-403.ru`. Verify the external proxy separately before configuring it. Use one policy owner. Leave the variable empty if the proxy handles CORS. Otherwise set only the production frontend origin and pass OPTIONS, Authorization and response headers through unchanged. Never copy the local origin into production.

Run `npm run test:e2e:local` for preflight, error and HTTP Swagger checks. With an isolated, migrated and seeded local test database configured in `.env.test.local`, run the browser check from this directory.

```sh
npx playwright-core install chromium --only-shell
npm run test:cors:browser
```

The check starts two test pages and the real Nest API on loopback with ephemeral ports, creates disposable accounts and removes them on exit. To exercise the agreed origin when port 5174 is free, run `CORS_TEST_PORT=5174 npm run test:cors:browser`. No Vite server, development credentials or public Swagger are required.

## OpenAPI snapshot

Use Node 24 and run `npm ci` in backend. After changing controllers, DTOs or Swagger metadata run both commands and include the reviewed snapshot in the same commit.

```sh
npm run openapi:export
npm run openapi:check
```

Export writes [docs/api/openapi.json](../docs/api/openapi.json). Check validates the generated schema and compares exact bytes without writing. Both work from a clean checkout without env files, a database or a listening server. The [backend workflow](../.github/workflows/backend-openapi.yml) checks twice in separate processes. The PostgreSQL-backed Swagger test compares the HTTP document to the snapshot. Keep examples synthetic and review diffs for unintended credentials and personal information.

## Private material storage

Apply the Stage 5 migrations through `1797379900000-LessonAnnotations`. Set
`LMS_FILE_ROOT` to a persistent private directory writable by the API user
outside any static web root. The default `./storage/materials` is relative
to the backend working directory. Uploads create the directory on demand.
Keep the directory and database together for backup and restoration.
HTTP tests use a disposable temporary directory.

Configure per-file limits in MiB using the keys in [.env.example](.env.example).

| Variable | Default | Accepted extensions |
| --- | ---: | --- |
| LMS_UPLOAD_IMAGE_MIB | 20 | jpg, jpeg, png, gif, webp |
| LMS_UPLOAD_DOCUMENT_MIB | 100 | pdf, docx, pptx, xlsx, odt, ods, odp |
| LMS_UPLOAD_SOURCE_MIB | 10 | txt, md, csv, json, ts, js, jsx, tsx, sql, html, css, vue, py, go, java, c, cpp, h, cs, php, rs, sh, xml, yaml, yml |
| LMS_UPLOAD_ARCHIVE_MIB | 250 | zip, 7z, gz |
| LMS_UPLOAD_AUDIO_MIB | 250 | mp3, wav, ogg, m4a |
| LMS_UPLOAD_VIDEO_MIB | 2048 | mp4, webm |

[Upload and download API](../docs/API.md#material-files) uses binary bodies
and streams. The server checks extensions, basic header signatures or a
text prefix, and actual byte counts. These checks do not scan for malware
or fully decode files. No transcoding or resumable upload is provided.
Review disk capacity, upload timeouts and any proxy body limits before
large uploads. Preserve Range and Content-Range through the proxy.
