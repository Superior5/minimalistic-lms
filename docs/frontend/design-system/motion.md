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
focus and hover. Avoid bounce, large travel and decorative loops outside the
approved login backdrop exception below.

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

The login page alone permits an ambient brand backdrop driven by the approved
[HikmaBackdrop](../../../frontend/src/shared/brand/HikmaBackdrop.vue). Its seven-leaf
motif sways slowly with different phases (amplitudes up to about 3°), follows a fine
pointer within a small range (up to 7° and 14 px parallax), and quiets down while the
form has focus. The visible header switch `Движение фона` stops it immediately;
`prefers-reduced-motion: reduce` starts it static and pointer motion only returns after
an explicit opt-in. Pause the leaf animation when the document is hidden and keep the
backdrop aria-hidden, pointer-events none and outside text hit areas. No other
application screen enables this exception, and no decorative loop substitutes for
immediate action, focus, validation or loading feedback.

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
