# ADR-003: Personal groups and shared student accounts

Status: Accepted

## Context

Teachers maintain their own lists and may use identical labels for different cohorts.

## Decision

Each group has one teacher owner. The normalized code is unique per owner. Student accounts remain global.

## Reasons

Independent rosters avoid accidental sharing while one login can serve several teachers.

## Consequences

RBAC must be followed by ownership and parent checks. Roster access confers no control over a student account or another teacher’s records.

## Rejected alternatives

A university-wide catalog would require central reconciliation. Joint group administration and per-teacher accounts introduce unsupported permissions or split identity.
