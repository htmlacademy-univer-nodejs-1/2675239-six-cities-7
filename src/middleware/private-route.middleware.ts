import type { RequestHandler } from 'express';
import { StatusCodes } from 'http-status-codes';
import { HttpError } from '../exception/http-error.js';
import { SessionService } from '../service/session.service.js';
import type { MiddlewareInterface } from '../types/middleware.interface.js';

export class PrivateRouteMiddleware implements MiddlewareInterface {
  public readonly execute: RequestHandler;

  constructor(sessionService: SessionService) {
    this.execute = (req, res, next) => {
      const userId = sessionService.getUserId(req);
      if (!userId) {
        next(new HttpError(StatusCodes.UNAUTHORIZED, 'Authentication required'));
        return;
      }

      res.locals.userId = userId;
      next();
    };
  }
}
