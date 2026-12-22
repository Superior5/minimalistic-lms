# ADR-015: Frontend academic calendar scope and workspace capabilities

Status: Accepted

## Context

Backend Stage 2 provides global academic years and terms, while Stage 4 adds explicit term
closure and reopening with audit reasons, closed-term edit guards and blocking open
course offerings when a year or term is closed. The frontend roadmap places the academic
calendar in F5 before students, groups and memberships.

F5 serves two workspaces with the same section name. ADMIN manages the calendar in the
administration workspace; TEACHER reads it in the teaching workspace. A multi-role
account can enter both workspaces, and the backend still enforces ADMIN access on write
operations.

## Decision

F5 implements the academic calendar as a master-detail screen at
`/space/admin/academic` and `/space/teacher/academic`. Selection, status filter and
pagination stay in the route query (`year`, `status`, `page`).

The Stage 4 calendar lifecycle is part of F5: ADMIN can create and edit years, activate
and close years, create and edit terms, close terms with an optional reason and reopen
terms with a mandatory reason. Closing a year or term surfaces the returned
`blockingOfferings` list using the documented stable error codes. Year closure keeps the
existing calendar read-only without mutating group or membership history. Term status
history events are not displayed because no read endpoint is provided; the UI shows only
the current closure state and timestamp.

Management controls are available only in the administration workspace for an account
whose current server identity includes `ADMIN`. The teaching workspace is read-only even
for a multi-role ADMIN+TEACHER account. The backend remains the authority for every
mutation; hiding controls is a presentation decision, not a substitute for authorization.

## Consequences

F5 covers the full calendar contract without new backend endpoints. The decision fixes
the workspace capability rule for later shared sections: the active workspace selects
the interface mode, while backend roles still enforce access. If audit history or actor
names are required, a separate backend read contract must be added first.
