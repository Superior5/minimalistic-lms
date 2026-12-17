import { createServer, Server } from 'node:http';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import { chromium } from 'playwright-core';
import { DataSource, In } from 'typeorm';
import { AppModule } from '../src/app.module';
import { PasswordService } from '../src/auth/password.service';
import { setupCors } from '../src/common/cors';
import { grantRole } from '../src/users/account-operations';
import { RoleCode } from '../src/users/constants/role-code.enum';
import { User } from '../src/users/entities';
import { checkTestDatabase } from './local-database';

async function servePage(server: Server, port = 0) {
  server.on('request', (_request, response) => {
    response.writeHead(200, { 'Content-Type': 'text/html' });
    response.end('<!doctype html><title>CORS</title>');
  });
  server.listen(port, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  return 'http://127.0.0.1:' + address.port;
}

async function run() {
  checkTestDatabase();
  const allowedPage = createServer();
  const foreignPage = createServer();
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication();
  const db = app.get(DataSource);
  const adminEmail = randomUUID() + '@example.test';
  const studentEmail = randomUUID() + '@example.test';
  const password = randomUUID();
  try {
    const origin = await servePage(
      allowedPage,
      Number(process.env.CORS_TEST_PORT ?? 0),
    );
    const foreign = await servePage(foreignPage);
    setupCors(app, origin);
    await app.listen(0, '127.0.0.1');
    const api = await app.getUrl();
    const admin = await db.manager.save(User, {
      email: adminEmail,
      firstName: 'Browser',
      lastName: 'Test',
      passwordHash: await app.get(PasswordService).hash(password),
    });
    await grantRole(db.manager, admin.id, RoleCode.ADMIN);
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      await page.goto(origin);
      await page.evaluate(
        async ({ api, adminEmail, password, studentEmail }) => {
          type Result = {
            accessToken?: string;
            user?: { mustChangePassword: boolean };
            student?: { id: string };
            temporaryPassword?: string;
            code?: string;
            email?: string;
            firstName?: string;
            message?: unknown;
          };
          async function call(
            path: string,
            expected: number,
            token?: string,
            data?: object,
            method = data ? 'POST' : 'GET',
          ) {
            const response = await fetch(api + path, {
              method,
              credentials: 'omit',
              headers: {
                ...(data ? { 'Content-Type': 'application/json' } : {}),
                ...(token ? { Authorization: 'Bearer ' + token } : {}),
              },
              body: data ? JSON.stringify(data) : undefined,
            });
            if (response.status !== expected)
              throw new Error(
                method + ' ' + path + ' returned ' + response.status,
              );
            return (await response.json()) as Result;
          }
          const invalid = await call('/auth/login', 400, undefined, {});
          if (!Array.isArray(invalid.message))
            throw new Error('Missing validation messages');
          await call('/auth/me', 401);
          const jwt = (
            await call('/auth/login', 201, undefined, {
              email: adminEmail,
              password,
            })
          ).accessToken;
          if (!jwt || (await call('/auth/me', 200, jwt)).email !== adminEmail)
            throw new Error('Invalid identity');
          const dto = {
            email: studentEmail,
            firstName: 'Browser',
            lastName: 'Student',
          };
          const created = await call('/admin/students', 201, jwt, dto);
          const updated = await call(
            '/admin/students/' + created.student?.id,
            200,
            jwt,
            { firstName: 'Edited' },
            'PATCH',
          );
          if (updated.firstName !== 'Edited') throw new Error('PATCH failed');
          await call('/admin/students', 409, jwt, dto);
          const temporary = await call('/auth/login', 201, undefined, {
            email: studentEmail,
            password: created.temporaryPassword,
          });
          if (!temporary.user?.mustChangePassword)
            throw new Error('Missing password change flag');
          await call('/auth/me', 200, temporary.accessToken);
          const restricted = await call(
            '/admin/students',
            403,
            temporary.accessToken,
          );
          if (restricted.code !== 'PASSWORD_CHANGE_REQUIRED')
            throw new Error('Missing password change code');
          const newPassword = crypto.randomUUID();
          await call('/auth/change-password', 201, temporary.accessToken, {
            currentPassword: created.temporaryPassword,
            newPassword,
          });
          await call('/auth/me', 401, temporary.accessToken);
          const fresh = await call('/auth/login', 201, undefined, {
            email: studentEmail,
            password: newPassword,
          });
          if (fresh.user?.mustChangePassword !== false)
            throw new Error('Re-login failed');
          await call('/auth/me', 200, fresh.accessToken);
          await call('/admin/students', 403, fresh.accessToken);
          for (let i = 2; i < 60; i++)
            await call('/admin/students', 400, jwt, {});
          const limit = await call('/admin/students', 429, jwt, {});
          if (limit.code !== 'REGISTRATION_RATE_LIMIT')
            throw new Error('Missing rate limit code');
        },
        { api, adminEmail, password, studentEmail },
      );
      await page.goto(foreign);
      const blocked = await page.evaluate(async (api) => {
        const results = await Promise.allSettled([
          fetch(api + '/auth/me'),
          fetch(api + '/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: '{}',
          }),
        ]);
        return results.every(
          (r) => r.status === 'rejected' && r.reason instanceof TypeError,
        );
      }, api);
      assert.ok(blocked, 'Unauthorized origin could read the API');
      console.log(
        'Chromium passed: login, me, PATCH, forced change, re-login, 400/401/403/409/429, foreign origin denied.',
      );
    } finally {
      await browser.close();
    }
  } finally {
    try {
      await db.manager.delete(User, { email: In([studentEmail, adminEmail]) });
    } finally {
      allowedPage.close();
      foreignPage.close();
      await app.close();
    }
  }
}
void run().catch((err: Error) => {
  console.error(err.message);
  process.exitCode = 1;
});
