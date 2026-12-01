import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map, tap } from 'rxjs/operators';
import { trace } from './trace';

// Wraps every successful result as { success: true, data, requestId }.
// Errors are not touched: they pass through as normal Nest exceptions.
@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    trace('Interceptor: entry');
    const requestId = context.switchToHttp().getRequest().requestId;

    return next.handle().pipe(
      map((data) => {
        const alreadyWrapped = data && data.success === true && data.requestId;
        return alreadyWrapped ? data : { success: true, data, requestId };
      }),
      tap({
        next: () => trace('Interceptor: return (response wrapped)'),
        error: () => trace('Interceptor: error passes through'),
      }),
    );
  }
}
