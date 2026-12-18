import { ArgumentsHost, Catch, HttpException, HttpStatus } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { captureServerError } from './sentry';

/**
 * Reports unexpected failures to Sentry, then answers exactly as Nest's
 * default filter would — same status, same `{ statusCode, message, error }`
 * envelope. Expected client errors (4xx: validation, auth, not-found) are
 * part of normal use and are not reported; only 5xx and non-HTTP throwables
 * mean something actually broke.
 */
@Catch()
export class SentryExceptionFilter extends BaseExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      captureServerError(exception);
    }

    super.catch(exception, host);
  }
}
