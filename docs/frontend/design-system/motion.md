# Motion & Microinteractions

This is the Hikma UI specification for interactive motion. Apply it in shared
components and in new compositions. Storybook demonstrates the same implementation.

## Immediate action, smooth feedback

Commit the user's action on the triggering event. Update values, accessibility
attributes, focus, busy state and action availability immediately. Animate only
the visual change. A second action must take effect even if the first transition
is still running. Never wait for animation completion to submit, change a value,
navigate or start a request.

Use the smallest visible change that clarifies the interaction. Preserve the
reading position, hit area and baseline. Reserve space for changing icons and
busy indicators. Keep border width, padding and font metrics stable during
focus and hover. Avoid bounce, large travel and decorative loops in application screens.

## Token selection

Use [foundation variables](../../../frontend/src/shared/styles/foundations.css)
directly. The same timings apply in Paper and Night.

| Token              | Default                      | Typical use                                                            |
| ------------------ | ---------------------------- | ---------------------------------------------------------------------- |
| `--hk-time-fast`   | 120 ms                       | Hover, active, icon opacity, option background and text                |
| `--hk-time-base`   | 180 ms                       | Field border and focus ring, switch, popup fade, notification movement |
| `--hk-time-panel`  | 240 ms                       | A drawn SVG stroke or a larger disclosure                              |
| `--hk-ease-out`    | cubic-bezier(0.2, 0, 0, 1)   | Prompt response that settles gently                                    |
| `--hk-ease-in-out` | cubic-bezier(0.4, 0, 0.2, 1) | Reversible travel or drawing                                           |

## Implementation

- Prefer CSS transitions with explicit properties. Never use `transition: all`.
  Specify color, background-color, border-color, outline-color or box-shadow
  only where a state changes them. Put the transition on the resting selector
  so it also runs on exit. Keep focus visible against every relevant surface.
- Use the existing control and semantic state tokens. Keep keyboard focus,
  pointer hover and persistent selection distinguishable. Disabled controls
  must not respond to hover. Retain native high-contrast affordances.
- Keep icon geometry mounted and animate paths or groups. For a strike-through,
  normalize the path length and transition stroke-dashoffset against a fixed
  dash pattern. Reverse from the current frame on rapid input.
- Prefer opacity and small transforms for menus, lists, tooltips, dialogs and
  notifications. Use CSS animations for presence where the primitive requires
  them. Preserve Escape, focus restoration and the primitive's event handling.
  Do not let an outgoing visual intercept new pointer events.
- For expanding content, transition an intrinsic grid track with an inner
  clipping wrapper. Remove inactive content from the tab order and accessibility
  tree immediately. Test wrapping, zoom and interruption in both directions.
- For variable-height teleported stacks, measure the actual displacement and
  animate back to the new layout. When CSS cannot express this, read the same
  tokens for the Web Animations API. Convert both seconds and milliseconds to
  milliseconds, since production CSS may change units. Measure actual playback
  in the built catalog. Sample current positions before cancelling
  old movements. Keep per-item timers independent of movement and queue time.
- Animation completion may release a visual placeholder. Handle cancellation,
  zero duration and unmount without leaving stale elements or listeners.

## Page transitions

The shared [page transition helper](../../../frontend/src/shared/motion/pageTransition.ts)
animates only the incoming page view. The root `App.vue` router view and the nested
`SpaceLayout` main router view use it, wrapping each routed view in one transition host
element keyed by path. The host keeps the entrance working when a page composes a
multi-root provider or fragment, and route views never wait for Vue Query data before
mounting. Workspace child transitions key by `route.path` without query or hash, so
filter/search parameter changes do not replay the entrance. The shell header, sidebar and
controls stay mounted.

A rising page starts at opacity 0 and `translateY(8px)` and settles to opacity 1 and
`translateY(0)` over `--hk-time-panel` with `--hk-ease-out`; the optional fade variant
changes opacity only. Outgoing non-login views leave immediately. The login route keeps
its own illustration entrance and circular exit wipe through
`meta.pageTransition = 'none'`. Future routes inherit the transition; a route can choose
`rise`, `fade` or `none` through route meta. The helper falls back to immediate rendering
when Web Animations is unavailable and never delays navigation, focus or pointer input.

Page transitions are skipped when the shared `Движение` setting is disabled, when
`prefers-reduced-motion: reduce` applies (even if motion was opted in), or when forced
colours are active.

## Reduced motion and exceptions

Under `prefers-reduced-motion: reduce` the three duration tokens resolve to
zero. Skip scripted travel, suppress keyframes and loops, and preserve the
final icon, contrast, status text, check mark and focus ring. A static loading
indicator still needs a programmatic busy state. Follow the [brand guidance](README.md)
for logo and loader artwork.

