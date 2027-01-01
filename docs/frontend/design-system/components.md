# Hikma UI · Components

Run [Storybook](../../../frontend/README.md#local-storybook) and choose Components.
The toolbar sets the preview theme. Overlay examples also have independent local theme
controls. Fixtures and actions belong to the story and have no server effects.

## Public API

Import named exports from each [family index](../../../frontend/src/shared/ui).
Keep internal CSS, injection keys and helpers private. Each link opens a live example.

| Story and export                                                                 | Import path                  | Contract                                                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [HkButton](http://127.0.0.1:6006/?path=/story/components--button)                | `@/shared/ui/button`         | Native button by default. Set type to submit or reset explicitly. Primary by default, also secondary, ghost and danger. Slots default, leading and trailing. Disabled and loading prevent activation. Loading preserves label width and sets aria-busy.       |
| [HkIconButton](http://127.0.0.1:6006/?path=/story/components--icon-button)       | `@/shared/ui/icon-button`    | Same size, variant and busy rules. Defaults to ghost. Supply a Russian action label and a decorative icon in the default slot.                                                                                                                                |
| [HkInput](http://127.0.0.1:6006/?path=/story/components--input)                  | `@/shared/ui/input`          | String v-model, text by default. Email, password, tel, search and url supported. Use inputmode for numeric keyboards. Empty values stay empty.                                                                                                                |
| [HkPasswordInput](http://127.0.0.1:6006/?path=/story/components--password-input) | `@/shared/ui/password-input` | String v-model. Initially masked. The visibility button preserves value and never submits. Pass appropriate autocomplete. Never log the value.                                                                                                                |
| [HkTextarea](http://127.0.0.1:6006/?path=/story/components--textarea)            | `@/shared/ui/textarea`       | String v-model, rows defaults to 4, native maxlength, Enter inserts a newline, automatic height with one spare line.                                                                                                                                                               |
| [HkFormField](http://127.0.0.1:6006/?path=/story/components--form-field)         | `@/shared/ui/form-field`     | Required label, optional id, required flag, hint and error. One control per field. The default slot receives id.                                                                                                                                              |
| [HkCheckbox](http://127.0.0.1:6006/?path=/story/components--checkbox)            | `@/shared/ui/checkbox`       | Boolean v-model, optional v-model:indeterminate cleared on change, required label, disabled.                                                                                                                                                                  |
| [HkSwitch](http://127.0.0.1:6006/?path=/story/components--switch)                | `@/shared/ui/switch`         | Boolean v-model, required label, disabled. Callers handle persistence.                                                                                                                                                                                        |
| [HkAccordion](http://127.0.0.1:6006/?path=/story/components--accordion)          | `@/shared/ui/accordion`      | Single expandable section with title, optional compact trigger, optional leading icon, default content slot and optional v-model:open. The panel remains mounted and inert when collapsed. |
| [HkSelect](http://127.0.0.1:6006/?path=/story/components--select)                | `@/shared/ui/select`         | Single string v-model, options with unique nonempty value, label and optional disabled. Optional name, required, placeholder, invalid and disabled. An empty list disables the trigger.                                                                       |
| [HkDatePicker](http://127.0.0.1:6006/?path=/story/components--date-picker)       | `@/shared/ui/date-picker`    | ISO `YYYY-MM-DD` string v-model displayed as Russian `дд.мм.гггг`. Optional placeholder, name, minDate, maxDate, disabled and invalid. Opens a Russian calendar popover from Reka UI Calendar; selects a day with pointer or arrows, Enter or Space, navigates months with PageUp/PageDown and years with Shift+PageUp/PageDown, closes on Escape and returns focus to the trigger. Backspace or Delete clears the value. Coarse pointers use 44px day targets. |
| [HkBadge](http://127.0.0.1:6006/?path=/story/components--badge)                  | `@/shared/ui/badge`          | Required text label. Tone defaults to neutral, also success, info, warning and danger.                                                                                                                                                                        |
| [HkNote](http://127.0.0.1:6006/?path=/story/components--note)                    | `@/shared/ui/note`           | Informational block with required slot content, optional title and role note/status/alert. Tone defaults to note, also info, success, warning and danger. A decorative aria-hidden Hikma mark sits in the corner; callers keep essential text in the content. |
| [HkSkeleton](http://127.0.0.1:6006/?path=/story/components--skeleton)            | `@/shared/ui/skeleton`       | Positive lines count, CSS width and height per row. Defaults to one 100% × 1em rectangle. Provide one status on the enclosing region.                                                                                                                         |
| [HkDialog](http://127.0.0.1:6006/?path=/story/components--dialog)                | `@/shared/ui/dialog`         | v-model:open, title, optional description, trigger/default/actions slots. Use pending with a loading slot for asynchronous content. The caller manages draft and commit.                                                                                                                                                |
| [HkDropdownMenu](http://127.0.0.1:6006/?path=/story/components--dropdown-menu)   | `@/shared/ui/dropdown-menu`  | Default trigger slot. Each item has id, label and optional decorative icon component, disabled, separatorBefore or danger. Emits select with the command id.                                                                                                                             |
| [HkTooltip](http://127.0.0.1:6006/?path=/story/components--tooltip)              | `@/shared/ui/tooltip`        | Short supplementary text. Place one focusable, independently named control in the default slot.                                                                                                                                                               |
| [HkToastProvider](http://127.0.0.1:6006/?path=/story/components--toast)          | `@/shared/ui/toast`          | Slot function notify(message) queues a short text. Duration defaults to 5000ms. Mount once per application or independent example.                                                                                                                            |

## Forms and interaction

Buttons and entries share sm, md (default) and lg minimum sizes of 32/40/48px.
Coarse pointers get at least 44px. Keep labels in Golos Text with normal tracking.
Use native name, readonly, disabled, placeholder, autocomplete, aria attributes and
event listeners on the control. Model changes emit update:modelValue. Use an explicit
unique id on HkFormField when a stable external reference is needed. Otherwise Vue
generates it. The field supplies the id, required state and description links to
Input, PasswordInput, Textarea and Select, retaining external aria-describedby ids.
Form fields align their content at the top so longer hints do not stretch adjacent inputs.
Links and enabled buttons styled with `text-link` use a pointer cursor, a highlighted
background and heavier underline on hover. Side padding is offset by matching negative margins to align captions. Keyboard focus receives the same emphasis.
HkSelect restores trigger focus after keyboard selection or Escape. Pointer dismissal
and pointer selection skip automatic refocusing. The keyboard ring sits inside the trigger.
HkSelect keeps the trigger label on one line with an ellipsis. Hovering a clipped
label exposes its full text through the browser's native title. Keyboard and touch users
can open the list to read the full wrapping option. Hairlines separate adjacent options.
HkTextarea uses rows as a minimum, disables manual resizing and measures the wrapping
text with a trailing newline on edits, model updates, font readiness and width changes.
The consumer owns validation. Keep field errors short and persistent near their source.

```vue
<script setup lang="ts">
import { ref } from "vue";
import { HkButton } from "@/shared/ui/button";
import { HkFormField } from "@/shared/ui/form-field";
import { HkInput } from "@/shared/ui/input";

defineProps<{ error?: string }>();
const emit = defineEmits<{ submit: [value: string] }>();
const title = ref("");
</script>

<template>
  <form @submit.prevent="emit('submit', title)">
    <HkFormField
      label="Название"
      hint="Короткий заголовок"
      :error="error"
      required
    >
      <HkInput v-model="title" name="title" />
    </HkFormField>
    <HkButton type="submit">Сохранить</HkButton>
  </form>
</template>
```

Use Tab and Shift+Tab between controls and Space on switches and checkboxes.
In Select and DropdownMenu, navigate with arrows, confirm with Enter or cancel with
Escape. A menu executes commands. Select retains a value. Inside Dialog the first
Escape dismisses an open list and the second closes the dialog. Provide one focusable
trigger. Put the intended initial focus target first in the content. The modal traps
focus and scrolls internally on short screens. Closing returns focus to the trigger.
Portalled dropdown menus, selects and tooltips use fixed positioning anchored to their
trigger and update every animation frame while open, so they follow the trigger during
page scroll, transitions and layout changes without detaching from it.

## Interaction states

Follow [Motion & Microinteractions](motion.md) for implementation and acceptance.
Input, PasswordInput, Textarea and Select transition border and ring together
over 180 ms. PasswordInput changes type immediately. The same eye draws or
retracts its diagonal over 240 ms. Its hover surface is inset by 4 px inside
the full button target. FormField expands error text without moving the input.

Select reserves bg-selected, brand-ink, medium weight and a trailing check
for the selected option. Pointer hover uses bg-subtle on enabled, unselected
options. Reka data-highlighted tracks focus independently of data-state.
Keyboard navigation shows an inset ring and suppresses stale pointer hover.
Disabled options stay muted. The same behavior applies inside Dialog.

## Loading states

Render route chrome and query-backed views immediately; never gate a page root or route
transition on a pending request. A route change keys its transition host element, so the
entrance runs even when the page renders a provider or fragment and the request is still
pending.

[HkLoadingRegion](http://127.0.0.1:6006/?path=/story/components--skeleton)
from `@/shared/ui/loading-region` takes a boolean `pending`, a `loading` slot and a
default slot for content, empty state or retry. Place filters and independent actions
outside the region. Bind the real initial query state. A [minimum display interval](motion.md#loading-regions)
belongs to the view and must never affect query state or button availability.
For an asynchronous `HkDialog`, pass `pending` and provide the `loading` slot.
The title and close button remain available while the body and footer wait together.

For initial list or detail loads with a known layout, compose `HkSkeleton` blocks into a
layout-matching skeleton: reuse the real columns on desktop and the stacked card rhythm
on mobile, keep stable row heights and reserve space with no layout shift. Hide the
skeleton shapes from assistive technology and expose one status, for example the
`HikmaLoader` label or visible status text. [TeacherListSkeleton](../../../frontend/src/modules/teachers/ui/TeacherListSkeleton.vue)
is the reference implementation: it keeps the page header and filters interactive,
shows the animated logo loader with «Загружаем преподавателей…» and mirrors the teacher
table/card rows with six placeholders. [StudentListSkeleton](../../../frontend/src/modules/students/ui/StudentListSkeleton.vue)
applies the same pattern to student directories with «Загружаем студентов…»,
[GroupListSkeleton](../../../frontend/src/modules/groups/ui/GroupListSkeleton.vue) does the
same for groups with «Загружаем группы…», and
[MembershipListSkeleton](../../../frontend/src/modules/memberships/ui/MembershipListSkeleton.vue)
does it for membership rosters with «Загружаем студентов состава…». Apply it to future
calendar lists as well. Use `overlay` on the loader inside a relative skeleton to
keep the table header in its final position. Use the same column widths for both tables.

Use `HikmaLoader` for indeterminate waits where the content shape is unknown or compact
(a dialog detail fetch, session check, retry outside a list). Its seven-leaf SVG logo
runs the looping `hk-wave` animation and the status label is announced once. Remove the
loader on success or error. Skeleton pulses respect reduced motion and remain static
while the status stays programmatic. When existing rows are only refetching in the
background, keep them visible with `aria-busy` instead of replacing them with a skeleton.

## Portals and feedback

The shared portal helper mirrors the nearest data-theme from an in-place anchor onto
the teleported surface. It observes ancestor theme changes and disconnects on unmount.
Keep the document theme independent of examples. The `--hk-z-*` foundation tokens define
the layer order: app header (20), skip link (30), dialog veil (40), dialog (50),
positioned list/menu/tooltip (60), notification viewport (70), login transition (80).
The modal veil therefore dims the header as backdrop as well, header menus render above
the header, and lists or tooltips opened inside a dialog stay above the dialog. Use the
F1 flyout shadow and motion tokens. Tooltip appears on focus or hover and dismisses with
Escape.
Keep essential instructions visible. Preserve native focus in forced colors and
functional states when motion is reduced.

Use the Toast provider slot to call notify only after success. Each provider owns a
FIFO queue. Use one provider for a shared viewport. The bottom-right stack
fits up to four variable-height rows with an 8 px gap and 16 px outer margins.
On narrow screens it spans the available width. A hidden measurement pass
limits the count before mounting. Each visible row starts its own Reka timer
(default 5 seconds). Waiting rows consume no time and make no announcement.
Hover or focus pauses the viewport. F8 focuses it. Closing a row frees its
slot after the fade. New rows enter below older ones. A row displaced into the
queue by a resize gets a fresh timeout when remounted. Try the eight-message
series in the [Toast story](http://127.0.0.1:6006/?path=/story/components--toast).
Do not send sensitive data to notifications. Keep important errors by the originating control.

Use HkNote for persistent informational blocks and status messages. Its decorative brand mark is aria-hidden and never replaces a visible label or title. Keep status ink paired with its background tone; danger errors can use role alert and neutral notices stay by their source. The note does not animate on its own and does not replace form-field errors.

## Ownership and sources

These are locally authored Vue components following the shadcn-vue local ownership
approach. No generator, copied shadcn source, second palette or global store is used.
Native controls cover simple interactions. Reka UI 2.12.0 (MIT) provides Select,
Dialog, DropdownMenu, Tooltip and Toast primitives. Named lucide-vue-next 1.0.0
imports provide system artwork (ISC with Feather MIT portions). Preserve the
[notices](../../../frontend/public/ui-licenses.txt) on redistribution. npm marks this
Lucide package deprecated. Review the successor separately before a migration.
The F1 artwork and tokens remain authoritative. The [F1.2 screens](README.md#f12-screen-review)
compose these families using local fixtures. Their screen-specific behavior stays outside
the shared component contracts. Visual baselines require explicit approval.
