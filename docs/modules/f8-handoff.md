# F8 Learning Content handoff

The Stage 5 backend is ready for F8 integration. Start with the
[frontend onboarding](../frontend/AI_ONBOARDING.md), [client rules](../../frontend/AGENTS.md),
[agreed scope](learning-content.md), [ADR-013](../decisions/ADR-013-subjects-courses-and-offerings.md)
and [ADR-014](../decisions/ADR-014-versioned-course-materials.md).
Use [API.md](../API.md#draft-course-outline) and the [OpenAPI contract](../api/openapi.json)
from the same commit. The [HTTP suite](../../backend/test/courses.e2e-spec.ts)
has working examples with synthetic actors.

## First integration

1. Inspect the worktree and preserve local changes. From `frontend/`, run
   `npm run api:generate`, review the generated diff, then run `npm run api:check`
   and `npm run type-check`. The client owns its generated declarations.
2. Follow [local setup](../../backend/README.md) with all five Stage 5 migrations
   applied to the development database. The Stage 4 demo supplies courses and
   identities. Create lesson content through the API. Use a course owner, an
   active offering in an open term and an enrolled student. Keep test data separate.
3. Start with a complete teacher-to-student flow. From the existing course,
   append a section and lesson, save the [example document](../api/lesson-v2.example.json),
   publish to one offering and open it through the student's enrollment.
   Save another edit and check that the student still sees the previous version.
   Publish again and verify the updated lesson. Keep the editor draft when a
   request fails. Do not silently drop unsupported blocks.
4. Compose course and learning modules on pages via their public exports.
   Use the authenticated client, Vue Query for remote state and routes for
   workspace and selection. Scope caches to the account, role and relevant
   course, enrollment or publication. Clear private data on session change.

## Implementation order and acceptance checks

| Area | Contract and checks |
| --- | --- |
| [Outline and drafts](../API.md#draft-course-outline) | ADMIN or owner. Sections stay in creation order. Lessons can be reordered inside one section. Serialize saves per section and use the latest returned revisionId as expectedRevisionId. On 409 SECTION_REVISION_CONFLICT preserve edits and reconcile before retrying. |
| [Editor and reader](lesson-document-v2.md) | Read v1 and v2, including empty v1 lessons. Preserve stable IDs. Support all 23 v2 block types, contextual formatting, keyboard save, autosave and local recovery. Scope recovery to the author and draft. Handle 413 for a complete PATCH over 2 MiB. Render literal text safely. Code is display-only. |
| [History and release](../API.md#editing-and-publishing) | Flush saves before publishing. Use the chosen revisionId and explicit targets. Omitted releases open everything immediately, an empty array withdraws the section. Send complete selections separately for different schedules. Restore creates a draft and requires confirmation. |
| [Student delivery](../API.md#lesson-delivery) | Take enrollmentId from GET /student/courses. Use the returned outline, locked, opensAt, requiresLessonId and readOnly. Sequential access combines date and prerequisite. Numbering defaults off. Only the footer sends CONTINUE_FROM_END with publicationId. Refresh after PUBLICATION_CHANGED. |
| [Files](../API.md#material-files) | Upload raw bytes, link a version to the course, then pin fileVersionId. Standalone library publication is separate. Use authenticated reads for PDF and media, including ranges. Native media URLs alone cannot attach the bearer header. Never put tokens in URLs. |
| [Annotations](../API.md#lesson-annotations) | Count UTF-16 offsets across runs within one element. Reopen original publications through the version endpoint. Test two students and the owner for question privacy. Respect discussionsEnabled. Accessible archives allow personal edits while progress and conversations stay frozen. |

Verify Paper and Night, keyboard navigation, loading, empty, conflict, locked,
withdrawn and archive states. Follow [frontend testing](../frontend/TESTING.md)
for code, runtime, Storybook and visual review. Report missing server behavior
with the intended user flow. Assignment counts remain zero pending F9.
Code execution, collaborative editing and document import/export are deferred.
