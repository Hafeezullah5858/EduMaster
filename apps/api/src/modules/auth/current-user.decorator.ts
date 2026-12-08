import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AuthRequest } from './jwt-auth.guard';
export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext) =>
 (ctx.switchToHttp().getRequest<AuthRequest>()).user);
