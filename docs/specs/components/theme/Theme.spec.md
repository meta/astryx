---
schema_version: 3
template_version: 7
kind: component
id: component:Theme
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-11-01
owners: [cixzhang]
review_triggers: [public-api, behavior, theming]
verified_by:
  [
    packages/core/src/theme/Theme.test.tsx,
    packages/core/src/theme/__tests__/ThemeColorScheme.a11y.chromium.spec.ts,
  ]
modules: []
families: []
design_specs: []
architecture: [architecture:theme-application, architecture:theme-compilation]
contributing: []
system_specs: [spec:AST-108]
---

# Theme component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `Theme` with a required `theme` (a defined theme), `mode` (`light`, `dark`, `system`; default `system`), `isPageRoot` (default `true`), and `children`.                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Behavior                | Applies a theme and color mode to its subtree through a layout-neutral wrapper. The outermost Theme, unless `isPageRoot={false}`, also writes the theme, a forced mode, and the scheme it draws in to `<html>`.                                                                                                                                                                                                                                                                                                                                                                     |
| End-user impact         | Everything inside renders in the chosen theme and in light, dark, or the system's mode; browser chrome follows the root Theme, or, with several root Themes, the one that applied last.                                                                                                                                                                                                                                                                                                                                                                                             |
| Builder impact          | A `system` Theme takes the page root's scheme, so an app or host that sets the root's `color-scheme` in CSS decides it. A `<meta name="color-scheme">` alone loses to a theme's root rule (`spec:AST-066` FR16), so a host that sets its scheme only that way adds `:where(html:not([data-theme])) { color-scheme: light; }` to stay light. A Theme with `isPageRoot={false}` writes nothing to `<html>`, but a loaded two-mode theme still sets the page root's scheme (`spec:AST-066` FR16), so a host that sets no scheme of its own adds that same rule to keep its own scheme. |
| Compatibility/readiness | `isPageRoot` is additive: a Theme that does not set it behaves as before. FR2 is a visible, non-breaking correction, and FR1's body leading a visible, non-breaking change: a `system` Theme follows a host's dark or light root instead of the device, and inherited text takes the theme's body leading.                                                                                                                                                                                                                                                                          |
| Review checks           | Reject a wrapper that affects layout, a nested Theme that changes `<html>`, a `system` mode that writes a forced mode (except FR5's `isPageRoot={false}` Theme taking the page's one scheme), or a Theme with `isPageRoot={false}` that changes `<html>`.                                                                                                                                                                                                                                                                                                                           |
| Governing rules         | `architecture:theme-application` INV1–INV9; `architecture:theme-compilation`; `architecture:layer-runtime` INV1.                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

This table is a review projection; the body below is authoritative.

## Intent

Theme is the provider that applies one defined theme and a color mode to the
part of the tree it wraps. How providers nest, share runtime styles, and sync
the document is owned by `architecture:theme-application`; this record owns
what the component itself renders. Consumer usage lives in `Theme.doc.mjs`.

## Compatibility and migration

- Released default preserved: `yes`
- Compatibility class: one additive prop. `isPageRoot` defaults to `true`, the
  shipped behavior, so a Theme that does not set it behaves as before
  (`architecture:public-component-api`: a new behavior prop defaults to the
  shipped behavior). FR2 is a visible, non-breaking
  correction: a `system` Theme takes the page root's scheme, so a page whose
  root or host sets `color-scheme` to light or dark gets that scheme inside the
  Theme, and `useTheme()` reports it (`architecture:theme-application` INV7).
  FR1's body leading is a visible, non-breaking change: text inside a
  Theme that sets no line height of its own draws on the theme's body leading
  instead of the reset's 1.5 (DEC-1; `architecture:theme-compilation` INV20).
  FR1's own color values are a visible change: a value an app sets for a Core
  color token on the page root no longer reaches inside a Theme whose theme
  sets Core color tokens
- Controlled/uncontrolled behavior: `theme`, `mode` and `isPageRoot` are caller-owned
- Migration decision: none

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The wrapper element, its theme and mode attributes, and its color scheme
  (FR1, FR2).
- Providing the theme and mode to descendants (FR3).
- Whether an outermost Theme acts as the page's root and writes `<html>`
  (FR4, FR5).

**Does not own / non-goals**

- Provider nesting, root document sync, runtime style sharing and removal, and
  `system` resolution — owned by `architecture:theme-application`.
- The CSS a theme compiles to — owned by `architecture:theme-compilation`.
- Theme authoring and tokens — owned by their architecture records.

## Public concepts

