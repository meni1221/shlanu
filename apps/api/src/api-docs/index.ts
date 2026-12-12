import { Type, applyDecorators } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiCookieAuth,
  ApiOkResponse,
  ApiQuery,
  ApiResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import { StatusCodes } from 'http-status-codes';
import { ErrorResponseDto, SuccessResponseDto } from './schemas';

/**
 * The two query parameters every paginated list takes. Declared once so the
 * documented numbers cannot drift away from `PageQueryDto`.
 */
export const ApiPagination = () =>
  applyDecorators(
    ApiQuery({
      name: 'limit',
      required: false,
      type: Number,
      description: 'Records to return (1–100, default 50).',
    }),
    ApiQuery({
      name: 'offset',
      required: false,
      type: Number,
      description: 'Records to skip (default 0).',
    })
  );

/**
 * The session cookie is the only credential this API accepts, and every
 * protected controller answers 401 when it is missing. Documenting that once
 * per controller documents it once per route, without repeating a paragraph.
 */
export const ApiSessionAuth = () =>
  applyDecorators(
    ApiCookieAuth('session'),
    ApiResponse({
      status: StatusCodes.UNAUTHORIZED,
      description: 'The `session` cookie is missing, or its session has expired.',
    })
  );

/**
 * A row that does not exist in the caller's family. Another family's id looks
 * exactly the same from the outside, which is the point: the API never says
 * whether a record exists somewhere else.
 */
export const ApiNotFound = (what: string) =>
  ApiResponse({
    status: StatusCodes.NOT_FOUND,
    description: `No ${what} with that id in the caller's family.`,
  });

/**
 * The failures every route can produce because of the global middleware, not
 * because of its own logic: a rejected body, a CSRF origin mismatch and the
 * rate limiter. Applied per controller, next to the route-specific errors.
 */
export const ApiStandardErrors = () =>
  applyDecorators(
    ApiResponse({
      status: StatusCodes.BAD_REQUEST,
      description: 'The request body failed validation.',
      type: ErrorResponseDto,
    }),
    ApiResponse({
      status: StatusCodes.FORBIDDEN,
      description: '`Origin`/`Referer` did not match the configured frontend (CSRF).',
      type: ErrorResponseDto,
    }),
    ApiResponse({
      status: StatusCodes.TOO_MANY_REQUESTS,
      description: 'Too many requests in the current window.',
      type: ErrorResponseDto,
    }),
    ApiResponse({
      status: StatusCodes.INTERNAL_SERVER_ERROR,
      description: 'Unexpected server error. The `X-Request-Id` header identifies it in the logs.',
      type: ErrorResponseDto,
    })
  );

/**
 * A single resource, wrapped in the `{ data }` envelope every read uses.
 *
 * Routes return `{ data: ... }` rather than a bare document so a response can
 * grow a sibling field (a summary, a cursor) without breaking callers.
 */
export const ApiData = <T>(type: Type<T>, description = 'The requested record.') =>
  ApiOkResponse({
    description,
    schema: {
      type: 'object',
      required: ['data'],
      properties: { data: { $ref: getSchemaPath(type) } },
    },
  });

/** A paginated list: `{ data, hasMore }`. */
export const ApiList = <T>(type: Type<T>, description = 'One page of records.') =>
  ApiOkResponse({
    description,
    schema: {
      type: 'object',
      required: ['data', 'hasMore'],
      properties: {
        data: { type: 'array', items: { $ref: getSchemaPath(type) } },
        hasMore: { type: 'boolean', example: false },
      },
    },
  });

/** A list that is returned whole, without pagination. */
export const ApiRawList = <T>(type: Type<T>, description = 'The full list.') =>
  ApiOkResponse({
    description,
    schema: {
      type: 'object',
      required: ['data'],
      properties: {
        data: { type: 'array', items: { $ref: getSchemaPath(type) } },
      },
    },
  });

/** `201 Created` for a resource that was just written. */
export const ApiCreatedData = <T>(type: Type<T>, description = 'The new record.') =>
  ApiCreatedResponse({
    description,
    schema: {
      type: 'object',
      required: ['data'],
      properties: { data: { $ref: getSchemaPath(type) } },
    },
  });

/** A response that is the resource itself, with no `data` envelope. */
export const ApiPlain = <T>(type: Type<T>, description = 'The response body.') =>
  ApiOkResponse({ description, type });

/** `{ success: true }` — the answer every delete and bulk action gives. */
export const ApiSuccess = (description = 'The change was applied.') =>
  ApiOkResponse({ description, type: SuccessResponseDto });

export * from './schemas';
