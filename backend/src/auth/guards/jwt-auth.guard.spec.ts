import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtAuthGuard } from './jwt-auth.guard';

describe('JwtAuthGuard', () => {
  const guard = new JwtAuthGuard(new Reflector());
  const context = {} as ExecutionContext;

  it('rejects a protected request without an authenticated token user', () => {
    expect(() =>
      guard.handleRequest<unknown>(null, null, null, context),
    ).toThrow(UnauthorizedException);
  });

  it('passes through the user produced by a valid JWT strategy', () => {
    const user = { id: '069e356a-cc7e-44b6-9ff0-f532f9776915' };
    expect(guard.handleRequest(null, user, null, context)).toBe(user);
  });
});
