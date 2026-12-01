import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, map } from 'rxjs';
import { RAW_RESPONSE_KEY } from '../decorators';
import { RequestWithUser } from '../types';

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, unknown> {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler<T>): Observable<unknown> {
    const raw = this.reflector.getAllAndOverride<boolean>(RAW_RESPONSE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (raw) return next.handle();

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    return next.handle().pipe(
      map((payload) => {
        const base = { success: true as const, requestId: request.requestId };
        if (payload && typeof payload === 'object' && 'data' in payload && 'meta' in payload) {
          const result = payload as unknown as { data: unknown; meta: unknown };
          return { ...base, data: result.data, meta: result.meta };
        }
        return { ...base, data: payload ?? null };
      }),
    );
  }
}
