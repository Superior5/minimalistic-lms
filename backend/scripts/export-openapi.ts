import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import SwaggerParser from '@apidevtools/swagger-parser';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { createOpenApiDocument } from '../src/swagger';

const snapshot = resolve(__dirname, '../../docs/api/openapi.json');

function serialize(document: unknown) {
  return (
    JSON.stringify(
      document,
      (_key, value: unknown) => {
        if (!value || typeof value !== 'object' || Array.isArray(value))
          return value;
        return Object.fromEntries(
          Object.keys(value)
            .sort()
            .map((key) => [key, (value as Record<string, unknown>)[key]]),
        );
      },
      2,
    ) + '\n'
  );
}

async function generate() {
  // Set disposable bootstrap values before Nest instantiates providers. No connection is opened.
  Object.assign(process.env, {
    NODE_ENV: 'test',
    JWT_SECRET: randomUUID(),
    DB_HOST: '127.0.0.1',
    DB_PORT: '1',
    DB_USERNAME: 'offline',
    DB_PASSWORD: randomUUID(),
    DB_DATABASE: 'offline_test',
  });
  const db = new DataSource({ type: 'postgres' });
  db.initialize = () => {
    throw new Error('OpenAPI export cannot connect to a database');
  };
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(DataSource)
    .useValue(db)
    .compile();
  const app = moduleRef.createNestApplication();
  try {
    const json = serialize(createOpenApiDocument(app));
    // Validate a copy because the parser resolves references in place.
    await SwaggerParser.validate(JSON.parse(json) as SwaggerParser['api'], {
      resolve: { external: false },
    });
    return json;
  } finally {
    await app.close();
  }
}

async function main() {
  const json = await generate();
  if (process.argv.includes('--check')) {
    const current = await readFile(snapshot, 'utf8').catch(
      (err: NodeJS.ErrnoException) => {
        if (err.code === 'ENOENT') return null;
        throw err;
      },
    );
    if (current !== json)
      throw new Error(
        'OpenAPI snapshot is missing or outdated. Run npm run openapi:export and commit docs/api/openapi.json.',
      );
    console.log('OpenAPI snapshot matches the backend.');
  } else {
    await mkdir(dirname(snapshot), { recursive: true });
    await writeFile(snapshot, json);
    console.log('Updated docs/api/openapi.json');
  }
}
if (require.main === module)
  void main().catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
