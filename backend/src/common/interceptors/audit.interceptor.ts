import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { AuditLogsService } from '../../audit-logs/audit-logs.service';
import { redactSensitive } from '../utils';
import { RequestWithUser } from '../types';

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly auditLogs: AuditLogsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<RequestWithUser & { query?: Record<string, unknown> }>();
    const response = context.switchToHttp().getResponse<{ statusCode?: number }>();
    const path = request.originalUrl.split('?')[0];

    if (!request.user || !MUTATING.has(request.method) || path.includes('/auth/') || path.includes('/health')) {
      return next.handle();
    }

    return next.handle().pipe(
      tap(() => {
        const segments = path.split('/').filter(Boolean);
        const entityType = segments[2] ?? 'system';
        const entityId = request.params?.id ?? (request.body?.id as string | undefined);

        void this.auditLogs.record({
          actorId: request.user?.id,
          actorEmail: request.user?.email,
          action: `${request.method} ${entityType}${entityId ? `:${entityId}` : ''}`,
          entityType,
          entityId,
          method: request.method,
          path,
          ip: request.ip,
          userAgent: Array.isArray(request.headers['user-agent'])
            ? request.headers['user-agent'][0]
            : request.headers['user-agent'],
          metadata: {
            body: redactSensitive(request.body),
            params: request.params,
            query: request.query,
            statusCode: response.statusCode,
          },
        });
      }),
    );
  }
}
