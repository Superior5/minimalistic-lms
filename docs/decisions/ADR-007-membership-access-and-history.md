# ADR-007: Membership access and history

Status: Accepted

## Context

Students can study in multiple groups simultaneously. Historical rosters must remain available after transfers and interruptions.

## Decision

Scope teacher access by membership in an owned annual group state. Allow concurrent memberships across states. Preserve completed intervals. A transfer closes one period and creates another atomically at the same boundary. Restoration appends a new period.

## Reasons

Historical relationships justify limited reads without exposing another teacher's groups. Half-open intervals support adjacent periods and prevent ambiguous overlaps within a state.

## Consequences

Use a correlated existence query for directory filters. Blocking preserves history. A teacher may still close a period after archive. Course access and grade retention need separate decisions.

## Rejected alternatives

A global unique open membership prevents parallel studies. Mutating a prior interval or deleting it loses the historical roster. Creator-based access persists independently of academic relationships.
