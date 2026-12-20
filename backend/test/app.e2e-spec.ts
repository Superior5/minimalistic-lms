import { checkTestDatabase } from './local-database';
import { randomUUID } from 'node:crypto';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { User } from '../src/users/entities';

describe('LMS API (e2e)', () => {
  let app: INestApplication<App>;
  let http: ReturnType<typeof request>;
  let admin: string;
  const teachers = '/admin/teachers';
  const email = randomUUID() + '@example.test';

  async function login(email: string, password: string) {
    const response = await http
      .post('/auth/login')
      .send({ email, password })
      .expect(201);
    expect(response.text).not.toMatch(
      /tokenVersion|passwordHash|deletedAt|temporaryPassword/,
    );
    const { accessToken } = response.body as { accessToken: string };
    return 'Bearer ' + accessToken;
  }

  beforeAll(async () => {
    checkTestDatabase();
    if (
      !process.env.DB_DATABASE?.endsWith('_test') ||
      !process.env.ADMIN_EMAIL ||
      !process.env.ADMIN_PASSWORD
    ) {
      throw new Error(
        'Use a seeded *_test database with test ADMIN_EMAIL and ADMIN_PASSWORD',
      );
    }
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    http = request(app.getHttpServer());
    admin = await login(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
  });

  afterAll(async () => {
    if (!app) return;
    try {
      await app.get(DataSource).getRepository(User).delete({ email });
    } finally {
      await app.close();
    }
  });

  it('preserves the root endpoint', async () => {
    await http.get('/').expect(200).expect('Hello World! V2');
  });

  it('requires a bearer token and loads the current admin', async () => {
    await http.get('/auth/me').expect(401);
    const me = await http
      .get('/auth/me')
      .set('Authorization', admin)
      .expect(200);
    expect(me.body).toMatchObject({ isActive: true });
    expect((me.body as { roles: string[] }).roles).toContain('ADMIN');
    expect(me.text).not.toMatch(/tokenVersion|passwordHash|deletedAt/);
  });

  it('manages a teacher and rechecks access after blocking and soft deletion', async () => {
    const dto = {
      email,
      firstName: 'Ivan',
      lastName: 'Ivanov',
      department: 'IT',
    };
    const created = await http
      .post(teachers)
      .set('Authorization', admin)
      .send(dto)
      .expect(201);
    expect(created.body).toMatchObject({
      user: {
        email,
        firstName: dto.firstName,
        lastName: dto.lastName,
        roles: ['TEACHER'],
        mustChangePassword: true,
        teacherProfile: { department: 'IT' },
      },
    });
    expect(created.text).not.toMatch(/tokenVersion|passwordHash|deletedAt/);
    const {
      user: { id },
      temporaryPassword,
    } = created.body as { user: { id: string }; temporaryPassword: string };
    const path = teachers + '/' + id;
    await http
      .post(teachers)
      .set('Authorization', admin)
      .send({ ...dto, email: ' ' + email.toUpperCase() + ' ' })
      .expect(409);
    const token = await login(email, temporaryPassword);
    const forbidden = await http
      .get(teachers)
      .set('Authorization', token)
      .expect(403);
    expect(forbidden.body).toMatchObject({ code: 'PASSWORD_CHANGE_REQUIRED' });
    await http.get('/auth/me').set('Authorization', token).expect(200);
    const legacy = app.get(JwtService).sign({ sub: id });
    await http
      .get('/auth/me')
      .set('Authorization', 'Bearer ' + legacy)
      .expect(401);
    const list = await http
      .get(teachers)
      .set('Authorization', admin)
      .query({ search: email, isActive: false })
      .expect(200);
    expect(list.body).toMatchObject({ total: 0 });
    const active = await http
      .get(teachers)
      .set('Authorization', admin)
      .query({ search: email, isActive: true })
      .expect(200);
    expect(active.body).toMatchObject({
      items: [{ id }],
      total: 1,
      totalPages: 1,
    });
    expect(active.text).not.toMatch(
      /tokenVersion|passwordHash|deletedAt|temporaryPassword/,
    );
    for (const field of ['email', 'firstName', 'lastName']) {
      await http
        .patch(path)
        .set('Authorization', admin)
        .send({ [field]: null })
        .expect(400);
    }
    await http
      .patch(path)
      .set('Authorization', admin)
      .send({ firstName: 'Peter', department: null })
      .expect(200);
    const detail = await http.get(path).set('Authorization', admin).expect(200);
    expect(detail.body).toMatchObject({
      firstName: 'Peter',
      teacherProfile: { department: null },
    });
    expect(detail.text).not.toMatch(
      /tokenVersion|passwordHash|deletedAt|temporaryPassword/,
    );
    const newPassword = randomUUID();
    const wrongCurrentPassword = await http
      .post('/auth/change-password')
      .set('Authorization', token)
      .send({ currentPassword: 'wrong-password', newPassword })
      .expect(401);
    expect(wrongCurrentPassword.body).toEqual({
      statusCode: 401,
      code: 'CURRENT_PASSWORD_INCORRECT',
      message: 'Current password is incorrect',
    });
    await http.get('/auth/me').set('Authorization', token).expect(200);
    const expired = app
      .get(JwtService)
      .sign(
        { sub: id, version: 0, exp: Math.floor(Date.now() / 1000) - 60 },
        { secret: process.env.JWT_SECRET },
      );
    const expiredChange = await http
      .post('/auth/change-password')
      .set('Authorization', 'Bearer ' + expired)
      .send({ currentPassword: temporaryPassword, newPassword })
      .expect(401);
    expect(expiredChange.body).not.toHaveProperty('code');
    const attempts = await Promise.all(
      [1, 2].map(() =>
        http
          .post('/auth/change-password')
          .set('Authorization', token)
          .send({ currentPassword: temporaryPassword, newPassword }),
      ),
    );
    expect(attempts.map((r) => r.status).sort()).toEqual([201, 401]);
    await http.get('/auth/me').set('Authorization', token).expect(401);
    const revokedChange = await http
      .post('/auth/change-password')
      .set('Authorization', token)
      .send({ currentPassword: newPassword, newPassword: randomUUID() })
      .expect(401);
    expect(revokedChange.body).not.toHaveProperty('code');
    const normal = await login(email, newPassword);
    await http.get(teachers).set('Authorization', normal).expect(403);
    const me = await http
      .get('/auth/me')
      .set('Authorization', normal)
      .expect(200);
    expect(me.body).toMatchObject({ mustChangePassword: false });
    const reset = await http
      .post(path + '/reset-password')
      .set('Authorization', admin)
      .expect(201);
    await http
      .post('/auth/login')
      .send({ email, password: newPassword })
      .expect(401);
    await http.get('/auth/me').set('Authorization', normal).expect(401);
    const password = (reset.body as { temporaryPassword: string })
      .temporaryPassword;
    const fresh = await login(email, password);
    await http
      .patch(path + '/status')
      .set('Authorization', admin)
      .send({ isActive: false })
      .expect(200);
    await http.get('/auth/me').set('Authorization', fresh).expect(401);
    await http
      .patch(path + '/status')
      .set('Authorization', admin)
      .send({ isActive: true })
      .expect(200);
    await http.get('/auth/me').set('Authorization', fresh).expect(401);
    const unblocked = await login(email, password);
    await app.get(DataSource).getRepository(User).softDelete({ id });
    await http.get('/auth/me').set('Authorization', unblocked).expect(401);
    await http.post('/auth/login').send({ email, password }).expect(401);
  });
});
