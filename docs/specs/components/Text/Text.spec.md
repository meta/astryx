---
schema_version: 3
template_version: 7
kind: component
id: component:Text
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-27
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    .github/visual-baseline/manifest.json,
    packages/core/src/Text/Text.test.tsx,
    packages/core/src/Text/useTruncation.test.tsx,
    packages/core/src/Text/cutTextOnKeyboardFocus.exports.test.ts,
    packages/core/src/Text/__tests__/TextReflow.a11y.chromium.spec.ts,
    packages/core/src/Text/__tests__/TextTruncationPadding.a11y.browser.spec.ts,
    packages/core/src/Text/__tests__/TextAudit.a11y.chromium.spec.ts,
    scripts/text-overflow-wrap-anywhere.test.mjs,
    packages/core/src/theme/themingTargets.test.ts,
    apps/storybook/stories/Text.stories.tsx,
  ]
modules: []
families: []
design_specs: []
architecture:
  [architecture:component-theming-surface, architecture:public-component-api]
contributing: []
system_specs: [spec:AST-009]
---

# Text component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | A polymorphic text element with a semantic `type`, optional `size`, `color`, and `weight` overrides, an `as` element choice, and the text layout controls documented in `Text.doc.mjs`.                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Behavior                | `type` sets size, weight, and default color from the theme; theme-added types and colors fall back to the body and primary baselines; truncated text offers its full content in a Tooltip.                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| End-user impact         | Readers get consistent type across the product; clamped text keeps its full content available on hover and in the DOM.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Builder impact          | A long unbroken token in non-truncated Text wraps. Inside a flex row, the flex child needs `min-width: 0` for the wrap to apply, and a caller's own container that sets `overflow-wrap: anywhere` does not reach Text's text; Core's `anywhere` containers pass their wrap to it. The truncation Tooltip mounts on the first hover, completed tap or focus (AR2).                                                                                                                                                                                                                                                                                     |
| Compatibility/readiness | Released behavior recorded as current, with one styling output change and one DOM change: non-truncated Text sets `overflow-wrap` (`break-word`, or `anywhere` inside Core's `anywhere` containers). The truncation Tooltip mounts on the first hover, completed tap or focus, so until then a clamped Text has no tooltip layer, and it never adds `aria-describedby` (AR2). No prop change. One default change: with `maxLines={1}`, `wordBreak` defaults to `break-word` instead of `break-all` (FR4), a nonbreaking typography default; `wordBreak="break-all"` keeps the old split. One implementation gap is listed under Current-state impact. |
| Review checks           | Reject a theme-added type or color that renders unstyled, a native `title` beside the truncation Tooltip, or measurement when the tooltip is off.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Governing rules         | `architecture:component-theming-surface/INV6,INV14`; `architecture:public-component-api/INV5,INV6,INV8`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |

This table is a review projection; the body below is authoritative.

## Intent

Text renders themed body copy, labels, captions, and display text. It owns the
mapping from a semantic type to theme typography, the element it renders, and
the truncation behavior of that element. Heading is documented beside Text in
`Text.doc.mjs` but is a separate component with its own record.

## Compatibility and migration

- Released default preserved: `no`: with `maxLines={1}`, `wordBreak` defaults
  to `break-word` instead of `break-all` (FR4)
- Compatibility class: one styling output change, one DOM change and one
  nonbreaking typography default change, with no public prop change. With
  `maxLines={1}`, `wordBreak` defaults to `break-word` instead of `break-all`,
  and `wordBreak="break-all"` keeps the old split (FR4). Non-truncated Text sets `overflow-wrap`
  (`break-word`, or `anywhere` inside Core's `anywhere` containers), so a long
  unbroken token wraps (FR3). The truncation Tooltip mounts on the first
  hover, completed tap or focus (AR2): before that, a clamped Text has no closed
  tooltip layer, and the tooltip never adds a description
- Controlled/uncontrolled behavior: not applicable
- Migration decision: none

Consumer migration instructions belong in consumer docs and release notes.

## Current-state impact

- **Truncation tooltip not reachable by keyboard (FR4).** A truncated Text
  is not focusable, so Tooltip attaches no focus trigger and sighted keyboard
  users cannot reveal the clipped text, where WCAG 2.2 2.1.1 expects
  functionality to be keyboard operable. The full text stays in the DOM for
  assistive technology.

## Ownership boundary

**Owns**

- The polymorphic text element and its `text` theming target.
- Type-based size, weight, and default color; size, color, and weight
  overrides; and the text layout controls on that element.
- Measuring truncation and deciding when to compose the truncation Tooltip,
  an internal tooltip that adds no description (AR2).
- The internal hook that shows a component's cut text in an undescribed
  tooltip on keyboard focus (`useCutTextOnKeyboardFocus` in
  `Text/cutTextOnKeyboardFocus.tsx`, with its measurement and tooltip in
  `Text/cutText.tsx`, which loads with the page and measures only at
  keyboard focus; implementation gap: the code loads that module after the
  first paint), which `component:Button` FR18 and
  `component:TableHeaderCell` FR2 use. It is not part of the package's public
  exports.
- The clamp it provides to its content. A Link inside a clamped Text lays out
  inline so the clamp truncates it, and keeps its visible focus ring as an
  inset ring (`component:Link` FR6); Text provides that clamp through an
  internal context. Block-level content, such as a Link that composes a
  stack, is not supported inside a clamped Text, because it breaks the clamp.

**Does not own / non-goals**

- Heading, its `h1`–`h6` element, and its `heading` target — owned by
  `component:Heading`. The `heading` target and Heading anatomy listed in
  `Text.doc.mjs` belong to that record.
- The truncation tooltip surface, layer, and `tooltip` target — owned by
  Tooltip.
- Typography token values — owned by the active theme.
- Text content — owned by the caller.

## Public concepts

| Concept         | Closed values or states                                                                                           | Meaning                                                                                                               | Availability by variant/orientation/state | Default                                                               | Owner            | Stability | Invalid-value behavior                                                            |
| --------------- | ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | --------------------------------------------------------------------- | ---------------- | --------- | --------------------------------------------------------------------------------- |
| Type            | `body`, `large`, `label`, `supporting`, `code`, `display-1`, `display-2`, `display-3`, `inherit`; theme additions | Selects size, weight, line height, and default color.                                                                 | Always                                    | `body`                                                                | `component:Text` | Stable    | A theme-added type is reflected on `text` and renders with body baseline styles.  |
| Color           | built-in text colors; theme additions                                                                             | Text color.                                                                                                           | Always                                    | `secondary` for `supporting`, `inherit` for `inherit`, else `primary` | `component:Text` | Stable    | A theme-added color is reflected on `text` and renders with the primary baseline. |
| Element         | `span`, `p`, `div`, `label`, `h1`, `h2`, `h3`                                                                     | The rendered element.                                                                                                 | Always                                    | `span`                                                                | `component:Text` | Stable    | TypeScript rejects other values.                                                  |
| Truncation      | `maxLines` 0 (none), 1, or more; tooltip on, off, or at a placement                                               | Clamps lines and offers the full text in a Tooltip.                                                                   | Always                                    | 0; tooltip on                                                         | `component:Text` | Stable    | —                                                                                 |
| Truncation hook | `useTruncation` options: `maxLines`, and `isExpanded` true or false                                               | `isExpanded`: pass true while the text is shown in full; the hook keeps reporting whether it is cut off when clamped. | Always                                    | `isExpanded` false                                                    | `component:Text` | Stable    | —                                                                                 |

### Contract block

This record's contract, in the vocabulary of `architecture:component-contracts`. `pnpm check:contracts` validates it.

```astryx
component: Text
cites: [FR1, FR2, FR4, AR2, AR1, AV2, FR3, FR5, ORD3, PR1, PR2]
outcome:
  role: generic
  name: unnamed
  reachable: never
  sequential: read-then-actions
parts:
  root: {}
  text: {}
  heading: {}
  truncation tooltip: {}
props:
  type:
    type: open-enum[body,large,label,supporting,code,display-1,display-2,display-3,inherit]
    default: body
    doc: Semantic text type.
  children: {type: content, required: true, doc: Text content.}
  size:
    type: named(TextSize:enum[4xs,3xs,2xs,xsm,sm,base,lg,xl,2xl,3xl,4xl])
    doc: Explicit font size override.
  color:
    type: open-enum[primary,secondary,disabled,placeholder,accent,inherit]
    doc: Text color.
  weight:
    type: named(TextWeight:enum[normal,medium,semibold,bold])
    doc: Font weight override.
  display:
    type: named(TextDisplay:enum[inline,block])
    class: web
    default: inline
    doc: Display type.
  maxLines: {type: integer, default: 0, doc: Maximum lines before truncation.}
  hasTruncateTooltip:
    type: union[boolean,enum[above,below,start,end]]
    class: web
    default: true
    doc: Controls tooltip behavior for truncated text.
  wordBreak:
    type: named(WordBreak:enum[break-word,break-all])
    class: web
    doc: Word break behavior when truncating.
  textWrap:
    type: named(TextWrap:enum[wrap,nowrap,balance,pretty])
    class: web
    doc: Text wrapping behavior.
  justify:
    type: named(TextJustify:enum[start,center,end])
    default: start
    doc: Text alignment (justification).
  hasCapsize:
    type: boolean
    class: web
    default: false
    doc: Enable optical alignment using text-box-trim.
  hasStrikethrough:
    type: boolean
    default: false
    doc: Apply strikethrough text decoration.
  hasTabularNumbers:
    type: boolean
    default: false
    doc: Use tabular (monospace) numbers for aligned numeric data.
uses:
  truncation-tip:
    part: truncation tooltip
    bind: {enabled: prop.hasTruncateTooltip}
```

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Basis                                                                      |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| FR1 | Text renders one element chosen by `as` (default `span`) carrying the `text` target, which reflects `type`, `size`, and the resolved `color`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Current source and tests                                                   |
| FR2 | A built-in `type` applies its size, line height, and default weight; a theme-added type applies the body baseline. `size` overrides the type's size while keeping its other properties; `weight` overrides the type's default weight. The resolved color is `color`, else the type's default; a theme-added color applies the primary baseline.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Current source and tests                                                   |
| FR3 | `hasCapsize` renders `block` and trims to cap height; otherwise `maxLines` above 1 renders the line-clamp box, `maxLines={1}` renders `block`, and otherwise `display` (default `inline`) applies. `justify` uses logical values; `start`, the default, sets no alignment, so the element follows its container's. `textWrap`, `hasStrikethrough`, and `hasTabularNumbers` apply their text treatments. Without truncation, a token longer than its line wraps, so in ordinary flow the text does not force horizontal scrolling at 320 CSS px (`spec:AST-020` FR1, WCAG 2.2 1.4.10 Reflow). The element's `overflow-wrap` is `break-word`, which keeps min-content, so tables and auto-sized columns lay out ordinary words unchanged (DEC-1); inside a Core container that wraps its content with `anywhere` (CommandPaletteEmpty, Toast, FieldStatus, Banner), it is `anywhere`, as the container's own text is. A flex child needs `min-width: 0` from its container, and a caller's own container that sets `overflow-wrap: anywhere` does not reach the element's text. | Current source and tests                                                   |
| FR4 | `maxLines={1}` clips one line with an ellipsis; a larger value clamps to that many lines unless `hasCapsize` is set, whose `block` display removes the clamp. With truncation, `wordBreak` defaults to `break-word` for both one line and multiple lines; callers can pass `break-all` when splitting inside words is intentional. When the text is measured as truncated and `hasTruncateTooltip` is not `false`, a Tooltip anchored to the element, loaded with the page (implementation gap: main loads it on demand, once text is truncated, or after the first paint), shows the full text at the given placement (default `above`), and Text adds no native `title`. `hasTruncateTooltip={false}` takes no measurement. A truncation tooltip can be opened from the keyboard (WCAG 2.2 2.1.1). Implementation gap: the tooltip opens on hover and touch only, because the element is not focusable (Current-state impact). Truncation re-measures when the content changes without a resize.                                                                            | Current source and tests; `architecture:component-import-boundaries` DEC-6 |
| FR5 | `ref` reaches the element. Supported DOM, ARIA, data, and event props reach it; `xstyle`, `className`, and `style` merge in that order after component styles, with the line clamp applied after `style`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Current source and tests                                                   |

### Allowed variation

- **AV1 — Theme paint.** A theme may restyle `text` per `type`, `size`, and
  `color`, and define added types and colors, without changing the element.
- **AV2 — Element.** Callers choose any supported `as` element.

### Representative states

| State                   | Required invariant                                                                                          | Allowed variation |
| ----------------------- | ----------------------------------------------------------------------------------------------------------- | ----------------- |
| Default                 | `span` with body type and primary color.                                                                    | Content.          |
| Supporting              | Supporting type with secondary color.                                                                       | Color override.   |
| Theme-added type        | Body baseline; `data-type` names the added type.                                                            | Theme paint.      |
| Truncated with tooltip  | Clamped element anchors one Tooltip, mounted on the first hover, completed tap or focus; no native `title`. | Placement.        |
| Truncation, tooltip off | Clamped element; no measurement; no Tooltip.                                                                | —                 |

### Transformation and precedence order

- **ORD1 — Color.** `color` → type default → `primary`; a theme-added value
  styles from the primary baseline.
- **ORD2 — Size and weight.** `size` and `weight` → type values → body baseline
  for a theme-added type.
- **ORD3 — Display.** `hasCapsize` (`block`) → `maxLines` above 1 (line-clamp
  box) → `maxLines={1}` (`block`) → `display` prop.

### Performance and resources

- **PR1 — Measured only when needed.** Truncation is measured only when
  `maxLines` is positive and the tooltip is enabled; re-measuring follows size
  and content changes without a per-element observer, and text that measures
  on interest (a Table's default cells, `component:Table` FR2) measures at each
  hover, completed tap or focus; the Tooltip module loads with the page
  (`architecture:component-import-boundaries` INV11, DEC-6), and
  the Tooltip itself mounts only on the first hover, completed tap or focus, so
  until that first interaction a page of clamped text mounts no closed tooltip
  layers. Implementation gap: `Text/TruncationTooltip.tsx` loads the
  Tooltip module on demand: once text is truncated, and after
  the first paint for text that measures on interest.
- **PR2 — The truncation measurement is private.** `useTruncation` keeps its
  line-centre and frame checks in its own module: no shared engine reads
  clamped lines, and `useOverflow` collapses the items that do not fit into a
  count across its rows (`architecture:react-component-runtime` INV19).

## Accessibility contract

- **AR1 — Caller-chosen semantics.** Text adds no role; its semantics are those
  of the `as` element. Heading semantics for section titles come from
  `component:Heading`.
- **AR2 — Truncated text.** The full text stays in the element's DOM; the
  truncation Tooltip is the only tooltip, and it adds no description: its
  text is already the element's own content, so a screen reader reads it
  once. The Tooltip mounts on the first hover, completed tap or focus on the
  clamped element, and that interaction opens it as it would once
  mounted, by Tooltip's own rules (Tooltip FR3–FR5).
  Only a keyboard focus counts as focus interest for mounting the tooltip
  (`:focus-visible`, not a touch or pen press's own focus); a tap counts and
  opens it, including a tap that focuses a focusable child, except a tap on a
  text-entry control, which only focuses it (Tooltip FR5).

## Design relationships

| Anatomy or state   | Design requirement                           | Representation authority | Hierarchy role | Component contract |
| ------------------ | -------------------------------------------- | ------------------------ | -------------- | ------------------ |
| Text               | Caller content in themed typography.         | Current source and docs  | Prominent      | FR1–FR3, AR1       |
| Heading            | A separate component documented beside Text. | `component:Heading`      | Prominent      | —                  |
| Truncation tooltip | The full text when the element is clamped.   | Tooltip                  | Supporting     | FR4, AR2           |

Theming: the element is the single `text` target. `Text.doc.mjs` also lists the
`heading` target and Heading anatomy, which `component:Heading` owns, so this
record declares no anatomy-theming block rather than assign `heading` to Text.

## Family and system relationships

- `component:Heading` shares Text's type styles and truncation mechanism and
  owns its own element, target, and accessibility.
- `architecture:component-theming-surface` sets the rules the `text` target
  follows (INV6) and the safe baseline for theme-added types and colors
  (INV14).
- `architecture:public-component-api` owns ref, passthrough, and styling-input
  rules; FR5 applies them.

## Verification map

| Contract                 | Verification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Representative states                                                                                                                     | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Audit section         |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| FR1, AR1                 | `Text.test.tsx` element, target, reflection, and no-role tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Default `span`; `p`, `div`, `label`                                                                                                       | A wrong element, a lost `text` class, a lost `data-type`, `data-size`, or `data-color` reflection, a role that Text adds, or a `p` that is not a paragraph, fails. Gap: no accessibility-tree check proves the element's role (`spec:AST-009` FR3).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `audit:Text/behavior` |
| FR2                      | `Text.test.tsx` theme-added type and color tests; `TextAudit.a11y.chromium.spec.ts` paint, in the Neutral theme, of each scaled type, each color but `inherit`, and each weight and of the overrides in light, and of the types, colors, and overrides again in dark; stable visual baseline `core-text--body`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Theme-added type and color; built-in color; body default                                                                                  | A theme-added type or color losing its reflection, a theme-added type that does not take body's size, line height, and weight, a theme-added color losing its primary baseline, a built-in type whose painted size, line height, weight, or default color is not its theme value, or a `size`, `weight`, or `color` override that does not paint, fails; a changed body scale or color comes back changed for review. Gap: no browser case checks that the `inherit` type takes its parent's size, line height, weight, and color, or that the `inherit` color takes its parent's color.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `audit:Text/theming`  |
| FR3                      | `Text.stories.tsx`; `TextAudit.a11y.chromium.spec.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Display, cap-height trim, wrap, strikethrough, tabular numbers                                                                            | A default that is not `inline`, a `display="block"` that is not block, a cap-height trim that does not remove a three-line clamp, `center` alignment that is not centered, `end` alignment that does not sit at the end edge in both directions, a `start` default that does not follow its parent's alignment, or a strikethrough, tabular-number, or `balance` treatment that does not paint, fails.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `audit:Text/behavior` |
| FR3 (reflow)             | `Text.test.tsx` long unbroken tokens; `TextReflow.a11y.chromium.spec.ts`; `scripts/text-overflow-wrap-anywhere.test.mjs`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | A long unbroken token, inline and block, untruncated and single-line truncated, at 320 CSS px; Text inside CommandPaletteEmpty and Banner | A token that does not wrap in untruncated text, a page that scrolls sideways at 320 px, single-line truncation that no longer clips on one line, Text inside CommandPaletteEmpty or Banner that loses the container's `anywhere` wrap or crosses an inline edge, or a Core style that sets `overflow-wrap: anywhere` without passing it to Text, fails.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `audit:Text/a11y`     |
| FR4, AR2, PR1            | `Text.test.tsx` native-title and truncation-measurement tests; `useTruncation.test.tsx`; `TextAudit.a11y.chromium.spec.ts` clamp and tooltip cases                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Truncated with tooltip; tooltip off; content change                                                                                       | A native `title`, measuring with the tooltip off, not measuring with it on, or a missed re-measure fails. The `Text.test.tsx` long-token tests pin the one-line `wordBreak` default and the `break-all` opt-in. A one-line clamp without an ellipsis on one line, a three-line clamp whose box is not three lines tall, a clamp whose `wordBreak` is not `break-word`, a tooltip that does not show the full text above or below the element as asked, a hover or tap that opens no tooltip on clipped text, or a tooltip with `hasTruncateTooltip={false}`, fails. Known limit: a multi-line clamp measures by line centres in an untransformed frame. Under a transform the check may keep the content-height answer (padding counts), except that a turn it cannot detect (an `offset-rotate`, or a turn inside a closed shadow root) still uses line centres and can hide the tooltip of clipped text; a 3D `translate` property is read as flat; and an ancestor scaled below 1 can hide the tooltip of text that only just overflows. A clamp box that an outside height cap makes shorter than its lines (such as a fixed-height flex column) can cut part of a line and still measure as not clipped, so it opens no tooltip. `TextTruncationPadding.a11y.browser.spec.ts` covers the fit and overflow stories. The Lab `LineClamp` and Lightbox's caption toggle measure through the same hook and have no test of their own here. | `audit:Text/a11y`     |
| AR2 (tooltip mount), PR1 | `Text.test.tsx` "the truncation tooltip mounts on the first interaction" cases: no tooltip layer or description before any interaction; the first hover mounts it and opens it after the hover delay, and neither that hover nor a later keyboard focus adds a description; a pointer that leaves first opens nothing; the tap that mounts it opens it and a tap outside closes it; a touch that becomes a scroll mounts nothing; keyboard focus inside the clamped element mounts it; a tap on a focusable child that focuses it first still opens the Tooltip, a tap on a text field only focuses it, before and after the Tooltip mounts, and a keyboard Tab to a text field mounts it; a caller's `preventDefault` does not stop the mount. Real-browser mount count on the `ManyTruncatedRows` story (500 rows: no tooltip layers at load) | Truncated before and after the first hover, tap, or focus                                                                                 | A tooltip layer before the first interaction, a tooltip description at any time, or a first hover, tap or focus that does not open the Tooltip by its own rules, fails. Gap: no accessibility-tree check of the description (`spec:AST-009` FR3).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `audit:Text/a11y`     |
| FR5                      | `Text.test.tsx` ref, passthrough, and styling-input tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Rerender; `data-testid`                                                                                                                   | A detached ref, a lost test id, `id`, `dir`, `aria-label`, or click handler, a caller `className` or `style` that replaces the component's own, or a caller `WebkitLineClamp` that wins over `maxLines`, fails. Gap: no test covers the `xstyle` order.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `audit:Text/behavior` |

## Decision log

### DEC-1 — Untruncated Text keeps `break-word` by default

**Reference:** `component:Text/DEC-1`
**Decider:** cixzhang, 2026-12-09

A long word in a table or an auto-sized column keeps its own width, so the column lays out ordinary words whole rather than breaking them midway. The owner chose this over `anywhere` as the default: "oh I guess it does look bad on tables" and "okay you can use the var for now". Rejected: `anywhere` as the default, because a column of text in a track sized to its content then narrows to a few characters a line.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
