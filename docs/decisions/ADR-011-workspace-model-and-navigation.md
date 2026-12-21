# ADR-011: Workspace model and navigation routes

Status: Accepted

## Context

F3 introduced a protected shell at `/space` with a union of sections for all roles and
placeholder pages. Multi-role accounts need an explicit working context, and ADMIN and
TEACHER share section names that use different APIs and access rules. The word
"Пространство" is not a product label; `/space` is only a technical route prefix.

## Decision

Model a workspace per role with short technical identifiers and Russian interface labels:

- `admin` — «Администрирование»;
- `teacher` — «Преподавание»;
- `student` — «Обучение».

Routes use `/space/<workspace>` for the workspace overview and
`/space/<workspace>/<section>` for sections. Section route names include the workspace,
so `/space/admin/students` and `/space/teacher/students` remain distinct. Planned
sections stay marked «Скоро» with placeholder pages.

`/space` resolves the last available workspace stored under `hikma.workspace`, falling
back to role priority `ADMIN → TEACHER → STUDENT`. The last workspace is stored
separately from the auth token and appearance settings, and a successful navigation to
a workspace section records that workspace. Switching workspaces always opens the
selected workspace overview. Single-role users are taken directly to their workspace.

Route guards enforce workspace access by current roles. An inaccessible workspace
redirects to the resolved available workspace with a `denied=1` notice; an unknown
section inside an allowed workspace redirects to that workspace overview. The public
`/` home stays available to everyone. A role change detected by session refresh moves
the user out of a workspace that is no longer available. The shell exposes the
workspace switcher in the desktop sidebar and mobile dialog, with sections scoped to
the active workspace.

## Consequences

Deep links, reloads and post-login redirects preserve a concrete workspace context.
Future F4–F6.2 screens can be added per workspace without sharing routes or confusing
admin and teacher data. F3.1 requires the full visual review gate for the new shell
layout. Explicit multi-workspace URL sharing remains simple because the workspace is
part of the path.
