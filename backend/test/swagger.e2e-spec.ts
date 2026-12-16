import { Test } from '@nestjs/testing';
import { App } from 'supertest/types';
import request from 'supertest';
import { OpenAPIObject } from '@nestjs/swagger';
import { AppModule } from '../src/app.module';
import { setupSwagger } from '../src/swagger';
import { checkTestDatabase } from './local-database';
describe('OpenAPI', () => {
  it.each([
    { NODE_ENV: 'test', SWAGGER_ENABLED: 'false' },
    { NODE_ENV: 'production', SWAGGER_ENABLED: 'true' },
    { NODE_ENV: 'production' },
    { NODE_ENV: 'test', SWAGGER_ENABLED: 'true' },
  ])('exposes documentation only when configured: %j', async (env) => {
    checkTestDatabase();
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    const app = module.createNestApplication();
    try {
      setupSwagger(app, env);
      await app.init();
      const http = request(app.getHttpServer() as App);
      const enabled = env.NODE_ENV === 'test' && env.SWAGGER_ENABLED === 'true';
      await http.get('/api/docs').expect(enabled ? 200 : 404);
      const json = await http.get('/api/docs-json').expect(enabled ? 200 : 404);
      if (!enabled) return;
      const doc = JSON.parse(json.text) as OpenAPIObject;
      expect(doc.components?.securitySchemes?.bearer).toMatchObject({
        type: 'http',
        scheme: 'bearer',
      });
      expect(json.text).not.toMatch(/passwordHash|tokenVersion/);
      expect(
        Object.values(doc.paths).flatMap((path) => Object.keys(path)),
      ).toHaveLength(32);
      for (const url of [
        '/auth/login',
        '/auth/me',
        '/auth/change-password',
        '/admin/teachers',
        '/admin/teachers/{id}/reset-password',
        '/academic-years/active',
        '/admin/academic-years/{yearId}/terms',
        '/teacher/groups',
        '/teacher/groups/{groupId}/academic-years/{groupYearId}/students',
      ])
        expect(doc.paths[url]).toBeDefined();
      expect(doc.paths['/teacher/groups'].post?.responses[409]).toBeDefined();
      expect(doc.paths['/academic-years'].get?.security).toEqual([
        { bearer: [] },
      ]);
      expect(doc.components?.schemas?.YearView).toMatchObject({
        properties: {
          status: { enum: ['PLANNED', 'ACTIVE', 'CLOSED'] },
          startDate: { format: 'date' },
        },
      });
      expect(doc.components?.schemas?.StudentsPage).toMatchObject({
        properties: {
          items: { items: { $ref: '#/components/schemas/MembershipView' } },
        },
      });
      expect(doc.components?.schemas?.CreateGroupDto).toMatchObject({
        required: [
          'code',
          'name',
          'admissionYear',
          'studyYear',
          'academicYearId',
        ],
      });
    } finally {
      await app.close();
    }
  });
});
