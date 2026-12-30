import type { INestApplication } from '@nestjs/common';

export function allowedOrigins(value?: string): string[] {
  if (!value?.trim()) return [];
  const origins = value.split(',').map((entry) => entry.trim());
  for (const origin of origins) {
    const url = URL.parse(origin);
    if (
      !url ||
      !['https:', 'http:'].includes(url.protocol) ||
      origin.includes('*') ||
      url.origin !== origin
    ) {
      throw new Error(
        'CORS_ALLOWED_ORIGINS requires exact HTTP(S) origins without paths',
      );
    }
  }
  return [...new Set(origins)];
}

export function setupCors(
  app: INestApplication,
  value = process.env.CORS_ALLOWED_ORIGINS,
) {
  const origin = allowedOrigins(value);
  if (!origin.length) return;
  app.enableCors({
    origin,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type', 'Range'],
    exposedHeaders: ['Accept-Ranges', 'Content-Range', 'Content-Disposition'],
    credentials: false,
    optionsSuccessStatus: 204,
    maxAge: 600,
  });
}
