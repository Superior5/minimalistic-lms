import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { setupCors } from '../src/common/cors';
import { checkTestDatabase } from './local-database';

const local = 'http://127.0.0.1:5174';
const foreign = 'http://127.0.0.1:5175';
describe('Browser access', () => {
  let app: INestApplication<App>;
  let http: ReturnType<typeof request>;
  beforeAll(async () => {
    checkTestDatabase();
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    setupCors(app, local);
    await app.init();
    http = request(app.getHttpServer());
  });
  afterAll(async () => {
    await app?.close();
  });
  it.each([
    ['/auth/login', 'POST', 'content-type'],
    ['/auth/me', 'GET', 'authorization'],
    [
      '/teacher/files/versions/00000000-0000-4000-8000-000000000001',
      'GET',
      'authorization,range',
    ],
    [
      '/admin/students/00000000-0000-4000-8000-000000000001',
      'PATCH',
      'authorization,content-type',
    ],
    [
      '/courses/00000000-0000-4000-8000-000000000001/offerings/00000000-0000-4000-8000-000000000002/groups/00000000-0000-4000-8000-000000000003',
      'DELETE',
      'authorization,content-type',
    ],
  ])('allows preflight without a JWT on %s', async (path, method, headers) => {
    const r = await http
      .options(path)
      .set('Origin', local)
      .set('Access-Control-Request-Method', method)
      .set('Access-Control-Request-Headers', headers)
      .expect(204)
      .expect('Access-Control-Allow-Origin', local)
      .expect('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS')
      .expect(
        'Access-Control-Allow-Headers',
        'Authorization,Content-Type,Range',
      )
      .expect('Access-Control-Max-Age', '600')
      .expect('Vary', /Origin/);
    expect(r.headers['access-control-allow-credentials']).toBeUndefined();
  });
  it.each([foreign, 'http://localhost:5174', 'null', 'https://lms.its-403.ru'])(
    'omits permission for %s',
    async (origin) => {
      const pre = await http
        .options('/auth/me')
        .set('Origin', origin)
        .set('Access-Control-Request-Method', 'GET')
        .set('Access-Control-Request-Headers', 'authorization');
      const actual = await http
        .get('/auth/me')
        .set('Origin', origin)
        .expect(401);
      for (const r of [pre, actual])
        expect(r.headers['access-control-allow-origin']).toBeUndefined();
    },
  );
  it('exposes unauthorized and validation bodies', async () => {
    await http
      .get('/auth/me')
      .set('Origin', local)
      .expect(401)
      .expect('Access-Control-Allow-Origin', local);
    await http
      .post('/auth/login')
      .send({})
      .set('Origin', local)
      .expect(400)
      .expect('Access-Control-Allow-Origin', local);
  });
  it('keeps the normal auth guard without Origin', async () => {
    const r = await http.get('/auth/me').expect(401);
    expect(r.headers['access-control-allow-origin']).toBeUndefined();
  });
});
