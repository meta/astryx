---
schema_version: 1
template_version: 1
kind: architecture
id: architecture:theme-application
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-08-30
owners: [cixzhang, imdreamrunner]
applies_to:
  [
    packages/core/src/Popover/Popover.tsx,
    packages/core/src/theme/Theme.tsx,
    packages/core/src/theme/MediaTheme.tsx,
    packages/core/src/theme/MediaThemeSurface.tsx,
    packages/core/src/theme/useTheme.ts,
    packages/core/src/theme/themeRegistry.ts,
    packages/core/src/AppShell/AppShell.tsx,
    packages/core/src/Toast/useToast.tsx,
    packages/core/src/Toast/ToastViewport.tsx,
  ]
verified_by:
  [
    packages/core/src/theme/Theme.test.tsx,
    packages/core/src/theme/MediaTheme.dom.test.tsx,
    packages/core/src/theme/useTheme.test.tsx,
    packages/core/src/theme/themeRegistry.test.ts,
    packages/core/src/AppShell/AppShell.test.tsx,
    packages/core/src/Toast/useToast.test.tsx,
  ]
deciding_specs: [spec:AST-012/DEC-1, spec:AST-087/DEC-2, spec:AST-108/DEC-1]
---

# Theme application

<!-- review-applicability:v1 -->

```json
{
  "scope": "global",
  "triggers": {
    "theming": ["INV1", "INV2", "INV3", "INV7", "INV8", "INV9", "INV11"]
  }
}
```

This record defines how a compiled theme becomes active for a React tree and the
browser document.

## Purpose

People should see the same theme in normal content, nested theme regions,
portals, and non-CSS consumers. Mounting more than one provider must not create
duplicate styles or let one provider remove styles another provider still uses.

## System model

`Theme` receives a `DefinedTheme`, a color mode, and children. A theme that holds
function icon entries or slot functions is passed to `Theme` from client code.
Server code may resolve icons with such a theme; passing it as a prop from a
Server Component to a Client Component is unsupported.

- It registers the theme by name.
- For a theme that was not built ahead of time, it asks the web compiler for CSS
  and mounts that CSS in the document.
- For a built theme, it assumes the consumer loaded the stylesheet and does not
  compile or inject it again.
- It wraps children with the theme name and color mode.
- The root provider also writes the active theme name and explicit light/dark mode
  to `<html>`. Nested providers do not change `<html>`.

`useTheme` normally reads the nearest provider through React context.

When there is no provider context—such as content rendered into a separate React
root or a fallback viewport—it can follow only the root theme through one shared
fallback path:

1. The root `Theme` writes its theme name and explicit light/dark mode to
   `<html>`.
2. `useTheme` reads those attributes and shares one observer per document.
3. It looks up the theme object by name in the shared registry.
4. Every no-provider consumer reuses that path instead of creating its own
   observer.

A normal React portal keeps provider context and does not need this fallback.
The fallback cannot recover a nested provider for a separate React root. Content
that needs a nested theme must keep that provider context in the same React tree.

The fallback toast viewport is the one separate root that carries a provider
across. Each Theme publishes its current theme and mode as a store, and
`useToast` passes the nearest one to a toast that it shows into the fallback
viewport. The toast draws under that Theme and follows a change to its theme or
mode while the Theme is mounted. After the Theme unmounts, the toast keeps the
last theme and mode. A host page that rewrites `<html>` does not change its theme. A
toast shown with no Theme around its caller follows `<html>`. An in-place
`uniqueID` overwrite takes the new toast's Theme when both toasts have one;
between a toast with a Theme and one without, the card keeps drawing as it did:
under its first Theme, or following `<html>`. A Theme in `system` mode resolves
the toast's scheme against the page root.

`MediaTheme` marks a local surface as dark, light, automatically detected, or
off. Compiled theme CSS uses that marker to switch surface tokens while keeping
the parent theme's component rules.

`Theme` and `MediaTheme` each render a layer host as the sibling right after
their scope element, carrying that element's scope attributes and styles, so a
layer that leaves its position keeps that scope's tokens, inherited values, and
color scheme, and the content inside the scope keeps its children;
`architecture:layer-runtime` INV1 owns where a layer mounts. Gap: neither
renders a layer host (`architecture:layer-runtime` INV1 gap).

