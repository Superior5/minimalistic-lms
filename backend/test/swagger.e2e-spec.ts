import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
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
      const snapshot = readFileSync(
        resolve(__dirname, '../../docs/api/openapi.json'),
        'utf8',
      );
      expect(doc).toEqual(JSON.parse(snapshot));
      for (const path of [
        '/admin/students',
        '/teacher/groups/{groupId}/academic-years/{groupYearId}/students',
      ]) {
        expect(doc.paths[path].post?.responses[429]).toMatchObject({
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ApiError' },
              example: { code: 'REGISTRATION_RATE_LIMIT', statusCode: 429 },
            },
          },
        });
      }
      expect(doc.paths['/admin/students'].get?.responses[403]).toMatchObject({
        content: {
          'application/json': {
            examples: {
              passwordChange: { value: { code: 'PASSWORD_CHANGE_REQUIRED' } },
            },
          },
        },
      });
      expect(
        doc.paths['/auth/change-password'].post?.responses[401],
      ).toMatchObject({
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ApiError' },
            examples: {
              currentPassword: {
                value: {
                  statusCode: 401,
                  code: 'CURRENT_PASSWORD_INCORRECT',
                  message: 'Current password is incorrect',
                },
              },
              unauthorized: {
                value: { statusCode: 401, message: 'Unauthorized' },
              },
            },
          },
        },
      });
      expect(doc.components?.securitySchemes?.bearer).toMatchObject({
        type: 'http',
        scheme: 'bearer',
      });
      expect(json.text).not.toMatch(/passwordHash|tokenVersion/);
      expect(
        Object.values(doc.paths).flatMap((path) => Object.keys(path)),
      ).toHaveLength(128);
      for (const url of [
        '/auth/login',
        '/auth/me',
        '/auth/change-password',
        '/admin/teachers',
        '/admin/teachers/{id}/reset-password',
        '/academic-years/active',
        '/admin/academic-years/{yearId}/terms',
        '/admin/academic-terms/{id}/close',
        '/admin/academic-terms/{id}/reopen',
        '/teacher/groups',
        '/teacher/groups/{groupId}/academic-years/{groupYearId}/students',
        '/subjects',
        '/admin/subjects',
        '/courses',
        '/courses/{courseId}/sections',
        '/courses/{courseId}/sections/{sectionId}/lessons',
        '/courses/{courseId}/sections/{sectionId}/lessons/{lessonId}',
        '/courses/{courseId}/sections/{sectionId}/publications',
        '/courses/{courseId}/sections/{sectionId}/revisions/{revisionId}/restore',
        '/courses/{courseId}/offerings/{offeringId}',
        '/courses/{courseId}/offerings/{offeringId}/groups',
        '/courses/{courseId}/offerings/{offeringId}/groups/{linkId}',
        '/courses/{courseId}/offerings/{offeringId}/enrollments',
        '/courses/{courseId}/offerings/{offeringId}/enrollment-diff',
        '/courses/{courseId}/offerings/{offeringId}/enrollment-sync',
        '/student/enrollments/{enrollmentId}/marks',
        '/student/enrollments/{enrollmentId}/threads/{threadId}/replies',
        '/student/enrollments/{enrollmentId}/lessons/{lessonId}/versions/{publicationId}',
        '/courses/{courseId}/offerings/{offeringId}/discussion-settings',
        '/courses/{courseId}/offerings/{offeringId}/threads',
        '/teacher/files',
        '/courses/{courseId}/library',
        '/courses/{courseId}/offerings/{offeringId}/library',
        '/student/enrollments/{enrollmentId}/library',
        '/student/enrollments/{enrollmentId}/lessons/{lessonId}/files/{versionId}',
        '/student/courses',
        '/courses/{courseId}/navigation',
        '/courses/{courseId}/offerings/{offeringId}/archive-access',
        '/student/enrollments/{enrollmentId}/outline',
        '/student/enrollments/{enrollmentId}/lessons/{lessonId}',
        '/student/enrollments/{enrollmentId}/lessons/{lessonId}/complete',
      ])
        expect(doc.paths[url]).toBeDefined();
      for (const name of ['EditLessonDto', 'DraftLesson', 'StudentLesson']) {
        expect(doc.components?.schemas?.[name]).toMatchObject({
          properties: {
            document: {
              oneOf: [
                { $ref: '#/components/schemas/LessonDocument' },
                { $ref: '#/components/schemas/LessonDocumentV2' },
              ],
            },
          },
        });
      }
      expect(doc.components?.schemas?.LessonDocumentV2).toMatchObject({
        additionalProperties: false,
        properties: {
          schemaVersion: { enum: [2] },
          blocks: { items: { $ref: '#/components/schemas/LessonV2Block' } },
        },
      });
      expect(doc.paths['/teacher/files'].post?.requestBody).toMatchObject({
        content: {
          'application/octet-stream': {
            schema: { type: 'string', format: 'binary' },
          },
        },
      });
      expect(
        doc.paths['/teacher/files/versions/{versionId}'].get?.responses[206],
      ).toBeDefined();
      expect(doc.paths['/courses'].post?.security).toEqual([{ bearer: [] }]);
      expect(doc.paths['/courses'].post?.responses['403']).toBeDefined();
      expect(
        doc.paths['/courses/{courseId}/offerings/{offeringId}/enrollment-sync']
          .post?.responses['409'],
      ).toBeDefined();
      expect(doc.components?.schemas?.EnrollmentSyncDto).toMatchObject({
        properties: {
          confirm: { type: 'boolean', enum: [true] },
          items: { minItems: 1, maxItems: 500 },
        },
        required: ['items', 'confirm'],
      });
      expect(doc.components?.schemas?.EnrollmentDiffItem).toMatchObject({
        properties: {
          proposedAction: { enum: ['ADD', 'REMOVE', 'NONE'] },
        },
      });
      expect(doc.components?.schemas?.CourseOfferingView).toBeUndefined();
      expect(doc.components?.schemas?.OfferingView).toMatchObject({
        properties: {
          status: {
            enum: ['DRAFT', 'ACTIVE', 'COMPLETED', 'ARCHIVED'],
          },
        },
      });
      expect(doc.components?.schemas?.CreateCourseOfferingDto).toMatchObject({
        required: ['academicTermId'],
      });
      expect(doc.components?.schemas?.TermView).toMatchObject({
        properties: {
          closedAt: { nullable: true, format: 'date-time' },
          closedById: { nullable: true, format: 'uuid' },
        },
      });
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
      const root = '/teacher/groups/{groupId}/academic-years/';
      const state = root + '{groupYearId}/';
      const period = state + 'memberships/{membershipId}';
      const source = root + '{sourceGroupYearId}/';
      const student = '/admin/students/{studentId}';
      const operations = [
        doc.paths['/admin/students'].get,
        doc.paths['/admin/students'].post,
        doc.paths[student].get,
        doc.paths[student].patch,
        doc.paths[student + '/status'].patch,
        doc.paths[student + '/reset-password'].post,
        doc.paths['/admin/users/{userId}/student-role'].post,
        doc.paths['/teacher/students'].get,
        doc.paths['/teacher/students/{studentId}'].get,
        doc.paths['/teacher/students/{studentId}/memberships'].get,
        doc.paths[state + 'students'].post,
        doc.paths[period].get,
        ...['close', 'transfer', 'restore'].map(
          (action) => doc.paths[period + '/' + action].post,
        ),
        doc.paths[source + 'rollover-preview'].get,
        doc.paths[source + 'rollover'].post,
      ];
      for (const operation of operations) {
        expect(operation?.security).toEqual([{ bearer: [] }]);
        expect(operation?.responses).toHaveProperty('403');
      }
      const enrollment = doc.paths[state + 'students'].post;
      expect(enrollment?.requestBody).toMatchObject({
        content: {
          'application/json': {
            schema: {
              discriminator: { propertyName: 'mode' },
              oneOf: [
                { $ref: '#/components/schemas/CreateNewStudentEnrollmentDto' },
                { $ref: '#/components/schemas/ExistingStudentEnrollmentDto' },
              ],
            },
          },
        },
      });
      expect(enrollment?.responses[429]).toBeDefined();
      expect(
        doc.components?.schemas?.ExistingStudentEnrollmentDto,
      ).toMatchObject({
        additionalProperties: false,
        properties: {
          mode: { enum: ['EXISTING'] },
          email: { format: 'email' },
        },
      });
      expect(doc.components?.schemas?.ExecuteRolloverDto).toMatchObject({
        properties: {
          confirm: { type: 'boolean', enum: [true] },
          membershipIds: { minItems: 1, maxItems: 500, uniqueItems: true },
        },
      });
      expect(doc.paths[source + 'rollover'].post?.responses[409]).toBeDefined();
      expect(
        Object.entries(doc.components?.schemas ?? {})
          .filter(
            ([, schema]) =>
              'properties' in schema && schema.properties?.temporaryPassword,
          )
          .map(([name]) => name)
          .sort(),
      ).toEqual([
        'CreatedStudent',
        'CreatedTeacher',
        'NewEnrollment',
        'ResetStudentPassword',
        'TemporaryPassword',
      ]);
      expect(doc.components?.schemas?.TeacherStudentsPage).toMatchObject({
        properties: {
          total: { type: 'integer' },
          items: { items: { $ref: '#/components/schemas/TeacherStudent' } },
        },
      });
      expect(doc.components?.schemas?.MembershipRecord).toMatchObject({
        properties: { leftAt: { nullable: true, format: 'date-time' } },
      });
      expect(doc.components?.schemas?.RolloverResult).toMatchObject({
        properties: {
          transferredCount: { type: 'integer' },
          items: { items: { $ref: '#/components/schemas/RolloverItem' } },
        },
      });
      expect(doc.components?.schemas?.CloseMembershipDto).toMatchObject({
        properties: {
          status: {
            enum: ['EXPELLED', 'ACADEMIC_LEAVE', 'GRADUATED', 'COMPLETED'],
          },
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
