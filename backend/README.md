# LMS backend

NestJS 11 REST API using PostgreSQL, TypeORM migrations, bearer JWT authentication, and database-backed RBAC.

## Setup

```bash
npm install
cp .env.example .env
npm run migration:run
npm run seed
npm run start:dev
```

Set a strong `JWT_SECRET` and real database credentials before starting. Optional `ADMIN_*` variables let `npm run seed` create or attach the initial ADMIN role without storing its password in a migration.

## Database commands

```bash
npm run migration:show
npm run migration:run
npm run migration:revert
npm run migration:create -- src/database/migrations/Name
npm run migration:generate -- src/database/migrations/Name
```

Schema synchronization is disabled. Review generated migrations before running them.

## Verification

```bash
npm run build
npm run lint
npm test -- --runInBand
```

Repository-level architecture and API documentation lives in `../docs/`.
