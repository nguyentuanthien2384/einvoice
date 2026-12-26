import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ClientGrpc } from '@nestjs/microservices';
import { Cache } from 'cache-manager';
import { of } from 'rxjs';
import { UserGuard } from './user.guard';

describe('UserGuard cache lifetime', () => {
  const cache = { get: jest.fn(), set: jest.fn() };
  const verifyUserToken = jest.fn();
  const guard = new UserGuard(
    { get: () => ({ secured: true }) } as unknown as Reflector,
    cache as unknown as Cache,
    { getService: () => ({ verifyUserToken }) } as unknown as ClientGrpc,
  );
  const context = {
    getHandler: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ headers: { authorization: 'Bearer sample' } }) }),
  } as unknown as ExecutionContext;

  beforeEach(() => {
    jest.resetAllMocks();
    guard.onModuleInit();
    jest.spyOn(Date, 'now').mockReturnValue(100000);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('expires the cached profile with the access token', async () => {
    const profile = { valid: true, metadata: { jwt: { exp: 115 } } };
    verifyUserToken.mockReturnValue(of({ data: profile }));
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(cache.set).toHaveBeenCalledWith(expect.any(String), profile, 15000);
  });

  it('rechecks stale cache entries instead of authorizing an expired token', async () => {
    cache.get.mockResolvedValue({ valid: true, metadata: { jwt: { exp: 99 } } });
    verifyUserToken.mockReturnValue(of({ data: { valid: false } }));
    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
    expect(verifyUserToken).toHaveBeenCalledWith({ token: 'sample' });
    expect(cache.set).not.toHaveBeenCalled();
  });
});
