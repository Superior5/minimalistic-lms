# Lesson document v2

Send the [example](../api/lesson-v2.example.json) as the `document` field
of a [lesson PATCH](../API.md#draft-course-outline) with the latest
`expectedRevisionId`. See `LessonDocumentV2` and `LessonV2Block` in the
[OpenAPI snapshot](../api/openapi.json) for required fields and limits.
Read the numeric schema version before rendering. Older snapshots and
empty lessons can still use v1.

## Identity and structure

Preserve UUID v4 IDs for elements that survive edits or moves. Assign new
IDs to copies and update their internal references. IDs are unique across
the document, case-insensitive and stored in lowercase. References can point
forward. Unknown fields, dangling links and wrong target types fail validation.

The complete save request is limited to 2 MiB. A document can contain up to
5,000 elements with IDs and 20,000 inline runs. Each `blocks` or `content`
array holds up to 1,000 entries. The first block is level 1 of 8. Count child
elements such as columns, list items and table cells as levels. Inline runs
do not add a level. The parser also limits raw JSON depth to 40.

## Rich text and layout

A `content` array can mix text, inline formulas and footnote references.
Text supports unique marks `bold`, `italic`, `underline`, `strike` and `code`.
Use `color` and `background` independently with gray, red, orange, yellow,
green, teal, blue, purple or pink. Omit a field for the theme default.
Use absolute HTTPS links without credentials or `#` followed by an element
UUID in `href`. Inline formulas and footnote references have their own IDs.
A `footnote-ref` points to a `footnote` via `footnoteId`. See the
[selection rules](../API.md#lesson-annotations) for offset counting.

| Block types | Fields and behavior |
| --- | --- |
| `paragraph`, `heading`, `quote` | Rich content with optional left, center, right or justify alignment. Headings use levels 1–6. Quotes can include author, source and HTTPS source URL. |
| `list`, `checklist` | Ordered or unordered lists and author-defined checklists. Items have rich content and optional nested blocks. Checklist items require a boolean `checked`. |
| `callout`, `details` | Nested blocks. Callout kinds are example, definition, rule, important, tip and warning. Details require a title and can set initial `expanded` state. |
| `columns`, `table` | Two to four columns with blocks. Tables have up to 200 equally wide rows of up to 32 rich cells, optional header row and column flags and caption. |
| `formula`, `footnote`, `divider` | LaTeX source, rich footnote content or a separator. |
| `image`, `audio`, `video`, `pdf`, `file`, `gallery`, `embed` | [Pinned library versions](../API.md#material-files), galleries of 1–50 image blocks or an external HTTPS embed URL. |

## Code examples

A `code` block holds 1–32 files. Multiple tabs require distinct nonblank
file names. Each file has an ID, literal text and optional language, line
number visibility, starting number and highlighted ranges. Each `from` and
`to` is a one-based inclusive physical line number independent of `startLine`.

A `diff` contains individually identified lines of kind `context`, `added`
or `removed`. Use `terminal` for commands and `output` for expected results.
These three block types can reference a code block via `exampleId`.
All examples are display-only. F8 handles syntax highlighting and viewing controls.
