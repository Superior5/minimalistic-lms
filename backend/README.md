# LMS backend

NestJS 11 REST API using PostgreSQL, TypeORM migrations, bearer JWT authentication, and database-backed RBAC.

## Setup

```bash
npm install
cp -n .env.example .env
# Configure the environment below before running the next commands.
npm run migration:run
npm run seed
npm run start:dev
```

Set `DB_HOST`, `DB_PORT` (default 5432), `DB_USERNAME`, `DB_PASSWORD`, `DB_DATABASE`, a random private `JWT_SECRET` and `JWT_EXPIRES_IN` (default 1d). PostgreSQL must provide `uuid-ossp`.

`npm run seed` upserts ADMIN, TEACHER and STUDENT. Set `ADMIN_EMAIL`, `ADMIN_PASSWORD` (8–200 characters), `ADMIN_FIRST_NAME` and `ADMIN_LAST_NAME` to bootstrap an administrator. `ADMIN_MIDDLE_NAME` is optional. Missing required admin settings skip bootstrap. An existing account with that normalized email gains ADMIN without changing its password. Check the target email before running and remove bootstrap credentials after use.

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

For HTTP tests use a dedicated disposable PostgreSQL database with a name ending in `_test`, a test JWT secret and test admin credentials. With these settings exported, run `npm run migration:run`, `npm run seed`, then `npm run test:e2e -- --runInBand`. Tests update the admin login timestamp and create and remove a random teacher.

Repository-level architecture and API documentation lives in `../docs/`.
