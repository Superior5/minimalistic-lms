# ADR-012: Authenticated API client for domain modules

Status: Accepted

## Context

F2 placed the typed HTTP client and session ownership inside `modules/auth`. Layer rules
forbid a domain module such as `modules/teachers` from importing a sibling module, while
F4 needs Bearer-authenticated calls, logout cancellation, 401 session expiry and
`403 PASSWORD_CHANGE_REQUIRED` handling. Duplicating the client or token handling in
each module would create inconsistent session behavior.

## Decision

Keep `modules/auth` as the owner of token, epoch, abort controller and session state,
and add safe coordinator methods to expose a request context and handle 401 or
`PASSWORD_CHANGE_REQUIRED` events. The application factory creates one
`AuthenticatedApi` from `shared/api/authenticated.ts`, binds it to the coordinator and
provides it through the shared `apiKey` injection token.

`AuthenticatedApi.request` captures the current token/epoch/AbortSignal snapshot,
passes Bearer headers and signal to a typed `openapi-fetch` callback, normalizes
transport/HTTP failures through `unwrap`, and invokes the coordinator on 401 or
`403 PASSWORD_CHANGE_REQUIRED`. Auth endpoints continue to use their dedicated auth API
wrapper. Domain modules expose typed API wrappers that take the injected client; for
example `modules/teachers/api/teachersApi.ts` wraps the `/admin/teachers` operations.

## Consequences

F4 and later modules can request typed backend data without importing a sibling module.
Concurrent or stale 401 responses are ignored by the coordinator, logout aborts active
requests and clears Vue Query, and temporary-password restrictions remain centralized.
Module tests use MSW; no tokens or temporary passwords are logged or persisted.
