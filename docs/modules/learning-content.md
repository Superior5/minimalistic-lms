# Learning content (F8)

The [frontend A–E implementation](../frontend/F8.md) covers authoring, immediate
publication to one active offering, reading and libraries. The agreed scope below
also includes later steps. See [frontend state](../frontend/CURRENT_STATE.md) for boundaries.

## Backend Stage 5 delivery plan

Each step includes Swagger, the backend OpenAPI snapshot, access checks and
automated tests. Schema changes include migrations and isolated rollback checks.
See [API](../API.md#draft-course-outline) and [ADR-014](../decisions/ADR-014-versioned-course-materials.md).

1. **5.1 Draft structure — implemented.** Append sections and lessons, edit
   metadata, reorder lessons within a section, remove lessons from the draft
   and detect stale saves. Section order currently follows creation order.
2. **5.2 Lesson documents — backend implemented.** Save and read v1 and
   [v2 documents](lesson-document-v2.md) with stable element IDs. Drafts,
   publications, restoration, media checks and annotations support both versions.
   The client schedules autosaves and offers local recovery.
3. **5.3 Publication and history — implemented for section snapshots.**
   Publish to selected offerings, list publication events, preview and restore.
   Each publication can select lessons, schedule them or withdraw a section.
4. **5.4 Delivery and progress — implemented for lessons.** The [delivery API](../API.md#lesson-delivery)
   supports course navigation, archive limits, student outline, reading and
   idempotent completion with [persisted lesson progress](../../backend/src/content/progress.rules.ts).
   Connect assignment requirements and counts when the assignment domain exists.
5. **5.5 Media and libraries — backend implemented.** [Material files](../API.md#material-files)
   include private storage, versioned uploads, teacher and course libraries,
   standalone offering resources, media blocks and authenticated range reads.
   Browser playback and PDF viewing belong to F8.
6. **5.6 Annotations and discussion — implemented for lesson blocks.**
   [Annotations](../API.md#lesson-annotations) include personal marks, private
   questions, offering discussions, replies and access to referenced revisions.

See the [F8 handoff](f8-handoff.md) for the first integration and acceptance checks.

## Agreed course structure

- A course contains sections. Each lesson belongs to a section. There are no
  modules or nested sections.
- A section shows its title, description and list of lessons.
- Teachers configure navigation per course. New courses default to sequential
  access. Both completion of the preceding published lesson and the opening
  date, when set, are required. The first published lesson has no prerequisite.
  Free navigation checks only the opening date. These rules span sections.
- Automatic numbering of sections and lessons is optional and off by default.
  The client renders numbering from the visible order without rewriting titles.

## Lesson content and course library

Hikma serves multiple disciplines. Programming is a primary teaching use case.
Each lesson reads as a single article. Authors can freely mix prose, headings,
lists, quotations, callouts, images, audio, video, tables, formulas, files,
links, footnotes, dividers, collapsible details and code examples.

Authors can align text, color individual text runs and their backgrounds,
arrange blocks in two to four columns and group images into galleries.
Checklist values belong to the author and do not affect student progress.
Callout roles are «Пример», «Определение», «Правило», «Важно», «Совет»
and «Предупреждение». F8 will render the stored styles in both themes.

The course library holds resources shared across lessons, such as reference
documents, sample projects and recordings. A resource can stand alone without
belonging to a lesson.

## Authoring and storage

- Use a visual block editor with a slash menu, contextual formatting,
  movable blocks and Markdown typing shortcuts. F8 excludes a Markdown
  source mode and document import or export.
- Autosave the working draft. Ctrl+S or Cmd+S requests an immediate save.
  Offer local recovery of unsaved changes after a crash. Saving does not
  publish a revision or change what students see.
- Store the lesson body as a structured PostgreSQL JSONB document with a
  schema version and stable block UUIDs. Keep lesson metadata, relationships,
  publications, file records, comments and bookmarks in related entities.
  Published section revisions pin their lesson content and media per ADR-014.

## Drafts and version history in F8

- Teachers edit one working draft per section. Saved edits create immutable
  revisions under ADR-014. Autosaves stay out of the teacher-facing history.
- Publishing selects the saved section revision, including lesson order,
  content and file versions, for the selected offering. Other offerings keep
  their current publications.
- History lists previously published section versions by date and author.
  Teachers can preview a version and, after confirmation, restore it as a new
  draft. Students see changes only after explicit publication.
- Removing a lesson from the draft preserves previous publications. F8 omits
  named checkpoints, per-lesson rollback, visual comparisons and a trash view.

## Publication and gradual release

- Publish a section revision to selected offerings. Teachers can release
  individual lessons progressively within that revision and set an optional
  opening date and time per lesson in each offering.
- A locked published lesson shows its title, a lock and the unlock condition.
  Withhold its body and attachments until access is granted. Unpublished
  lessons are absent from the student outline.
- Draft edits never propagate automatically. «Обновить публикацию» explicitly
  publishes the chosen revision to selected offerings only. Closed terms
  and years freeze publications.
- Teachers manage release rules per offering without individual exceptions.
  Each student's progress can still determine when a lesson unlocks.

## Completion and progress

- The student reaches the end of the lesson and selects «Следующий урок».
  Scrolling alone and navigating from the outline do not complete a lesson.
  If there are assignments, all must also be completed. Completing assignments
  alone does not advance the student.
- Use the same footer action for the last lesson («Завершить урок») or when
  the next lesson is scheduled for later. Record completion and show the
  outline or release date without bypassing the schedule.
- Count each lesson once per enrollment by stable lesson ID. Content updates
  preserve progress. Calculate section and course progress from completed
  lessons in the published outline. Track completed assignments out of total
  assignments separately as a performance indicator. An empty denominator
  has no percentage. A lesson action never changes enrollment status.

## Archive access

- Completed students retain access to previously available materials indefinitely
  by default. Teachers can restrict access per offering to its end or a set date.
  The earlier of enrollment completion and offering completion freezes the
  lesson selection, schedule evaluation and navigation settings. Offering end
  means the explicit completion transition. A completed offering also freezes
  progress for remaining active enrollments.
  Archive mode allows reading, downloads, media playback, personal annotations
  and viewing existing discussions and results. Freeze academic progress,
  submissions and new public comments.
- Withdrawal ends material access. After a transfer, the new enrollment governs
  access. Account blocking prevents all access. Retain progress, results and
  personal notes without exposing restricted content via bookmarks or files.

## Files and media

- Store uploaded files on the server's local filesystem. Pin the exact file
  version referenced by each revision. Replacing a file preserves earlier versions.
- Provide a private personal library for teachers to reuse files across their
  courses. Adding a file to this library alone grants no student access.
- Anyone with access to a material can download all its attachments. There
  is no per-file download switch. F8 includes inline PDF viewing.
- Support basic playback of uploaded video and embedded videos from external
  hosts. An external embed records a reference. Availability and playback
  depend on the provider.
- Bookmarks and comments can target a whole media item. Targeting specific
  timestamps in audio or video is deferred.

Default configurable upload limits per file in binary units

| Category | Limit |
| --- | ---: |
| Image | 20 MiB |
| Document | 100 MiB |
| Source code | 10 MiB |
| Archive | 250 MiB |
| Audio | 250 MiB |
| Video | 2 GiB |

## Code presentation in F8

Support inline code, syntax-highlighted listings, file tabs for multi-file
examples, diffs, terminal commands and expected output. Listings support file
names, line numbers, author-highlighted lines, copying, wrapping, folding and
full-screen viewing in Paper and Night. Prioritize JavaScript, Go, SQL, HTML,
CSS and Vue single-file components. All examples in F8 are display-only.

## Student annotations

- Students can bookmark a text selection, an individual element or media,
  and highlight text in multiple colors. A bookmark should reopen the exact target.
- Students can attach private notes, ask a question visible only to themselves
  and the teacher, or start a discussion visible within the offering. Teachers
  can disable offering discussions independently of notes and private questions.
- Anchor annotations to the published revision and stable element ID, with a
  range for selected text or code. Preserve them on the original revision
  without automatic migration. Viewing that revision remains subject to access.

### Implemented access rules

Personal marks belong to the student's enrollment. A whole-block bookmark can
have a note. A text or code selection can also have one of five highlight colors.
Students retain personal editing in accessible archives. Lesson media targets
use the block ID. Standalone library items have no lesson anchor.

Questions and replies are visible only to the asking student and course owner.
The owner can pause discussion writes while preserving existing conversations.
An archive permits reading conversations as of completion. A changed lesson
does not move any anchor. Students can revisit an earlier version through
their marks or a visible thread while the lesson remains unlocked. A withdrawal,
expired archive or lock also restricts historical files.

## Deferred features

Consider Markdown and Hikma JSON import/export and PDF export after F8.
Keep the current single-owner model. Revisit multi-teacher collaboration
and real-time editing in a future stage.

Interactive programming is a separate future feature for both teaching demos
and programming assignments. Plan isolated backend execution for two or three
languages initially. Choose those languages separately from syntax highlighting.
Step-by-step code walkthroughs are also deferred.

Specialized Arabic support is planned for later work, including mixed RTL/LTR
text, typography with diacritics, parallel translations, passage audio, source
attribution, instructor annotations and bibliographies.
