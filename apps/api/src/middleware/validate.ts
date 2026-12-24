import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny } from 'zod';
import { Errors } from '../utils/errors.js';

function stripDollarKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stripDollarKeys);
  }
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k.startsWith('$') || k === '__proto__' || k === 'constructor' || k === 'prototype') {
        continue;
      }
      clean[k] = stripDollarKeys(v);
    }
    return clean;
  }
  return value;
}

export function sanitizeRequest(_req: Request, _res: Response, next: NextFunction): void {
  if (_req.body && typeof _req.body === 'object') {
    _req.body = stripDollarKeys(_req.body);
  }
  if (_req.query && typeof _req.query === 'object') {
    _req.query = stripDollarKeys(_req.query) as Request['query'];
  }
  next();
}

export function validate(schema: {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      if (schema.body) {
        req.body = schema.body.parse(req.body);
      }
      if (schema.query) {
        req.query = schema.query.parse(req.query);
      }
      if (schema.params) {
        req.params = schema.params.parse(req.params);
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function validateObjectId(paramName = 'id') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const raw = req.params[paramName];
    const val = Array.isArray(raw) ? raw[0] : raw;
    if (!val || !/^[a-f\d]{24}$/i.test(val)) {
      return next(Errors.badRequest(`Invalid ${paramName} identifier format`));
    }
    next();
  };
}
