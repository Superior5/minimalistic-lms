# Users module

One User represents authentication and common identity for admins, teachers, and students. Role is a database record, and explicit UserRole rows allow an account to hold multiple roles. TeacherProfile and StudentProfile keep role-specific fields separate from credentials.

Emails are trimmed and lowercased before writes and lookups. User passwords are stored only as hashes and excluded from normal SELECTs. Soft-deleted accounts cannot log in, and setting `isActive` false invalidates their future authenticated requests because JWT validation reloads the account.

An ADMIN can create a teacher. The service generates a cryptographically random temporary password, hashes it, and creates User, TeacherProfile, and the TEACHER UserRole in one transaction. The plaintext temporary password is returned only in that response; `mustChangePassword` is true until the teacher changes it.

ADMIN operations also list and search teachers, return safe detail, transactionally edit common/profile fields, block or reactivate an account, and reset a temporary password. Duplicate normalized emails return conflict. Reset replaces the hash, sets `mustChangePassword`, and returns the new plaintext value once.

Teacher lists and detail queries require both the TEACHER role and a profile. Lists sort by last name, first name and UUID to keep pagination deterministic for namesakes. Updates may clear middle name, department and position with null. Email, first name and last name may be omitted but cannot be null.

User.tokenVersion starts at zero. Password changes, resets and blocks increment it atomically. An unblock never revives older sessions. Neither a block nor soft deletion removes group ownership or historical memberships. Temporary passwords restrict business access until change and reauthentication.

ADMIN manages [global students](students.md), including status, profile edits and credential resets. An explicit grant can add STUDENT to an active user and fill a missing StudentProfile. Repeating it preserves the profile and every existing role. Blocking affects the whole account while preserving all memberships. Teachers receive limited student information through their own groups. Only the authenticated administrator can perform global management actions.

Both teacher and student administration use shared account operations. Changing normalized email revokes sessions. Neither surface permits changing an ADMIN email or resetting an ADMIN password. Self-blocking is denied. Blocking locks both accounts in UUID order and rechecks the acting administrator to preserve an active ADMIN.
