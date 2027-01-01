# Hikma UI · Design Foundations

F1 implements «Библиотека и Эссе» from the supplied Hikma-F1 package. Start
[local Storybook](../../../frontend/README.md#local-storybook). Each link opens a separate
Russian story. Switch themes in the toolbar and check the Accessibility panel.

## [Цвета](http://127.0.0.1:6006/?path=/story/foundations--colors)

[Global CSS](../../../frontend/src/app/global.css) imports Tailwind once. Storybook imports
that entry through [catalog.css](../../../frontend/stories/catalog.css), extending Tailwind
source discovery to the catalog only in preview. The application scans src and omits tests.
The preview has no application providers, routes or network client.

[colors.css](../../../frontend/src/shared/styles/colors.css) owns all palette values.
Keep raw --hk-ref-* values behind semantic --hk-* aliases. Use these aliases or
[inline Tailwind mappings](../../../frontend/src/shared/styles/tailwind.css).
The document defaults to paper. Set data-theme="paper" or data-theme="night" on html
or a local container to change colors and color-scheme together. The preview decorator
applies the selected global on each render. Both local palettes stay visible for comparison.
Login and the authenticated shell use the shared settings module: theme and motion are
saved separately from the auth token, theme defaults to paper, and motion follows
`prefers-reduced-motion` until the user overrides it. The document element receives the
selected theme; there is still no automatic switching.

Expand each contrast list to inspect 57 pairs calculated from computed CSS. Text needs
4.5:1 and meaningful outlines 3:1 before rounding. Use border-control on inputs,
border-subtle for decoration, text-editorial for small rubrics and brand-leaf for artwork.
The paper leaf against the page is about 4.34:1. Keep action and success roles separate.
Pair each status ink with its background and a visible label. Underline links.

## [Типографика](http://127.0.0.1:6006/?path=/story/foundations--typography)

[Font faces](../../../frontend/src/shared/styles/fonts.css) use Fontsource Variable 5.3.1,
normal Latin and Cyrillic WOFF2 subsets with swap and system fallbacks. Each package
ships SIL OFL 1.1. Preserve [copyright notices and terms](../../../frontend/public/font-licenses.txt)
with redistributed fonts. Recheck unicode ranges and licenses on upgrades.

| Family                  | Available weights | Use                                                     |
| ----------------------- | ----------------- | ------------------------------------------------------- |
| Lora Variable           | 400–700           | 500 editorial titles                                    |
| Golos Text Variable     | 400–900           | 400 prose and UI, 500 labels, tabular numbers in tables |
| JetBrains Mono Variable | 100–800           | 400/500 code, line numbers and technical values         |

Choose semantic HTML independently of [type classes](../../../frontend/src/shared/styles/typography.css).
At a 16px root, hk-display is 32–44px for material titles, hk-title 26–34px and
hk-section 20–24px for working views. Allow long headings to wrap. Use hk-reading
17–18px, hk-body 16px, hk-ui 15px, hk-label and hk-table 14px, hk-caption 13px
and hk-code 14px. Keep editable mobile text at least 1rem. Inspect Ё/ё, Й/й,
«кавычки», em dashes and mixed identifiers. Disable programming ligatures and check
!=, !==, =>, 0/O and 1/l. Use code-bg for inline code and listing-bg for editable and rendered lesson listings. Apply syntax roles on both surfaces and code-text on code-selection.
Allow local scrolling for long source lines.

## [Ритм и сетка](http://127.0.0.1:6006/?path=/story/foundations--rhythm)

[Foundations](../../../frontend/src/shared/styles/foundations.css) use a 4px rhythm
at standard zoom with 24–48px between sections. Keep related items closer together.
Use the fluid gutter and a 90rem maximum workspace, with reading limited to 68ch.
The reference grid has 4 columns, 8 from 48rem and 12 from 64rem. Table rows start at
48px and grow with content. Fixtures are fictional and independent of API contracts.

## [Контуры и состояния](http://127.0.0.1:6006/?path=/story/foundations--states)

Exercise Tab, Shift+Tab and Space. Keep a 2px focus ring with a 3px gap on the adjacent
surface. Show selection and errors explicitly. Native examples use minimum heights of
32/40/48px and a 44px touch target. Radii progress from 4px for small elements to 8px
controls, 12px panels and 16px dialogs. Reserve flyout shadows for floating content.

## [Бренд](http://127.0.0.1:6006/?path=/story/foundations--brand)

[HikmaLogo](../../../frontend/src/shared/brand/HikmaLogo.vue) renders the supplied
seven-leaf mark or the outlined wordmark with the horizontal prop. Set label for the
accessible name (default «Хикма») or pass an empty label beside equivalent text.
Use hk-trigger on a real link and hk-hover on its logo for pointer and keyboard animation.
The static SVG favicon uses the same mark and adapts its two fills to browser chrome.

Mount [HikmaLoader](../../../frontend/src/shared/brand/HikmaLoader.vue) only during
indeterminate work. Pass visible status text through label. Remove it immediately on
success or failure. Keep navigation independent of animation and show known progress separately.
Use [loading states](components.md#loading-states) for the list/detail skeleton rules:
skeletons mirror the final layout, while the animated logo loader supplies the visible
status and covers waits whose shape is unknown.
[HikmaBackdrop](../../../frontend/src/shared/brand/HikmaBackdrop.vue) is a decorative,
aria-hidden seven-leaf watermark for public page backgrounds. Keep it behind positioned
content, outside text hit areas; it enters once with the panel timing and stays static
when reduced motion is requested. The password-change page keeps this watermark.
Login uses the [shared illustrations](../../../frontend/src/shared/artwork/) instead.
At desktop widths a neutral 36px engraved strip separates the warm illustration from
the form. At 53rem and narrower the artwork sits above the form without a divider.
Selection is random on mount with no caption, manual navigation or timed rotation.

## [Движение](http://127.0.0.1:6006/?path=/story/foundations--motion)

Follow [Motion & Microinteractions](motion.md) for all components and acceptance checks.
[Leaf motion](../../../frontend/src/shared/brand/hikma-motion.css)
runs once for 720ms plus up to 190ms of stagger. Among brand components, only the busy indicator loops at
1960ms with 280ms offsets. Reduced motion keeps the artwork and status static and
sets transition durations to zero. The opt-in cover experiment below is isolated from brand motion.

F1.1 provides [15 reusable families](components.md) and separate interactive examples.
F2.1 adds `HkNote` as the 16th family for persistent informational blocks and status messages.
F5 adds `HkDatePicker` as the 17th family, composing the existing Reka UI Calendar
primitive with Hikma controls, Paper and Night tokens, Russian month and weekday labels,
keyboard navigation, focus return and touch targets. Its string model stays ISO
`YYYY-MM-DD` while the trigger displays `дд.мм.гггг`.

## F1.2 screen review

Run `npm run storybook` in frontend and choose Хикма / Экраны. Open the standalone
[student overview](http://127.0.0.1:6006/iframe.html?id=screens--student&viewMode=story),
[reading material](http://127.0.0.1:6006/iframe.html?id=screens--material&viewMode=story)
or [teacher group](http://127.0.0.1:6006/iframe.html?id=screens--group&viewMode=story)
at 100% zoom. Use the Storybook toolbar for Paper and Night in the manager.
For standalone Night previews append `&globals=theme:night` to the Canvas URL.
The [public catalog](https://hikma-storybook.opendeploy.ru/) provides additional visual context.
Use the local code and documentation to check the current revision.

The [stories](../../../frontend/stories/screens/) own the header, layouts and fictional December 18 examples.
Only these stories opt out of catalog spacing. Navigation, data and local actions are
experimental. Retain the visual direction and evaluate product workflows separately. Reload to reset the examples.

- Select a course to filter both lists. Follow Бинарный поиск to the lesson.
  The supplied Hikma-F1.2 archive contains the three original 800 × 500 SVGs
  and a Vue integration example. The local adapter namespaces each copy.
  The motion control offers interactive feedback (default), static artwork for captures
  and an opt-in ambient experiment with a visible pause switch. Reduced motion stops both effects.
- Use the lesson contents to jump to the annotated TypeScript example.
- Use the group row menu to edit a draft. The loading control shows skeletons.
  Enable fieldError and open a work item to see a required comment error.
  Saving updates only this story instance.

### SVG cover rules

The [original files](../../../frontend/src/shared/artwork/) and
[Vue adapter](../../../frontend/stories/screens/HikmaCover.vue) are checked in.
No external archive is needed. Keep the complete 8:5 viewBox and warm print palette in
both themes. Put the course title and topic outside the decorative, aria-hidden SVG.
In Storybook keep the course button as the focus target. Login artwork is decorative.

Only reviewed local SVG imports from the fixed map may reach v-html. Never inject markup
from application data. Namespace IDs, references and animation names per instance.
Run the [duplicate cover test](../../../frontend/tooling/covers.test.ts) after changes.
Use `motion:static` in story args for screenshots. Hover and focus drive the default
reaction. Offscreen covers return to a static frame. Ambient cycles belong only to
the explicit demo control. Keep the stop switch and reduced-motion behavior.

### Workspace ornaments

[Settings](../../../frontend/src/pages/space/SettingsPage.vue) is available from the
bottom of the desktop sidebar and the mobile menu in every workspace. Theme,
motion, border and vignette changes apply immediately. Each choice group uses
native radio buttons with a visible keyboard focus ring. The preview combines
the selected band and flower. All nine combinations are supported.

| Setting | Default | Other options |
| --- | --- | --- |
| Орнамент границ | Плетёнка (`braid`) | Ромбовая вязь (`diamonds`), Вьющийся побег (`vine`) |
| Виньетка | Розетка (`rosette`) | Пальметта (`palmette`), Ветка с бутоном (`bud`) |

[HikmaBand](../../../frontend/src/shared/brand/HikmaBand.vue) repeats the same
12px SVG strip horizontally beneath the header and vertically beside the desktop
sidebar. Each pattern has its own ID. Forced colors use plain shell borders.
[HikmaOrnament](../../../frontend/src/shared/brand/HikmaOrnament.vue) displays
a compact flower at the junction (`joint`) and a wider divider on calendar,
teachers and settings pages. Both components are decorative. Open flowers respond to hover when motion
is enabled. The choice samples use explicit `flower` and `still` props. See
[motion](motion.md#workspace-vignettes) for timing and cancellation.

Use `HikmaEmptyState` for an empty list with a title
and a short text slot. The temporary Lucide symbols for years, terms and teachers
are isolated in `HikmaIllustration`. Replace them there when the artwork is ready.
See Foundations → Разделители и иллюстрации in Storybook.
