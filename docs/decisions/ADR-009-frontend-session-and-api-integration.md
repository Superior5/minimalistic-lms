# ADR-009: Frontend session ownership and API integration

Status: Accepted

## Context

The browser client needs to consume the backend-owned OpenAPI contract, keep a
bearer-token session across reloads and tabs, and enforce the temporary-password
restriction without approving server rules on the client. The backend has no refresh
or server logout endpoint and must distinguish a wrong current password from an
invalid session during password change.

## Decision

Store only the access token in localStorage. Keep identity, roles and the temporary
password flag in Pinia and validate them with GET /auth/me at startup and on window
focus or visibility return. Share one in-flight request per token and clear stale
responses after a token or epoch change. React to other tabs through the storage
event.

A Pinia auth store and one coordinator owned by the application factory manage the
anonymous, authenticated and password-change-required states. Protected routes wait
for initialization and redirect restricted sessions to the change-password screen.
Local logout, cancellation and session expiry abort active requests and clear Vue
Query. Cancelling a forced change is a local logout. A successful change discards the
revoked token, clears the session and requires a fresh login.

Handle 401 on password change by its stable `CURRENT_PASSWORD_INCORRECT` code: keep
the session and show a current-password field error for that code; any other 401
clears the session and requires a fresh login. Never match response prose. Use one
error policy: 403 with PASSWORD_CHANGE_REQUIRED enters the restricted state, other
403 responses keep the session, validation responses surface message text, network
failures preserve the session, and unknown codes fall back by status.

When VITE_API_BASE_URL is absent, expose an explicit unconfigured state instead of
guessing a localhost URL. Generate tracked TypeScript definitions into
frontend/src/shared/api/openapi.d.ts with pinned openapi-typescript and openapi-fetch;
api:check verifies freshness without overwriting the tracked file. Cover coordinator
behaviour with MSW in Vitest and browser auth flows with Playwright route mocks.
openapi-typescript currently declares a TypeScript 5 peer range while this project
uses TypeScript 6; frontend/.npmrc enables legacy peer resolution for reproducible
npm ci installs.

## Consequences

The token is still exposed to same-origin script execution and survives browser
restarts in localStorage. Every focus return may produce one /auth/me request.
Password-change failures rely on the stable backend error code and need no extra
session probe. New modules must reuse the shared API client and session error policy
instead of inventing authentication or endpoints.
