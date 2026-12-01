import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { RequestWithUser } from '../types';

@Injectable()
export class CacheControlInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const response = context.switchToHttp().getResponse<{ setHeader: (name: string, value: string) => void }>();
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const isPublicRead =
      request.method === 'GET' && request.originalUrl.split('?')[0].includes('/public/');

    if (isPublicRead) {
      response.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
      response.setHeader('Vary', 'Accept-Encoding');
    } else {
      response.setHeader('Cache-Control', 'no-store');
    }

    return next.handle().pipe(tap());
  }
}
