# ADR-008: Manual academic rollover

Status: Accepted

## Context

Students may graduate, pause or repeat a year. A preview can become stale before confirmation.

## Decision

The group owner selects 1–500 distinct memberships for the next registered year and explicitly confirms after source closure. Recheck all prerequisites under locks. Complete the selected periods and append the new ones in one all-or-nothing transaction.

## Reasons

A teacher chooses the cohort and study year. Atomic execution keeps the preview selection meaningful and avoids partial reconciliation.

## Consequences

A conflict requires a new preview. Successful replays cannot duplicate periods. A shared table lock delays calendar writes during execution. Larger cohorts require separately confirmed batches.

## Rejected alternatives

Automatic promotion ignores individual decisions. Partial success complicates retries. Trusting preview alone permits stale or unauthorized writes.
