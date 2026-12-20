# Auth module

AuthModule centralizes password handling, bearer JWT authentication, and role authorization. Passwords are hashed and verified with Argon2id through one PasswordService.

Login normalizes the email, selects the otherwise-hidden password hash, rejects deleted or inactive users, verifies the password, updates `last_login_at`, and signs a token. Wrong email and wrong password produce the same `Invalid email or password` response. The JWT contains `{ sub: user.id, version: user.tokenVersion }` and standard issue and expiry times. Names, roles and credentials stay outside the token.

For every protected request, JwtStrategy verifies the signature/expiry and requires a UUID in `sub` before any lookup and loads the non-deleted active user with current roles from PostgreSQL. This makes blocking and role changes effective without waiting for token expiry. `JwtAuthGuard` applies authentication, `RolesGuard` evaluates typed `@Roles(...)` metadata, and `@CurrentUser()` exposes the validated request identity.

`GET /auth/me` returns the current safe identity. `POST /auth/change-password` verifies the current password, enforces a minimum eight-character new password, writes only its hash, and clears `mustChangePassword`. A wrong current password returns 401 with the stable `CURRENT_PASSWORD_INCORRECT` code and leaves the session valid, so clients can show a field error instead of logging out. All other 401 responses on this route—missing, expired, malformed or revoked JWTs, a missing authenticated user, and a concurrent password-version conflict—remain generic `Unauthorized` errors without that code.

After signature and expiry verification, a missing or mismatched integer version returns 401. All pre-upgrade tokens require a fresh login. Password changes condition the update on the authenticated version, active flag and absence of soft deletion. The hash, forced-change flag and incremented version are written together. Concurrent changes with one version cannot both succeed. Reset and blocking also increment the counter. Reactivation never rewinds it.

While `mustChangePassword` is set, public login, authenticated `GET /auth/me` and `POST /auth/change-password` remain available. JwtAuthGuard denies business routes with 403 `PASSWORD_CHANGE_REQUIRED` before RBAC. Only the two authenticated exceptions use `@AllowTemporaryPassword()`. Public technical endpoints are unchanged. After a successful change discard the JWT and log in again. The response carries no replacement token.

Main files are `auth.service.ts`, `auth.controller.ts`, `password.service.ts`, `strategies/jwt.strategy.ts`, and the guard/decorator folders. Current limitations are access-token-only authentication, no refresh rotation, no email recovery, no OAuth, and no 2FA.

Student registration and reset use the same Argon2id and forced-change flow as teachers. Only the creation or reset response contains the generated password. Responses use Cache-Control no-store. Never persist or log that value on clients. An existing student enrollment issues no credential. An email change revokes all current sessions across roles. Explicit STUDENT assignment preserves sessions and JWT validation reads the new role on subsequent requests. See [multi-role protections](users.md).

The [browser integration](../API.md#browser-integration-and-contract-ownership) uses Authorization with a Bearer token. CORS allows the approved web client to read authentication and validation errors. It adds no session mechanism. The Chromium test in backend/test/cors.browser.ts verifies restricted access, password change, rejection of the old JWT and successful login with the new password.
