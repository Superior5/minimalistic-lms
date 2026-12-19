# ADR-009: Frontend session ownership and API integration

Status: Accepted

## Context

The browser client needs to consume the backend-owned OpenAPI contract, keep a
bearer-token session across reloads and tabs, and enforce the temporary-password
restriction without approving server rules on the client. The backend has no refresh
or server logout endpoint and can return an ambiguous 401 during password change.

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

Handle 401 on password change by probing GET /auth/me with the same token: 200 means
the current password was wrong and keeps the session; 401 clears it. Request a
stable backend error code to replace this fallback. Use one error policy: 403 with
PASSWORD_CHANGE_REQUIRED enters the restricted state, other 403 responses keep the
session, validation responses surface message text, network failures preserve the
session, and unknown codes fall back by status.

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
restarts in localStorage. Every focus return may produce one /auth/me request. The
temporary /auth/me probe and the backend error-code request are explicit contract
follow-ups. New modules must reuse the shared API client and session error policy
instead of inventing authentication or endpoints.
