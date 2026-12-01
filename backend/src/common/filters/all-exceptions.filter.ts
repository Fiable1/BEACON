import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

interface PrismaLikeError {
  name?: string;
  code?: string;
  meta?: { target?: string[] | string };
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request & { requestId?: string }>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'An unexpected error occurred.';
    let error = 'Internal Server Error';
    let details: unknown;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') {
        message = body;
      } else if (body && typeof body === 'object') {
        const record = body as Record<string, unknown>;
        if (Array.isArray(record.message)) {
          message = 'Please correct the highlighted fields.';
          details = record.message;
        } else if (typeof record.message === 'string') {
          message = record.message;
        }
        if (typeof record.error === 'string') error = record.error;
      }
    } else {
      const prismaError = exception as PrismaLikeError;
      if (prismaError?.name === 'PrismaClientKnownRequestError') {
        if (prismaError.code === 'P2002') {
          status = HttpStatus.CONFLICT;
          error = 'Conflict';
          const target = Array.isArray(prismaError.meta?.target)
            ? prismaError.meta?.target.join(', ')
            : prismaError.meta?.target;
          message = target
            ? `A record with this ${target} already exists.`
            : 'A record with these details already exists.';
        } else if (prismaError.code === 'P2025') {
          status = HttpStatus.NOT_FOUND;
          error = 'Not Found';
          message = 'The requested record could not be found.';
        } else if (prismaError.code === 'P2003') {
          status = HttpStatus.BAD_REQUEST;
          error = 'Bad Request';
          message = 'The request refers to a record that does not exist or cannot be changed.';
        }
      }
    }

    if (status >= 500) {
      this.logger.error(
        `${request.method} ${request.originalUrl} — ${(exception as Error)?.message ?? 'unknown error'}`,
        (exception as Error)?.stack,
      );
    }

    response.status(status).json({
      success: false,
      statusCode: status,
      error,
      message,
      ...(details ? { details } : {}),
      path: request.originalUrl.split('?')[0],
      requestId: request.requestId,
      timestamp: new Date().toISOString(),
    });
  }
}
