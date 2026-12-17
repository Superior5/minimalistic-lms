# Students

StudentsModule uses the existing User, explicit STUDENT role and StudentProfile. Trimmed lowercase email identifies a global account. The optional student number belongs to the profile and is neither unique nor a lookup key for merging.

ADMIN may create a student without a group, search, read and edit profiles, change status, or reset a password. Explicit role assignment preserves existing credentials, sessions and profile data. It can supply a missing profile. Only new accounts and resets return a one-time password with no-store. There is no self-registration.

A teacher's directory uses a single correlated membership check for ownership and all state, calendar and status filters. Multiple matching periods still produce one student. Open periods are the default. Detail and history accept previous membership as read access and exclude other teachers' groups. Account creation alone grants no access.

## Enrollment

POST to the owned annual state's students collection in one explicit mode. CREATE_NEW registers the account, role, profile and first period atomically. EXISTING accepts only email and mode. It requires an active non-deleted user with STUDENT and a profile. No implicit role assignment, repair, password generation or global update occurs. The two modes never fall back to each other. A conflict requires an explicit user decision.

Registration and enrollment share a fixed window of 60 attempts per authenticated actor per minute per application process. The limiter returns 429. It resets on restart and does not coordinate replicas. There is no global lookup route. Neutral errors hide details but authorized teachers can still infer account availability by attempting enrollment. The LMS does not verify control of an email address or request student consent.

See [API](../API.md), [group history](groups.md) and [rollover](academic-rollover.md).

## API and verification

ADMIN uses /admin/students and /admin/users/:userId/student-role. TEACHER uses /teacher/students and the owned annual state routes. See the [API table](../API.md#student-management) for methods, filters and conflicts. The student HTTP suite in backend/test/students.e2e-spec.ts covers role grants, forced password changes, privacy, enrollment, history, rollback and concurrency on PostgreSQL. The registration unit suite covers mode validation and the rate window. Swagger tests restrict credential fields to creation and reset schemas.
