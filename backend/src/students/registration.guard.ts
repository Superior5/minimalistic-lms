import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { fail } from '../common/domain';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';

// Per authenticated actor, shared by registration and both enrollment modes.
@Injectable()
export class RegistrationGuard implements CanActivate {
  private readonly windows = new Map<
    string,
    { until: number; count: number }
  >();
  private sweepAt = 0;
  canActivate(context: ExecutionContext) {
    const { user } = context
      .switchToHttp()
      .getRequest<{ user: AuthenticatedUser }>();
    const now = Date.now();
    if (now >= this.sweepAt) {
      for (const [key, entry] of this.windows)
        if (entry.until <= now) this.windows.delete(key);
      this.sweepAt = now + 60000;
    }
    let entry = this.windows.get(user.id);
    if (!entry || entry.until <= now) {
      entry = { until: now + 60000, count: 0 };
      this.windows.set(user.id, entry);
    }
    if (++entry.count > 60) fail(429, 'REGISTRATION_RATE_LIMIT');
    return true;
  }
}
