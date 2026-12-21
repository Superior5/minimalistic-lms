# ADR-010: Application shell and shared appearance settings

Status: Accepted

## Context

After authentication the client needs a protected application frame, role-aware
navigation and a consistent place for account actions. The public home page must stay
available to every visitor, including authenticated users, and is intended to host
non-work activities such as games and puzzles later. The login page previously kept
theme and motion only for its own mount, so choices were lost on navigation. The word
"Пространство" should not label the work area in the interface.

## Decision

Use `/space` as the technical route prefix for the authenticated shell without
claiming "Пространство" as a product label. The shell lives in `pages/space` with
header and desktop sidebar, a mobile dialog navigation, a skip link and role-filtered
planned sections. Planned sections are marked "Скоро" and open clear placeholder
pages until F4–F6.2 implement their workflows. F3 exposes the union of sections allowed
by the user's roles; explicit workspace selection and workspace routes belong to F3.1.

The public home `/` remains accessible to anonymous and authenticated users. An
authenticated visitor gets a "Перейти к работе" action to `/space` instead of an
automatic redirect. Games and puzzles on the public home are deferred to a separate
future feature.

Add a `modules/settings` Pinia state and controller for theme and motion. Store
`hikma.theme` and `hikma.motion` in localStorage separately from `hikma.accessToken`
so logout keeps appearance preferences. Apply the theme to
`document.documentElement.dataset.theme`; default to paper. Motion follows the system
`prefers-reduced-motion` preference until the user explicitly overrides it. Login and
the shell use the same settings, and storage events synchronize tabs.

Protected routes carry `meta.requiresAuth` and optional `meta.roles`. Anonymous access
redirects to `/login` with a validated `/space` redirect; authenticated login visits
redirect to the safe requested section or `/space`; role-forbidden sections redirect to
the overview with a notice; temporary-password sessions remain confined to
`/change-password`. The session watcher owns post-login navigation, preserving the
existing login exit transition.

## Consequences

F3 users can reach a stable shell and understand upcoming sections, while F3.1 expands
navigation and adds explicit workspaces. The public home remains a separate place for
future non-work content. Appearance preferences persist across reloads, navigation and
logout without sharing storage with authentication. New sections must declare roles and
use the existing settings/session services rather than creating parallel state.
