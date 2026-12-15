# Auth module

AuthModule centralizes password handling, bearer JWT authentication, and role authorization. Passwords are hashed and verified with Argon2id through one PasswordService.

Login normalizes the email, selects the otherwise-hidden password hash, rejects deleted or inactive users, verifies the password, updates `last_login_at`, and signs a token. Wrong email and wrong password produce the same `Invalid email or password` response. The JWT contains a minimal payload with user id: `{ sub: user.id }`; names, profiles, roles, and credentials are not embedded.

For every protected request, JwtStrategy verifies the signature/expiry and requires a UUID in `sub` before any lookup and loads the non-deleted active user with current roles from PostgreSQL. This makes blocking and role changes effective without waiting for token expiry. `JwtAuthGuard` applies authentication, `RolesGuard` evaluates typed `@Roles(...)` metadata, and `@CurrentUser()` exposes the validated request identity.

`GET /auth/me` returns the current safe identity. `POST /auth/change-password` verifies the current password, enforces a minimum eight-character new password, writes only its hash, and clears `mustChangePassword`.

Main files are `auth.service.ts`, `auth.controller.ts`, `password.service.ts`, `strategies/jwt.strategy.ts`, and the guard/decorator folders. Current limitations are access-token-only authentication, password changes and resets do not revoke issued tokens, no refresh rotation, no email recovery, no OAuth, and no 2FA.