The [F1.2 cover experiment](README.md#svg-cover-rules) permits ambient movement only
through an explicit Storybook control. Keep ordinary covers interactive on hover and
keyboard focus, stop movement out of view and use static covers for captures.
This exception applies only to demo artwork.

The [login illustration](../../../frontend/src/pages/auth/LoginIllustration.vue)
uses a single 720ms entrance gesture, replayable by touch. On a fine pointer the
illustration's own moving groups follow the mouse with the cover's 420ms response.
The divider stays still. Form focus, window blur, pointer exit and document hiding
reset the illustration. The header switch `Движение` stops motion immediately.
A reduced-motion preference starts static and permits explicit opt-in. Keep all
artwork aria-hidden and independent of validation, submission and navigation.

After a successful form login a themed circle expands from the viewport centre,
briefly frames the static Hikma mark and contracts over the destination. The 1200ms
timeline uses two panel durations for expansion, one for the full cover and two for
contraction. The SVG rim uses the same radius and easing as the circular clips.
The outer brand-ink line and inner brand-leaf line keep a constant width in both
themes. The outgoing view is inert, hidden from assistive technology and transparent
to pointer events. Keyboard, pointer or focus input dismisses it immediately.
Skip the wipe when motion is disabled, reduced motion or forced colours are requested,
or animation support is missing. Illustration opt-in does not override this rule.

Keep typing, caret movement, text selection, changing numbers, live data and
time-critical feedback immediate. Do not animate a sequence that would obscure
reading, delay correction or distract from the task. Loading time, tooltip
intent delay and notification reading time are separate from transition timing.

## Acceptance for every new or revised component

1. Exercise applicable states in both themes with pointer and keyboard. Include
   hover, press, blur, cancellation, disabled, busy and error recovery.
2. Repeat or reverse actions mid-transition. Verify immediate semantics, no
   duplicate events, stable control bounds and no overlapping surfaces.
3. Check reduced motion, visible keyboard focus and forced colors. Verify the
   same outcome without waiting for any animation event.
4. Check long Russian text and narrow screens. Cover behavior in Vitest and
   actual geometry, focus and time-dependent regressions in Chromium following
   the [test guide](../TESTING.md). Record any unverified states.

## Workspace vignettes

[HikmaOrnament](../../../frontend/src/shared/brand/HikmaOrnament.vue) uses
a 1600ms opening sequence. The rosette grows eight petals in two staggered
groups. The palmette opens its outer and inner leaves before revealing the
central petal. The branch draws its stem, unfolds alternating leaves and opens
the bud. SVG path geometry, normalized stroke lengths and fill opacity change
together. Side flourishes trace outward. The final drawing matches the static
state. A fine pointer entering an open SVG triggers one 820ms flutter. Petals
rotate about their individual attachment points. The stem, side flourishes,
flower group and SVG viewport remain fixed. Motion off cancels the flutter.

The [application schedule](../../../frontend/src/shared/brand/bloom.ts) tracks
the header and the first page divider independently. Loading the overview
plays the header only. The first section with a divider plays its entrance
once, waiting for the header to finish if necessary. Later sections share that
first appearance. A direct load with both ornaments still staggers them.
The header repeats four minutes after workspace entry and the page divider
after five, regardless of which section first displayed it. Each then repeats
every 270 seconds.
A short guard separates overdue automatic runs. The application owns both clocks.
A route change only replaces the current divider. If a scheduled slot has no
divider, it is skipped without changing the next deadline. Navigating back does
not replay the entrance. Hiding the tab stops both clocks and
settles any active flowers. Returning starts fresh intervals without catch-up.
A repeat or flower change first folds the current drawing over up to 320ms.
Page entrance never waits for the header. Choice samples remain still and the
settings preview has no idle timer. «Повторить анимацию» replays the divider
and combined preview.

Disabling motion cancels animation frames and delayed starts, restores the
open drawing and disables replay. Reduced motion defaults to static until
explicit opt-in. Forced colors suppress the bloom. Compare all three designs
at full and enlarged scale in [Storybook](http://127.0.0.1:6006/?path=/story/foundations--blooms).
Use «Замедлить в 4 раза» for slow playback and «Без движения» for static review.

## Workspace navigation icons

[SpaceNavIcon](../../../frontend/src/pages/space/SpaceNavIcon.vue) draws the nine
workspace symbols inline, including «Дисциплины» and «Курсы». Both menus pass the section ID, `overview` or `settings`
as `name`, and the current motion setting as `motion`. The containing link owns
focus, navigation and the accessible name. The decorative SVG occupies a fixed
22px square and uses the link color with an editorial accent for the current,
hovered or keyboard-focused item.

Hover anywhere on a link with a hover-capable pointer or tab to it to move the
internal parts over one panel duration. Leaving the link reverses the transition
from its current position. There is no idle loop. The motion switch, reduced
motion and forced colors all suppress travel and stroke drawing. Touch navigation
needs no preliminary tap. Try all nine symbols in the
[section icon gallery](http://127.0.0.1:6006/?path=/story/foundations--space-icons).

## Loading regions

[HkLoadingRegion](../../../frontend/src/shared/ui/loading-region/HkLoadingRegion.vue)
reserves its layout immediately and fades in for one base duration. A mounted
placeholder stays for at least 360ms from its first appearance, including the entrance.
After both the minimum and the request have finished, the placeholder fades out
for one fast duration. The incoming slot fades in while the wrapper moves from its
measured height to the new height over one base duration. Keyboard focus inside the
result finishes this visual step immediately.

An uninterrupted wait uses one clock. A new request during the minimum cancels the
pending handoff. During exit it reverses the fade. A fresh request after the result
appears starts a fresh interval. Unmounting releases both the timer and animation.
Already available data renders immediately. Keep background refreshes, mutations,
navigation and session redirects independent of the display interval.

The motion switch, reduced motion and forced colors disable the fades, size animation,
leaf wave and skeleton pulse. The static placeholder keeps its minimum to prevent
flashes. The [skeleton story](http://127.0.0.1:6006/?path=/story/components--skeleton)
allows repeated start and finish actions.

## Forms and filter panels

HkAccordion and expandable filters transition the grid row between zero and its intrinsic height over
the panel duration. Opacity uses the base duration. The toggle updates immediately and
repeated toggles reverse from the current position. Collapsed controls retain their values.
The accordion chevron rotates with the panel, and collapsed content becomes inert immediately.
Course filters with a mobile disclosure stay visible on desktop unless compact mode is set.
Textarea height follows the measured content over the base duration. Both layout effects
respect the motion preference, reduced motion and forced colors.