`AppShell` uses the same provider/root-fallback identity path to resolve named
mobile-navigation width points. The nearest Theme wins; without provider context
it follows the registered root theme, and without an active theme it uses the
standard width map.

## Boundaries and invariants

- **INV1 — The nearest provider wins.** Children read the closest Theme context
  and CSS scope. One exception: a theme's `reducedMotion: 'always'` also reaches
  every nested provider (`spec:AST-108` FR6).
- **INV2 — Only root providers change `<html>`.** Nested providers stay local
  and cannot change browser chrome or portal-wide theme identity. With several
  root providers, as in separate React roots, the one that applied last owns
  `<html>`, and when it unmounts the latest of the others to apply writes
  `<html>` again (`component:Theme` FR4, DEC-2). Copies of Core with
  the shared list keep one list of root providers per page; a root provider
  from a copy without it clears `<html>` when it unmounts.
- **INV3 — Detached consumers share one root-theme store.** A separate React
  root or fallback viewport reads root attributes and the theme registry through
  one internal store with one observer per document. A normal React portal keeps
  provider context. The fallback cannot recover a nested provider. One
  exception: a toast in the fallback toast viewport draws under the nearest
  Theme of the component that showed it, when one is present, and follows
  that Theme while it is mounted. An in-place `uniqueID` overwrite between a
  toast with a Theme and one without keeps the card's first drawing
  (`component:Toast` FR8).
- **INV4 — Built themes are not compiled again.** A theme marked as built uses its
  loaded stylesheet and skips runtime style generation and injection.
- **INV5 — Runtime styles are shared safely.** Multiple providers using the same
  unbuilt theme share one document-level style set. Styles are removed only when
  no mounted provider still needs them.
