import { applyDecorators, Type } from '@nestjs/common';
import {
  ApiBody,
  getSchemaPath,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiProperty,
  ApiPropertyOptional,
} from '@nestjs/swagger';
// The global whitelist rejects fields even for actions that accept no input.
export class EmptyActionDto {}
export const EmptyAction = () =>
  ApiBody({
    required: false,
    schema: { type: 'object', additionalProperties: false },
  });

class ApiError {
  @ApiProperty({ type: 'integer' }) statusCode: number;
  @ApiPropertyOptional() code?: string;
  @ApiProperty({
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
  })
  message: string | string[];
  @ApiPropertyOptional() error?: string;
}
export const RegistrationLimit = () =>
  ApiResponse({
    status: 429,
    description: 'Registration limit exceeded',
    type: ApiError,
    example: {
      statusCode: 429,
      code: 'REGISTRATION_RATE_LIMIT',
      message: 'registration rate limit',
    },
  });

export class RecordView {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt: Date;
  @ApiProperty({ type: String, format: 'date-time' }) updatedAt: Date;
}
export class PageView {
  @ApiProperty({ type: 'integer' }) page: number;
  @ApiProperty({ type: 'integer' }) limit: number;
  @ApiProperty({ type: 'integer' }) total: number;
  @ApiProperty({ type: 'integer' }) totalPages: number;
}
export function ApiRoute(
  summary: string,
  type: Type | [Type],
  options: {
    created?: boolean;
    alternatives?: Type[];
    conflictType?: Type;
    ids?: string[];
    conflict?: string;
    notFound?: boolean;
    authOnly?: boolean;
    login?: boolean;
    currentPasswordError?: boolean;
  } = {},
) {
  const { created, ids = [], conflict, notFound, authOnly } = options;
  const error = (status: number, description: string) =>
    ApiResponse({ status, description, type: ApiError });
  return applyDecorators(
    ApiOperation({ summary }),
    ...ids.map((name) => ApiParam({ name, type: String, format: 'uuid' })),
    options.alternatives
      ? ApiResponse({
          status: 201,
          description: 'Created membership',
          schema: {
            oneOf: options.alternatives.map((t) => ({
              $ref: getSchemaPath(t),
            })),
          },
        })
      : ApiResponse({
          status: created ? 201 : 200,
          type,
          description: 'Success',
        }),
    error(400, 'Invalid fields, parameters or calendar bounds'),
    ApiResponse({
      status: 401,
      description: options.currentPasswordError
        ? 'Missing, expired or revoked JWT, or incorrect current password'
        : 'Missing, expired or revoked JWT, or invalid credentials',
      type: ApiError,
      ...(options.currentPasswordError
        ? {
            examples: {
              unauthorized: {
                summary: 'Missing, expired or revoked JWT',
                value: { statusCode: 401, message: 'Unauthorized' },
              },
              currentPassword: {
                summary: 'Current password is incorrect',
                value: {
                  statusCode: 401,
                  code: 'CURRENT_PASSWORD_INCORRECT',
                  message: 'Current password is incorrect',
                },
              },
            },
          }
        : {
            example: options.login
              ? {
                  statusCode: 401,
                  message: 'Invalid email or password',
                  error: 'Unauthorized',
                }
              : { statusCode: 401, message: 'Unauthorized' },
          }),
    }),
    ...(!authOnly
      ? [
          ApiResponse({
            status: 403,
            description:
              'Insufficient role, missing teacher profile or PASSWORD_CHANGE_REQUIRED',
            type: ApiError,
            examples: {
              role: {
                summary: 'Insufficient role',
                value: {
                  statusCode: 403,
                  message: 'Forbidden resource',
                  error: 'Forbidden',
                },
              },
              passwordChange: {
                summary: 'Temporary password',
                value: {
                  statusCode: 403,
                  code: 'PASSWORD_CHANGE_REQUIRED',
                  message: 'Password change is required',
                },
              },
            },
          }),
        ]
      : []),
    ...(ids.length || notFound
      ? [error(404, 'Not found or outside the caller’s groups')]
      : []),
    ...(conflict
      ? [
          ApiResponse({
            status: 409,
            description: conflict,
            type: options.conflictType ?? ApiError,
          }),
        ]
      : []),
  );
}
