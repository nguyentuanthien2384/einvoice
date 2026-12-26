import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { MetadataKeys } from '@common/constants/common.constant';

@Injectable()
export class LoggerMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();
    const { method } = req;
    const path = req.originalUrl.split('?')[0].replace(/(\/public\/invoice\/)[^/]+/, '$1:lookupToken');

    (req as any)[MetadataKeys.START_TIME] = startTime;

    Logger.log(`HTTP ${method} ${path} started`);
    res.once('finish', () => {
      const durationMs = Date.now() - startTime;
      Logger.log(`HTTP ${method} ${path} returned ${res.statusCode} in ${durationMs} ms`);
    });
    next();
  }
}
