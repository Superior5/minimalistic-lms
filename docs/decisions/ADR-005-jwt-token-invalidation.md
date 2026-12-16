# ADR-005: Account-wide access token invalidation

Status: Accepted

## Context

An unexpired signed token could remain usable after password reset or reactivation. Temporary credentials previously allowed business access.

## Decision

Compare the signed version against User.tokenVersion on every authenticated request. Increment it atomically on password change, reset or blocking. Enforce the temporary password restriction inside JwtAuthGuard.

## Reasons

The existing active-user lookup can enforce revocation without another per-token store. A conditional password update prevents competing changes with one version.

## Consequences

Deployment invalidates all unversioned tokens. All devices must log in again after credential changes. Unblocking cannot restore previous tokens.

## Rejected alternatives

Waiting for expiry leaves a window of access. Per-token deny lists add storage and cleanup without a current need for device-specific revocation.
