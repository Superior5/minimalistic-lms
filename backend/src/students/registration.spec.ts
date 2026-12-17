import {
  BadRequestException,
  ExecutionContext,
  HttpException,
} from '@nestjs/common';
import { RegistrationGuard } from './registration.guard';
import { EnrollmentPipe } from './membership.dto';

describe('Enrollment contract', () => {
  const pipe = new EnrollmentPipe();
  const email = 'Student@Example.test';
  it('normalizes the lookup identity', async () => {
    expect(
      await pipe.transform({ mode: 'EXISTING', email: ' ' + email + ' ' }),
    ).toEqual({ mode: 'EXISTING', email: email.toLowerCase() });
  });
  it.each([
    { email },
    { mode: 'AUTO', email },
    { mode: 'EXISTING', email, studentNumber: null },
    { mode: 'CREATE_NEW', email },
    {
      mode: 'CREATE_NEW',
      email,
      firstName: 'A',
      lastName: 'B',
      password: 'invalid',
    },
  ])('rejects invalid mode-specific input %#', async (data) => {
    await expect(
      Promise.resolve().then(() => pipe.transform(data)),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
  it('separates actors and expires the quota after one minute', () => {
    const guard = new RegistrationGuard();
    const context = (id: string) =>
      ({
        switchToHttp: () => ({ getRequest: () => ({ user: { id } }) }),
      }) as unknown as ExecutionContext;
    const time = jest.spyOn(Date, 'now').mockReturnValue(1000);
    try {
      for (let i = 0; i < 60; i++)
        expect(guard.canActivate(context('a'))).toBe(true);
      expect(() => guard.canActivate(context('a'))).toThrow(
        new HttpException('registration rate limit', 429),
      );
      expect(guard.canActivate(context('b'))).toBe(true);
      time.mockReturnValue(61000);
      expect(guard.canActivate(context('a'))).toBe(true);
    } finally {
      time.mockRestore();
    }
  });
});