| Concept   | Closed values or states   | Meaning                                                                                                                                         | Availability by variant/orientation/state                                    | Default  | Owner             | Stability | Invalid-value behavior                                                                                                                                                                                                                                                                                              |
| --------- | ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | -------- | ----------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mode      | `light`, `dark`, `system` | Forces a color mode or follows the system.                                                                                                      | Every Theme.                                                                 | `system` | `component:Theme` | Stable    | TypeScript rejects other values; at runtime any other value is treated as `system` (`architecture:theme-application` INV7).                                                                                                                                                                                         |
| Page root | `true`, `false`           | Whether an outermost Theme acts as the page's root: it writes `<html>` (FR4), or leaves `<html>` to the page and themes only its subtree (FR5). | Outermost Themes; a nested Theme is never the page's root, whatever it sets. | `true`   | `component:Theme` | Stable    | TypeScript rejects other values; at runtime, an unset value counts as `true` and any other falsy value as `false`.                                                                                                                                                                                                  |
| Theme     | A defined theme           | The theme the subtree renders in.                                                                                                               | Every Theme.                                                                 | Required | `component:Theme` | Stable    | TypeScript rejects other values. At runtime, any other value (a mode string such as `"light"`, a plain object, `null`) applies no theme of its own: the subtree keeps the theme around it, or Core's default tokens at the root, and no CSS is compiled from it. The server and the browser render the same markup. |

### Props

<!-- prettier-ignore -->
| Prop | Type | Default | The caller decides | Needs | Basis |
| --- | --- | --- | --- | --- | --- |
| `isPageRoot` | `boolean` | `true` | Whether an outermost Theme is the page's root and writes `<html>` (FR4), or leaves `<html>` to the page and themes only its subtree (FR5) | none | new pattern: DEC-3 (name and type: API conventions, boolean state `is<Name>`; a `true` default keeps the shipped behavior, as `architecture:public-component-api` asks of a new behavior prop) |

