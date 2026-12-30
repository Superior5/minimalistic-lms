import type { INestApplication } from '@nestjs/common';
import { Router, json, type ErrorRequestHandler } from 'express';
import { bounded, lessonBodyLimit } from './v2.validation';

// Install before Nest's default JSON parser. Other routes keep their normal limits.
export function setupLessonBodyParser(app: INestApplication) {
  const router = Router();
  router.patch(
    '/courses/:courseId/sections/:sectionId/lessons/:lessonId',
    json({ limit: lessonBodyLimit }),
    (req, res, next) => {
      if (!bounded(req.body)) {
        res.status(400).json({
          statusCode: 400,
          code: 'INVALID_DOCUMENT',
          message: 'Invalid string, key or excessive JSON depth',
        });
        return;
      }
      next();
    },
  );
  const handleLimit: ErrorRequestHandler = (
    error: unknown,
    _req,
    res,
    next,
  ) => {
    if (
      error instanceof Error &&
      'type' in error &&
      error.type === 'entity.too.large'
    ) {
      res.status(413).json({
        statusCode: 413,
        code: 'LESSON_BODY_TOO_LARGE',
        message: 'Lesson save JSON exceeds 2 MiB',
      });
      return;
    }
    next(error);
  };
  router.use(handleLimit);
  app.use(router);
}
