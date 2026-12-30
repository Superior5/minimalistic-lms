import { v2Schemas } from './content/document/v2.schema';
import { LessonDocument } from './content/lesson-document.dto';
import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
export function setupSwagger(
  app: INestApplication,
  env: NodeJS.ProcessEnv = process.env,
) {
  const enabled =
    env.SWAGGER_ENABLED === undefined
      ? env.NODE_ENV === 'development'
      : env.SWAGGER_ENABLED === 'true';
  if (!enabled) return;
  if (env.NODE_ENV === 'production' && env.SWAGGER_BEHIND_PROXY !== 'true')
    return;
  const doc = createOpenApiDocument(app);
  SwaggerModule.setup('api/docs', app, doc, {
    raw: ['json'],
    jsonDocumentUrl: 'api/docs-json',
  });
}

export function createOpenApiDocument(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle('LMS API')
    .setDescription('Learning Management System REST API')
    .setVersion('3.0')
    .addBearerAuth()
    .build();
  const doc = SwaggerModule.createDocument(app, config, {
    autoTagControllers: false,
    extraModels: [LessonDocument],
  });
  Object.assign(doc.components!.schemas!, v2Schemas);
  for (const name of [
    'CreateNewStudentEnrollmentDto',
    'ExistingStudentEnrollmentDto',
  ]) {
    const schema = doc.components?.schemas?.[name];
    if (schema && !('$ref' in schema)) schema.additionalProperties = false;
  }
  return doc;
}
