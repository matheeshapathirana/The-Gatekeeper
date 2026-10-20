import type { ErrorRequestHandler, RequestHandler } from 'express';

// An error the API deliberately answers with: `{ error: { code, message, details? } }`.
export class AppError extends Error {
  status: number;
  code: string;
  details?: Record<string, unknown>;

  constructor(status: number, code: string, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    if (details) this.details = details;
  }
}

// body-parser (express.json) tags its errors with a `type`.
function bodyParserErrorType(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'type' in error && typeof error.type === 'string') {
    return error.type;
  }
  return undefined;
}

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'No such API route.' } });
};

// Must be mounted last. Anything that is not an AppError is a bug: log it, tell the client nothing.
export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof AppError) {
    res.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      },
    });
    return;
  }

  const bodyError = bodyParserErrorType(error);
  if (bodyError === 'entity.parse.failed') {
    res.status(400).json({ error: { code: 'VALIDATION', message: 'The request body is not valid JSON.' } });
    return;
  }
  if (bodyError === 'entity.too.large') {
    res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'The request body is too large.' } });
    return;
  }

  console.error(error);
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong on our side.' } });
};
