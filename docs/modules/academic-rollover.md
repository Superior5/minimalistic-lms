# Manual academic rollover

Under `/teacher/groups/:groupId/academic-years/:sourceGroupYearId`, GET `rollover-preview?targetGroupAcademicYearId=…` reads a repeatable snapshot of open periods. The teacher must already own the group and create its active destination state for the next registered calendar year. Gaps without a registered year are allowed. A skipped registered year, closed target or different group is invalid. The teacher selects studyYear independently.

Preview is available before source closure. In that case canExecute is false with SOURCE_ACADEMIC_YEAR_NOT_CLOSED. Consider candidate eligibility separately. Inactive, unavailable or inconsistent accounts and existing or overlapping target periods are flagged. Preview does not reserve anything.

POST `rollover` accepts targetGroupAcademicYearId, 1–500 distinct source membershipIds and a literal boolean confirm set to true. The server requires a CLOSED source and rechecks every selection. It locks the group and annual states in UUID order, takes a shared lock on academic_years to prevent insertion of an intervening year, and locks selected periods and student accounts in stable order. Calendar writes can wait during the batch.

All selected periods become COMPLETED and new ACTIVE records start at the same instant. Other students, group status, accounts, study year and prior results are untouched. A single conflict aborts the transaction. An inaccessible selection returns a neutral 409 without disclosing foreign IDs. Accessible conflicts include membershipId and reason. Refresh the preview after a conflict or network failure. Replaying a successful request returns 409. No stored idempotency key or cached success response exists.
