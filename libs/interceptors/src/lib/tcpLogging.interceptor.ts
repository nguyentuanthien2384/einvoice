import { CallHandler, ExecutionContext, HttpStatus, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { catchError, Observable, tap } from 'rxjs';
import { RpcException } from '@nestjs/microservices';
import { HTTP_MESSAGE } from '@common/constants/enum/http-message.enum';

@Injectable()
export class TcpLoggingInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler<any>): Observable<any> | Promise<Observable<any>> {
    const now = Date.now();
    const handler = context.getHandler();
    const handlerName = handler.name;

    Logger.log(`TCP >> Start process  >> method: '${handlerName}' at '${now}'`);

    return next.handle().pipe(
      tap(() => Logger.log(`TCP >> End process  >> method: '${handlerName}' after: '${Date.now() - now}ms'`)),
      catchError((error) => {
        const duration = Date.now() - now;
        Logger.error(`TCP ${handlerName} failed after ${duration}ms (${error.status || error.code || 500})`);

        throw new RpcException({
          code: error.status || error.code || error.error?.code || HttpStatus.INTERNAL_SERVER_ERROR,
          message: error?.response?.message || error?.message || HTTP_MESSAGE.INTERNAL_SERVER_ERROR,
        });
      }),
    );
  }
}
