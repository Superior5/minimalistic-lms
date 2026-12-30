import { setupLessonBodyParser } from './content/document/body-parser';
import { setupCors } from './common/cors';
import { setupSwagger } from './swagger';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  setupCors(app);
  setupLessonBodyParser(app);
  setupSwagger(app);
  const port = process.env.PORT ?? 3100;
  const host = process.env.LMS_BIND_HOST;
  if (host) {
    await app.listen(port, host);
  } else {
    await app.listen(port);
  }
}
void bootstrap();
