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
  const config = new DocumentBuilder()
    .setTitle('LMS API')
    .setDescription('Learning Management System REST API')
    .setVersion('2.1')
    .addBearerAuth()
    .build();
  const doc = SwaggerModule.createDocument(app, config, {
    autoTagControllers: false,
  });
  SwaggerModule.setup('api/docs', app, doc, {
    raw: ['json'],
    jsonDocumentUrl: 'api/docs-json',
  });
}
