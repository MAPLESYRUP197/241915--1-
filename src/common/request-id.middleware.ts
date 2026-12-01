import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { trace } from './trace';

// Runs first for every request, even ones that are later rejected.
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  private logger = new Logger('HTTP');

  use(req: Request & { requestId?: string }, res: Response, next: NextFunction) {
    const start = Date.now();
    const id = randomUUID();
    req.requestId = id;
    res.setHeader('X-Request-Id', id);
    trace('Middleware: request id created');

    // "finish" fires for every response, including 400/401/403/404/409.
    // Only method, path, status and time are logged (no body, no headers).
    res.on('finish', () => {
      const path = req.originalUrl.split('?')[0];
      this.logger.log(`${id} ${req.method} ${path} ${res.statusCode} ${Date.now() - start}ms`);
    });
    next();
  }
}
