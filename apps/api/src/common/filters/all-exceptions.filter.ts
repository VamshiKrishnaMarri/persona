import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import { DomainError } from '@persona/shared';
import type { Request, Response } from 'express';

/** Stable domain code → HTTP status (docs/0009-api.md, docs/0017-error-handling.md). */
const CODE_TO_STATUS: Readonly<Record<string, number>> = {
  VALIDATION_FAILED: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INTERNAL: 500,
};

/** HTTP status → domain code, for framework (HttpException) errors. */
const STATUS_TO_CODE: Readonly<Record<number, string>> = {
  400: 'VALIDATION_FAILED',
  401: 'UNAUTHENTICATED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  429: 'RATE_LIMITED',
};

/** The single API error envelope every non-2xx response uses (docs/0017 §3). */
interface ErrorEnvelope {
  readonly error: {
    readonly code: string;
    readonly message: string;
    readonly details?: unknown;
    readonly requestId: string;
  };
}

/**
 * The one place errors become HTTP responses. Domain errors map to their code's
 * status and are not reported as server faults; framework `HttpException`s are
 * normalised; anything else is a logged, opaque 500. Every response carries the
 * `requestId` so it maps back to logs (docs/0015-observability.md).
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request & { id?: string }>();
    const response = ctx.getResponse<Response>();
    const requestId = this.requestId(request);

    const { status, body } = this.resolve(exception, requestId);

    if (status >= 500) {
      const err = exception instanceof Error ? exception : undefined;
      this.logger.error(
        `[${requestId}] ${body.error.code}: ${err?.message ?? String(exception)}`,
        err?.stack,
      );
    }

    response.status(status).json(body);
  }

  private resolve(exception: unknown, requestId: string): { status: number; body: ErrorEnvelope } {
    if (exception instanceof DomainError) {
      const status = CODE_TO_STATUS[exception.code] ?? 500;
      return {
        status,
        body: {
          error: {
            code: exception.code,
            message: exception.message,
            details: exception.details,
            requestId,
          },
        },
      };
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const { code, message, details } = this.fromHttpException(status, exception.getResponse());
      return { status, body: { error: { code, message, details, requestId } } };
    }

    return {
      status: 500,
      body: { error: { code: 'INTERNAL', message: 'Internal server error', requestId } },
    };
  }

  private fromHttpException(
    status: number,
    payload: string | object,
  ): { code: string; message: string; details?: unknown } {
    const fallbackCode = STATUS_TO_CODE[status] ?? (status >= 500 ? 'INTERNAL' : 'ERROR');

    if (typeof payload === 'string') {
      return { code: fallbackCode, message: payload };
    }

    const body = payload as { message?: string | string[]; error?: string };

    // Nest's ValidationPipe reports an array of field messages → VALIDATION_FAILED.
    if (Array.isArray(body.message)) {
      return {
        code: 'VALIDATION_FAILED',
        message: 'Request validation failed',
        details: body.message,
      };
    }

    return { code: fallbackCode, message: body.message ?? body.error ?? 'Error' };
  }

  private requestId(request: Request & { id?: string }): string {
    if (typeof request.id === 'string') return request.id;
    const header = request.headers['x-request-id'];
    if (typeof header === 'string') return header;
    if (Array.isArray(header)) {
      const first = header[0];
      if (first !== undefined) return first;
    }
    return 'unknown';
  }
}
