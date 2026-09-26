# ADR-001: Shared User and Role Model

Status: Accepted

## Context

The LMS needs centralized authentication while people may participate in more than one capacity. Teacher and student data also evolve independently from credentials and common identity.

## Decision

Use one User entity for every account, database-backed Role records, and explicit UserRole assignments. Store role-specific attributes in one-to-zero-or-one TeacherProfile and StudentProfile records.

## Reasons

Authentication, blocking, password policy, and identity remain consistent. An explicit assignment supports combinations such as ADMIN plus TEACHER and leaves room for association metadata. Separate profiles avoid nullable role-specific columns on all users.

## Consequences

Authorization queries join UserRole and Role, and role changes take effect when the guarded request reloads the user. Creating a teacher must atomically create multiple records. Consumers must not infer a role merely from profile presence.

## Rejected Alternatives

Separate Teacher, Student, and Admin account tables were rejected because they duplicate authentication and make multi-role identity ambiguous. A single enum column on users was rejected because it prevents multiple roles and turns role records into code-only state.
