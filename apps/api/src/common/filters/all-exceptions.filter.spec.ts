import { type ArgumentsHost, HttpException, Logger } from '@nestjs/common';
import { ConflictError, NotFoundError } from '@persona/shared';
import type { Response } from 'express';
import { AllExceptionsFilter } from './all-exceptions.filter';

interface Captured {
  status: number;
  body: { error: { code: string; message: string; details?: unknown; requestId: string } };
}

function run(exception: unknown, requestId = 'req-1'): Captured {
  const captured = {} as Captured;
  const json = (body: Captured['body']): void => {
    captured.body = body;
  };
  const status = (code: number): { json: typeof json } => {
    captured.status = code;
    return { json };
  };
  const res = { status } as unknown as Response;
  const req = { id: requestId, headers: {} };
  const host = {
    switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }),
  } as unknown as ArgumentsHost;

  new AllExceptionsFilter().catch(exception, host);
  return captured;
}

describe('AllExceptionsFilter', () => {
  beforeAll(() => {
    // Silence the expected 5xx error log.
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  it('maps a domain error to its status + code and includes the requestId', () => {
    const { status, body } = run(new NotFoundError('User not found'));
    expect(status).toBe(404);
    expect(body.error).toMatchObject({
      code: 'NOT_FOUND',
      message: 'User not found',
      requestId: 'req-1',
    });
  });

  it('maps ConflictError to 409', () => {
    expect(run(new ConflictError()).status).toBe(409);
  });

  it('normalises a ValidationPipe error (message array) to VALIDATION_FAILED with details', () => {
    const exception = new HttpException(
      { statusCode: 400, message: ['email must be an email'], error: 'Bad Request' },
      400,
    );
    const { status, body } = run(exception);
    expect(status).toBe(400);
    expect(body.error.code).toBe('VALIDATION_FAILED');
    expect(body.error.details).toEqual(['email must be an email']);
  });

  it('maps a 429 to RATE_LIMITED', () => {
    expect(run(new HttpException('Too Many Requests', 429)).body.error.code).toBe('RATE_LIMITED');
  });

  it('maps an unknown error to an opaque 500 INTERNAL that still carries the requestId', () => {
    const { status, body } = run(new Error('boom'), 'req-9');
    expect(status).toBe(500);
    expect(body.error).toMatchObject({ code: 'INTERNAL', requestId: 'req-9' });
    expect(body.error.message).not.toContain('boom');
  });
});
