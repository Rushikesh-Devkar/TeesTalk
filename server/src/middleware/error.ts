import { ZodError } from 'zod';
import type { ErrorRequestHandler, RequestHandler } from 'express';

export class AppError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export const notFound: RequestHandler = (_req, _res, next) => next(new AppError(404, 'Route not found'));

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) return void res.status(400).json({ message: err.issues[0].message, field: err.issues[0].path.join('.') });
  if (err.code === 11000) return void res.status(409).json({ message: 'This already exists' });
  const status: number = err.status ?? 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ message: status >= 500 ? 'Something went wrong' : err.message });
};