- **INV6 — Provider consumers observe the document only to resolve `system`.**
  `useTheme` under a provider reads its theme and mode from context. Shared
  document observers exist for no-provider consumers (the root's mode and theme
  name) and for consumers that resolve `system` under no forced Theme (the
  root's scheme, INV7), the root `system` Theme among them, which names the
  page's scheme on `<html>` when the page draws in one. Each exists only
  while at least one consumer uses it. A consumer under a Theme that forces `light` or
  `dark` creates none.
- **INV7 — System follows the scheme the page resolves, and so does any
  unknown mode.** `Theme`'s mode values and default are owned by
  `component:Theme`. `system` writes no forced mode to `<html>`, and its
  wrapper takes the scheme around it (`component:Theme` FR2). `useTheme()`
  resolves it the same way: to the one scheme the page draws in (a host
  that sets the root's `color-scheme` to `dark`, say, or, when the root names
  none, the page's `<meta name="color-scheme">`), to light when neither names
  one (the page then draws light), else to the platform's light/dark
  preference; under a Theme that forces `light` or `dark`, to the
  platform preference. Only a `system` consumer under no forced Theme reads
  the root: one shared observer, created for the first such consumer and
  disconnected after the last, watches the root's attributes, style and
  stylesheet changes in the head, and the preference query. Server rendering
  resolves the platform preference as before. Any other runtime value, such
  as a stale stored preference or an untyped caller's string, is treated as
  `system`. `useTheme().mode` is always the resolved `'light'` or `'dark'`,
  never `system` and never the raw value.
- **INV8 — Media surfaces do not replace the theme.** `MediaTheme` changes local
  surface tokens and optional surface-specific component rules. It keeps the
  active theme and does not remount children when switched off. Inside a dark
  or light media surface, the content roles take that side's content colour,
  `--color-on-dark` or `--color-on-light`: primary, secondary and accent text
  and icons, and the neutral and muted fills, which stay translucent so the
  surface shows through. This also holds where a theme sets one of those roles
  for the page: on its root, or in a component's rule for a part drawn on the
  surface, with no fill or a translucent one, such as a track. A part that
  paints its own opaque fill inside the surface keeps the content roles its
  theme sets for that fill, so a Butter blue Card keeps its dark ink; a role the
  theme leaves unset there takes the side's content colour, as primary text
  does today. A value the
  theme sets for the media surface itself wins, and a component rule's other
  properties apply inside the surface as outside it. Tooltip content follows
  `component:Tooltip` (DEC-1).

  INV8 gap: a media surface sets only primary text, primary icons and the accent
  fill from its side, so secondary and accent text and icons keep the page's
  values. On a brand-blue header (`rgb(24, 119, 242)`) in a dark surface, a
  secondary label reads at 1.58:1 in Neutral and 1.85:1 in Butter, and a link at
  3.75:1 and 3.59:1. A theme whose accent text or icon is one value, not a light
  and dark pair, keeps that value on both sides.
  INV8 gap: a theme's component rule that sets a content role keeps its page
  value inside a surface. Neutral sets the SegmentedControl item's secondary
  text, so an unselected segment on that header reads at 2.14:1.

- **INV9 — Application does not change compiled rules.** The provider may mount,
  share, and remove compiler output. It must not create different theme-to-CSS
  behavior from the build path.
- **INV10 — Named responsive consumers share Theme metadata.** AppShell resolves
  `sm`/`md`/`lg`/`xl`/`2xl` from the nearest active theme through the same root
  fallback as other no-provider consumers. Its mobile side is strictly below the
  point; equality belongs to the wider layout.
- **INV11 — Icon resolution agrees across server and client.** Server rendering
  and hydration resolve every icon and slot request to the same node for the
  active theme.

This record does not own theme authoring, token definitions, compiler output, or
which component parts are public theme targets.

## Change coupling

- A provider nesting change tests root, nested, portal, and cleanup behavior.
- A style-lifetime change tests two providers using the same theme and confirms
  that unmounting one does not break the other.
- A root-attribute change tests browser mode, portal reach, and no-provider hooks
  together.
- A `useTheme` fallback change tests provider and no-provider paths and confirms
  that provider consumers do not create document observers.
- A MediaTheme change tests dark, light, auto, off, fallback, and unchanged child
  identity.
- A change to runtime compilation belongs first in the shared compiler and is
  checked against the static build path.

## Owning code

- `Theme.tsx` owns provider scope, runtime style lifetime, and root document sync.
- `themeRegistry.ts` owns server-safe lookup by theme name.
- `useTheme.ts` owns provider access, the shared root fallback used by
  detached consumers, and the shared root-scheme observer that resolves
  `system` (INV7). Its observation and subscription logic stays single-owned;
  extracting another module is not part of this contract.
- `MediaTheme.tsx` owns choosing a local light/dark surface context, measuring the backdrop for `mode="auto"`; `MediaThemeSurface.tsx` applies a chosen side, and Toast renders it directly with the side it resolves for its card.
- `AppShell.tsx` consumes the nearest effective width map for mobile navigation.
- `architecture:theme-compilation` owns the CSS that Theme mounts.

## Deciding specs

- `spec:AST-012/DEC-1` owns the fixed width-point vocabulary AppShell consumes.
- `spec:AST-087/DEC-2` makes theme icon entries functions, so a theme holding
  them reaches `Theme` from client code.
- `spec:AST-108/DEC-1` lets a theme's `reducedMotion: 'always'` reach nested
  providers (INV1).

### DEC-1 — Content on a media surface takes the surface's content colour

**Reference:** `architecture:theme-application/DEC-1`
**Decider:** `<owner>`, `<date>`

A media surface sits on a backdrop the theme does not draw: a photo, a video, or
an app's coloured header. Secondary text, links and tracks that keep the page's
values can vanish there. For content drawn on the surface itself, the side's
content colour is the one colour the theme sets to read on that side, so every
content role there takes it, and the neutral and muted fills are drawn from it
while staying translucent. A part that paints its own opaque fill is not drawn
on the surface: the ink its theme sets for that fill is what reads on it, so it
keeps that ink. A theme keeps control through the values it sets for the media
surface (INV8). On a surface, secondary text no longer dims against primary
text, so a component that tells states apart by that dimming carries the
difference with another cue, such as a selected segment's fill, and placeholder
text that takes the secondary colour matches the typed value. Inside a part with
its own opaque fill, the roles its theme sets for that fill stay, and a role it
leaves unset takes the surface's content colour, as primary text already does.

Rejected: public on-surface roles (a secondary, accent and track colour for
each side), because they are new public tokens that INV10's naming grammar in
`architecture:theme-tokens` has no form for, and a theme that leaves one unset
keeps today's failure. Rejected: an on-tint prop on each component, because each
new component repeats the gap and a theme's single accent value stays wrong on
one side.

## Verification

| Invariant        | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Failure signal                                                                                                                                                                                                                                                                     |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| INV1, INV2, INV3 | `Theme.test.tsx` and portal/root fixtures; `useToast.test.tsx` "draws a toast shown from a Theme under that Theme, whatever `<html>` says", "follows a theme or mode change of its caller while the toast shows", "follows its Theme after the component that showed it unmounts", "draws an overwrite from a second Theme under that Theme" and "keeps focus in place when a toast from outside any Theme overwrites one from inside"                                                                                                                                                                                                                                                                                                                                              | A nested provider changes `<html>`, portal content cannot find the root theme, or a fallback toast leaves the Theme it was shown from                                                                                                                                              |
| INV4, INV5       | Runtime injection and cleanup tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | A built theme injects CSS, duplicate providers duplicate CSS, or one unmount removes shared styles                                                                                                                                                                                 |
| INV6             | `useTheme.test.tsx` "useTheme root-attribute observer lifecycle" and "system follows the page root": a consumer under a forced Theme creates no observer; no-provider consumers share the root's mode and name observers; `system` consumers under no forced Theme share one root-scheme observer, re-read on a head stylesheet change, a linked stylesheet's load and a link's attribute change; each observer disconnects after its last consumer; `Theme.test.tsx` "names the scheme the root provider draws in on `<html>` when its mode or the page decides it, and removes it on unmount", and "names the page scheme again when the reader changes their preference, on a root that follows it through a media query" for the re-read on a change of the reader's preference | A consumer under a forced Theme observes the DOM, a `system` consumer under no forced Theme misses a root scheme change, or an observer outlives its last consumer                                                                                                                 |
| INV7             | `useTheme.test.tsx` "modes outside light\|dark\|system": `"banana"` under a light and a dark platform preference, `"DARK"` and `""` under a light preference only; `useTheme.test.tsx` "system follows the page root": a root that names only dark, a root that names none (light), a forced Theme above that ignores it, the shared observer created once and disconnected after the last consumer; `ThemeColorScheme.a11y.chromium.spec.ts`: `useTheme().mode` under a host's dark root; `Theme.test.tsx` "removes data-theme from `<html>` for root provider in system mode".                                                                                                                                                                                                    | System mode resolves differently from the wrapper's CSS, `useTheme().mode` returns anything but `'light'` or `'dark'` (such as the raw unknown value), a root provider in `system` or an unknown mode writes a forced mode to `<html>`, or the observer outlives its last consumer |
| INV8             | `MediaTheme.dom.test.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Surface mode replaces the theme, loses parent component rules, or remounts children                                                                                                                                                                                                |
| INV8 content     | A dark and a light surface over a saturated and a pale backdrop in each first-party theme: secondary and accent text and icons, and a neutral fill, against the composited surface, plus a theme's own media value, a component rule on a part with no fill, and a Butter blue Card in a dark surface (13.23:1)                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | A content role drawn on the surface keeps the page's value, a theme's media value does not win, a neutral or muted fill is opaque, or a part's own opaque fill loses its theme's ink                                                                                               |
| INV9             | Runtime/build compiler comparison                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Provider-mounted CSS differs from built CSS for the same theme                                                                                                                                                                                                                     |
| INV10            | `AppShell.test.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | A named point ignores the nearest theme or treats equality as mobile                                                                                                                                                                                                               |
| INV11            | SSR and hydration icon fixtures                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | A server-rendered icon differs from the hydrated icon for the same theme                                                                                                                                                                                                           |
