# ADR-014: Versioned course materials and offering publications

Status: Accepted

## Context

A reusable `Course` is edited over time, while several `CourseOffering` records may
publish different sections in different terms. Later assignments, submissions and
grades need to refer to the material that was actually visible when work was assigned.
Closing a term must not change that material. The content schema belongs to later
stages, but the versioning boundary must be fixed before course tables are implemented.

## Decision

Keep authoring and publication separate:

- A course owns sections and other authoring content. Editing authoring content creates a
  new immutable revision; published revisions are never edited or deleted.
- A `CourseOffering` publishes a specific revision of a section. The publication records
  offering, section, revision, publisher, publication timestamp and optional withdrawal
  state. Different offerings in the same or different terms can publish different
  revisions of the same section independently.
- A publication points to an immutable revision snapshot, not to live authoring rows.
  Media referenced by a revision is immutable and content-addressed or otherwise
  version-pinned.
- Later assignments, deadlines, submissions and grades attach to the concrete offering
  and, where provenance is needed, to the published revision or material version.
- Closed terms/years refuse new publications, withdrawals and publication edits.
  Authoring continues on `Course`; it simply does not alter existing offerings.

`CourseSection`, `CourseSectionRevision`, publication tables and content payload tables
are **not created in Stage 4**. Stage 4 establishes the `Course`/`CourseOffering`
identities and this accepted boundary. Later stages may add tables referencing those
identities without rewriting Stage 4 data.

See [the Stage 4 specification](../modules/subjects-courses.md) and
[ADR-013](ADR-013-subjects-courses-and-offerings.md).

## Consequences

Published material remains reproducible for historical terms. Republishing the same
section to an open offering adds a new publication/revision reference rather than
updating an old one. Storage grows append-only and requires retention rules for media.
The exact content model and publication workflow remain decisions of the learning
content stage.

## Rejected alternatives

Mutating a single course tree shared by all offerings would retroactively change past
terms. Copying whole courses per offering would lose authoring reuse and complicate
cross-term corrections. Storing only live links from offerings to authoring rows would
make historical integrity depend on never editing old content.
