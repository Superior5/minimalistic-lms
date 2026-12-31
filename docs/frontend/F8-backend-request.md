# F8 backend request — publication history attribution

Status: prepared for the backend agent. Independent of the first integration flow.

## Scenario

An ADMIN saves a section revision. The owning TEACHER publishes it and opens
the section history. [F8 history](../modules/learning-content.md#drafts-and-version-history-in-f8)
must distinguish who authored the revision from who published it.

GET /courses/{courseId}/sections/{sectionId}/publications returns PublicationView
with authorId and publisherId only. The teacher cannot resolve an arbitrary
administrator's display name from the course owner, current session or teacher directory.

## Requested behavior

Include safe display labels for the revision author and publisher in each authorized
history item alongside the existing IDs. Define a fallback for unavailable names.
Keep current ownership checks, ordering, immutable revisions and publication semantics.
Do not expose email, global user lookup or additional student information.

Cover distinct author and publisher, same actor, unavailable name and unauthorized
course access in HTTP tests. Update DTOs, Swagger, docs/API.md and the backend snapshot.
The frontend will regenerate its types after delivery. Until then only identify the
current actor when IDs match and avoid guessing names or displaying raw IDs.
