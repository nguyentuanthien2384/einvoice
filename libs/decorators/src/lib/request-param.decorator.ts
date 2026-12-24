import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export const RequestParams = createParamDecorator((param: string, ctx: ExecutionContext) => {
  const request = ctx.switchToRpc().getData();

  if (!request) {
    return undefined;
  }

  const payload = typeof request === 'object' && 'data' in request ? request.data : request;

  if (!param) {
    return payload;
  }

  return payload?.[param];
});
