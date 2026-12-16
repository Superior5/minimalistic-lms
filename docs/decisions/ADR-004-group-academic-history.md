# ADR-004: Annual group records, membership periods and manual rollover

Status: Accepted

## Context

Study year may repeat. Transfers, leave and reinstatement can happen within one year.

## Decision

Keep a permanent Group. The teacher manually appends a GroupAcademicYear and chooses studyYear. Record each student stay as a separate half-open interval. Close and append on transfer, append on reinstatement.

## Reasons

An annual record preserves the context of earlier teaching. Half-open intervals permit a transfer at an exact instant. Teachers must decide who continues, repeats or leaves.

## Consequences

Rollover never advances study year or copies rosters automatically. Future CourseGroup targets the annual record. Course-level transfer and grade rules still need a decision.

## Rejected alternatives

Overwriting Group loses prior years. A hidden many-to-many link loses dates and repeated stays. A scheduled promotion assumes progression and continuing enrollment.
