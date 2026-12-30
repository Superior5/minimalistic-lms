import { applyDecorators } from '@nestjs/common';
import {
  ApiOperation,
  ApiHeader,
  ApiParam,
  ApiResponse,
} from '@nestjs/swagger';
const binary = { type: 'string', format: 'binary' };
export function download(summary: string, ids: string[]) {
  const content = {
    'application/octet-stream': { schema: binary },
    'application/pdf': { schema: binary },
    'application/zip': { schema: binary },
    'application/x-7z-compressed': { schema: binary },
    'application/gzip': { schema: binary },
    'audio/*': { schema: binary },
    'image/*': { schema: binary },
    'video/*': { schema: binary },
  };
  return applyDecorators(
    ApiOperation({ summary }),
    ...ids.map((name) => ApiParam({ name, type: String, format: 'uuid' })),
    ApiHeader({
      name: 'Range',
      required: false,
      description: 'One byte range, e.g. bytes=0-4095',
    }),
    ApiResponse({ status: 200, description: 'Full file', content }),
    ApiResponse({ status: 206, description: 'Single byte range', content }),
    ApiResponse({ status: 416, description: 'Invalid or unsatisfiable range' }),
    ApiResponse({ status: 400, description: 'Invalid request' }),
    ApiResponse({ status: 401, description: 'Authentication required' }),
    ApiResponse({ status: 403, description: 'Role denied or lesson locked' }),
    ApiResponse({
      status: 404,
      description: 'File unavailable or inaccessible',
    }),
  );
}
