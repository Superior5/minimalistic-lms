# ADR-006: Global student identity

Status: Accepted

## Context

One person may study with several teachers and already hold other roles. A student number may be absent or shared.

## Decision

Use normalized email for lookup and User UUID for references. ADMIN registers students, manages global profiles and explicitly assigns STUDENT. TEACHER can create an account only while enrolling in an owned group. Existing enrollment preserves all credentials, roles and profile data. There is no self-registration.

## Reasons

A single identity avoids conflicting passwords and profiles. An explicit mode makes reuse visible to the caller. Group ownership grants no account ownership.

## Consequences

Email alone proves neither address control nor consent. A typo can enroll the wrong person. A teacher can infer availability despite neutral errors and a per-actor quota. Review verification and consent before broader use. Temporary credentials require secure delivery. Account changes affect all roles.

## Rejected alternatives

Per-teacher accounts duplicate identities. Implicit role grants and automatic profile updates give enrollment authority over unrelated users.
