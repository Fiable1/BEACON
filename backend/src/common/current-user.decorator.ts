import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AuthUser } from './types';

export const CurrentUser = createParamDecorator((data: keyof AuthUser | undefined, context: ExecutionContext) => {
  const request = context.switchToHttp().getRequest<{ user?: AuthUser }>();
  const user = request.user;
  if (!user) return undefined;
  return data ? user[data] : user;
});