Not listed: `theme`, `mode` and `children`; the consumer docs stay the reference for them.

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Basis                    |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| FR1 | Theme renders one wrapper with `display: contents`, so it adds no layout box, carrying `data-astryx-theme` with the theme's name and the primary text color, body font, body text size (`--text-body-size`), and body leading (`--text-body-leading`), so text inside that only inherits its size and line height takes the theme's body size and body leading. A wrapper that applies a theme re-anchors `--focus-outline-color` to its accent. If the theme sets Core color tokens (own, via `extends` or an adaptation rule), it also re-declares Core's own color values in its mode, also where a build lowers `light-dark()`; the theme's values win. Gap: one that sets none keeps the surrounding mode there.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Current source and tests |
| FR2 | `mode="light"` or `"dark"` sets that `data-theme` and color scheme on the wrapper. `system` sets no `data-theme` and declares no color scheme, except on an outermost Theme with `isPageRoot={false}` (FR5), so the wrapper takes the scheme around it: the page root's (`light dark` from `reset.css`, the root rule a loaded theme writes (`spec:AST-066` FR16), or a scheme the host sets on the root in CSS; a `<meta name="color-scheme">` decides only when none of those sets one; with none, the page is light) or a system Theme's above it. Under a Theme that forces `light` or `dark`, a system Theme declares `light dark`, so it follows the reader's preference again. A nested Theme sets its own wrapper's mode. A Theme given any other value still writes it unchanged to its own wrapper's `data-theme`, though nothing reads that attribute, and takes its color scheme as `system` does.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Current source and tests |
| FR3 | Descendants read the theme and mode through Theme context; the nearest Theme wins (`architecture:theme-application` INV1).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Current source and tests |
| FR4 | The outermost Theme, unless it sets `isPageRoot={false}` (FR5), writes the theme name, any forced mode, and the scheme it draws in (its forced mode or, in `system`, the one scheme the page draws in as FR2 resolves it; none while the reader's preference decides) to `<html>`; a nested Theme never changes `<html>`. When several outermost Themes are mounted at once, as in separate React roots, the one that applied last owns `<html>`: a Theme applies when it mounts and again when its theme's name, mode, scheme or reduced motion changes. A `system` Theme's scheme is the one the page draws in (FR2), so when another root Theme's write to `<html>` changes that scheme, the `system` Theme applies again and owns `<html>`: while a `system` root Theme is mounted, a root Theme forced to `light` or `dark` whose write changes the page's scheme keeps its mode inside its own wrapper but not on `<html>` (OQ2). When the owner unmounts, the latest of the others to apply writes its values again; when another one unmounts, `<html>` does not change; the last one to unmount removes them. A root Theme from a copy of Core without the shared list of root Themes clears `<html>` when it unmounts (DEC-2; `architecture:theme-application` INV2, INV7).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Current source and tests |
| FR5 | An outermost Theme with `isPageRoot={false}` writes nothing to `<html>` and is not one of the page's root Themes (FR4): mounting and unmounting it leave `<html>`'s attributes, color scheme and text size as they were. It themes only its own subtree, and a Theme inside it is nested. It still keeps the reader's text size for its subtree: Core's shared text-size sync adds a private stylesheet of scale variables (and, in Safari, a hidden probe), which the page's own text does not read. In `system` mode, when the page root draws in one scheme, it takes that scheme as its own mode on its wrapper, as a Theme forced to it does (FR2), and follows the page when it changes; when the page draws in both, it follows the reader's preference. Either way it names no scheme on `<html>`, and, unless a host element around it sets its own `color-scheme` (which INV18 does not count), its colors, its theme's light and dark blocks and `useTheme()` agree (`architecture:theme-compilation` INV18). Limits: a `system` Theme nested inside it follows the reader's preference while it has taken a scheme, as under any forced Theme (FR2); at the first paint of a server-rendered page, before it mounts, it has taken none. A menu, tooltip or popover opened inside it stays inside its wrapper when Core moves the layer out of an inline ancestor such as a `span`, so the layer keeps the Theme's theme; a link, button, label or summary of the host page around the wrapper is still left, as for any layer, so a click in the layer never reaches that host control (`architecture:layer-runtime` INV1). Limit: inside such a host control, the layer leaves the wrapper and does not take the Theme's theme. On a nested Theme, `isPageRoot` changes nothing (DEC-3; `architecture:theme-application` INV2). | DEC-3                    |

### Allowed variation

- **AV1 — Theme.** Any defined theme, built or runtime.

### Representative states

| State                     | Required invariant                                                                             | Allowed variation |
| ------------------------- | ---------------------------------------------------------------------------------------------- | ----------------- |
| Root, system              | No `data-theme` on the wrapper; none on `<html>` while it is the root Theme that applied last. | Theme.            |
| Root, dark                | `data-theme="dark"` on the wrapper; on `<html>` while it is the root Theme that applied last.  | Theme.            |
| Nested                    | Own wrapper attributes; `<html>` unchanged.                                                    | Theme, mode.      |
| Root, not the page's root | Own wrapper attributes; `<html>` unchanged.                                                    | Theme, mode.      |

### Transformation and precedence order

- **ORD1 — Nearest provider.** The nearest Theme supplies context; only the
  outermost writes to `<html>`, unless it sets `isPageRoot={false}` (FR5).

### Performance and resources

- Runtime style generation and sharing follow `architecture:theme-application`
  INV4–INV5.

## Accessibility contract

- **AR1 — No semantics.** The wrapper adds no role, name, or focus target.

## Design relationships

| Anatomy or state | Design requirement                                    | Representation authority | Hierarchy role | Component contract |
| ---------------- | ----------------------------------------------------- | ------------------------ | -------------- | ------------------ |
| Wrapper          | Carries theme identity and mode without a layout box. | Current source           | Supporting     | FR1, FR2           |

Theme renders no themable part of its own, so no anatomy-theming map applies.

## Family and system relationships

- `architecture:theme-application` owns provider scope, root sync, style
  lifetime, and `system` resolution.
- `architecture:theme-compilation` owns the CSS Theme mounts.

## Verification map

| Contract | Verification                                                                                                                                                                                                                                               | Representative states                                                                                                                                                                            | Mutation or failure expectation                                                                                                                                                                                                                                                                                          | Audit section          |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------- |
| FR1      | `Theme.test.tsx` "sets data-astryx-theme on wrapper div", "gives text inside that only inherits its size the theme's body size" and "gives text inside that only inherits its line height the theme's body leading"                                        | any theme                                                                                                                                                                                        | A missing theme attribute fails.                                                                                                                                                                                                                                                                                         | `audit:Theme/behavior` |
| FR1      | `Theme.test.tsx` "re-anchors the focus color to the theme's accent on a wrapper that applies a theme" and "declares no focus color on a wrapper that applies no theme"; `ThemeNestedFocusRing.a11y.chromium.spec.ts` with the ListInput theme matrix story | light, dark, and light-in-dark panes; stylesheets as shipped and with `light-dark()` lowered; a theme that sets `--focus-outline-color`; a page-root focus color with no theme and under a theme | A ring that keeps another Theme's accent, a ring below 3:1 against its surface, a theme's own focus color that stops applying, or a page-root focus color that skips a region with no theme or overrides a themed one fails.                                                                                             | `audit:Theme/behavior` |
| FR1      | `Theme.test.tsx` own color value cases: a theme that sets Core color tokens, through `extends` or an adaptation rule, none, and no theme; `ThemeNestedColorValues.a11y.chromium.spec.ts` (ListInput, CodeTheme, Selector stories)                          | as shipped and lowered; a dark pane; a theme with no accent under a page with its own on-accent; a theme that sets no color token                                                                | Tooltip text below 4.5:1 or a ring below 3:1 in a dark pane, an accent and on-accent from different sources, a theme's own value that stops applying, or a theme with no color token losing the colors around it fails.                                                                                                  | `audit:Theme/behavior` |
| FR2, FR4 | `Theme.test.tsx` root and nested `data-theme`, `data-astryx-theme` and drawn-scheme tests; "keeps the document theme when the %s of two independent roots unmounts" (first and second)                                                                     | root light, dark, system; nested; unmount                                                                                                                                                        | Wrong mode attributes, or a nested Theme changing `<html>`, fails. An unmount that clears `<html>` while another root Theme is mounted, or that leaves the unmounted root's values on `<html>`, fails. Evidence gap: no test mounts a forced root Theme after a `system` one.                                            | `audit:Theme/behavior` |
| FR5      | Evidence gap: no test covers FR5.                                                                                                                                                                                                                          | root with `isPageRoot={false}`; in a block, under a host `span`, under a host link and under a host button                                                                                       | A Theme with `isPageRoot={false}` that changes `<html>`, a layer under a host `span` that lands outside its wrapper, or a layer under a host link or button that stays inside that control, or a `system` Theme on a page drawn in one scheme whose wrapper does not take it, fails.                                     | `audit:Theme/behavior` |
| Theme    | `Theme.test.tsx` "a theme value that is not a defined theme"                                                                                                                                                                                               | `"light"`, `"default"`, `"system"`, `{}`, `null`, `undefined`; root and nested; server render then hydration; a value that becomes a theme                                                       | A throw, a server and browser mismatch, CSS compiled from the value, or a nested Theme that drops the theme around it, fails.                                                                                                                                                                                            | `audit:Theme/behavior` |
| FR2      | `ThemeColorScheme.a11y.chromium.spec.ts` with the `Core/Themes/ColorScheme` story                                                                                                                                                                          | system root under a host's dark root; reader light; reader dark with `reset.css`, and without it on a root that names no scheme; system under forced light; system under system                  | A system Theme that declares its own scheme under a host's dark root (FR5's `isPageRoot={false}` Theme excepted), a root that stops following the reader with `reset.css`, a root without `reset.css` that turns dark for a dark reader, or a system Theme under forced light that stays light for a dark reader, fails. | `audit:Theme/behavior` |

Read from source, with no focused test yet:

- FR1: `display: contents`, the text color, and the body font.
- FR2: the wrapper's `data-theme` for a value outside the three.
- FR3: descendants reading the nearest Theme's context.

## Decision log

### DEC-1 — Text in a Theme follows the theme's line-height variable

**Reference:** `component:Theme/DEC-1`
**Decider:** `cixzhang`, `2026-12-04 05:46 PT`

> "Not 20px but the intention is to follow css cars" (that is, CSS variables).

Text inside a Theme that sets no line height of its own takes it from the
theme's body leading variable, `--text-body-leading`, never from a literal
value, so a theme that changes its leading moves that text with it (FR1;
`architecture:theme-compilation` INV20).

### DEC-2 — Several root Themes: the one that applied last owns `<html>`

**Reference:** `component:Theme/DEC-2`
**Decider:** `cixzhang`, `2026-12-30`

When separate React roots each mount an outermost Theme, the one that applied
last owns `<html>`. When it unmounts, the latest of the others to apply writes
`<html>` again, so `<html>` keeps a mounted root Theme's values, except after a
root Theme from a copy of Core without the shared list unmounts (FR4;
`architecture:theme-application` INV2).

### DEC-3 — A Theme that is not the page's root

**Reference:** `component:Theme/DEC-3`
**Decider:** pending

An app that embeds Astryx in a page it does not own sets `isPageRoot={false}`
on its outermost Theme. That Theme leaves `<html>` to the page, and the
layers opened inside it keep its theme, also when the app's view sits inside
a `span` of the host page; a host link or button around the view is still
left, so a click in a layer never reaches it. A loaded two-mode theme still
sets the page root's scheme (`spec:AST-066` FR16) (FR5;
`architecture:theme-application` INV2; `architecture:layer-runtime` INV1). A
Theme that does not set the prop behaves as before.

The closest existing inputs do not fit: `mode` decides the color mode, not
whether `<html>` is written; nesting inside another Theme leaves `<html>`
alone, but the host page has no Theme to nest in; and Core's own nesting mark
is not public. Two otherwise identical outermost Themes need different
outcomes: in an app that owns its page it writes `<html>`; in an app embedded in
a page it does not own it must leave `<html>` alone. Only the app knows which
it is, and the Theme cannot derive it, since a host page that is not Astryx
looks like any other page (`spec:AST-002` FR5).

## Open questions

- **OQ2 — Should a `system` root Theme take `<html>` back when another root
  Theme forces a mode?** (`human-design`) Today it does when the forced root's
  write changes the page's scheme (FR4); not decided.

## Content boundary

This file does not duplicate consumer prop tables or examples, theme
authoring, token definitions, or compiler output. It links to their owners.
