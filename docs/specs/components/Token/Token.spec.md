---
schema_version: 3
template_version: 7
kind: component
id: component:Token
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-24
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    packages/core/src/Token/Token.test.tsx,
    packages/core/src/hooks/nestedTouchPress.adopters.test.tsx,
    packages/core/src/Token/__tests__/TokenRemoveTarget.a11y.chromium.spec.ts,
    packages/core/src/theme/themingTargets.test.ts,
    packages/core/src/theme/extensibleAxes.test.ts,
    apps/storybook/stories/Token.stories.tsx,
  ]
modules: []
families: [family:navigation-destinations]
design_specs: []
architecture:
  [
    architecture:component-theming-surface,
    architecture:interaction-modality,
    architecture:public-component-api,
    architecture:public-component-api/INV5,
  ]
contributing: []
system_specs:
  [
    spec:AST-005,
    spec:AST-009,
    spec:AST-085,
    spec:AST-085/FR1,
    spec:AST-085/FR2,
    spec:AST-085/FR5,
  ]
---

# Token component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                      |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | An inline chip with a required string `label`, `size`, theme-extensible `color`, optional `icon` and `endContent`, and optional `onClick`, `href`, and `onRemove` interactions.                               |
| Behavior                | `href` renders a link, `onClick` (or an enclosing trigger context) renders a container whose inner button wraps the label, and `onRemove` adds a separate remove button beside, never inside, them.           |
| End-user impact         | Pointer users can activate the whole chip; keyboard and screen-reader users reach the chip's action and its remove action as separate, named controls.                                                        |
| Builder impact          | A cut token outside another control gets a full-label tooltip (on focus where it has a stop, on hover if enabled), a cut enabled static one a tab stop, and a clickable Label an ellipsis; no API change.     |
| Compatibility/readiness | No API or default change. AR8 adds a full-label tooltip to a cut token outside another control (focus where it has a stop; hover if enabled), and a stop to a cut enabled static one. Four gaps are listed.   |
| Review checks           | Reject a remove button nested in the link or the inner button, a remove target smaller than 24 by 24 CSS pixels, a native `disabled` attribute, or a token that navigates around the shared destination rule. |
| Governing rules         | `family:navigation-destinations`; `spec:AST-005`; `spec:AST-085/FR1,FR2,FR5`; `architecture:public-component-api/INV5,INV6,INV8`; `architecture:component-theming-surface/INV6,INV14`.                        |

This table is a review projection; the body below is authoritative.

## Intent

Token represents one discrete piece of associated data — a tag, a filter, a
selected recipient — as a compact inline chip. It owns the chip's geometry and
tones, the choice of a static, clickable, or link structure, and the remove
action beside the chip's own action.

## Compatibility and migration

- Released default preserved: `no`. A cut token that is not inside another
  control shows its full Label in a tooltip on keyboard focus wherever it has a
  focus stop, and on a pointer hover while it is enabled; a cut enabled static
  one is a tab stop (`tabindex="0"`) (AR8)
- Compatibility class: no public prop or default change. The DOM and styling
  output change: a plain-text label with no right-to-left letter gets
  `dir="ltr"`, and the label isolates its text (`unicode-bidi: isolate`); a cut
  static token that is enabled and not inside another control gains
  `tabindex="0"`; and a
  clickable or link-and-remove Label
  ends in an ellipsis (FR7)
- Controlled/uncontrolled behavior: not applicable; Token holds no state
- Migration decision: none

Consumer migration instructions belong in consumer docs and release notes.

## Current-state impact

- **Hidden-label name on a generic container (AR3).** With `isLabelHidden`, a
  static, clickable, or link-and-remove token puts `aria-label` on a `span` that
  has no role, where WAI-ARIA 1.2 prohibits naming the generic role. The
  visually hidden label text still reaches assistive technology.
- **Two focus indicators on Remove (AR4).** In clickable and link-and-remove
  tokens, keyboard focus on the Remove button draws the token's outline and the
  button's own, where `architecture:interaction-modality` INV3 allows one
  indicator per focus move.
- **Cut label unreadable (AR8).** A Label the token cuts shows no full text:
  at 200% text on a 390 px wide page, a static token reads "Quarterly planning
  revie…" and a clickable one stops at "Quarterly planning review" with no
  ellipsis. A static token takes no focus, and no token shows its full Label on
  focus, hover or tap.
- **Small remove target (AR6).** At `size="sm"` the token's 20px block size and
  clipped overflow cut the Remove button's hit area to 24 by 20 CSS pixels,
  below the 24 by 24 of WCAG 2.2 2.5.8.

## Ownership boundary

**Owns**

- The token root, its Icon and End content slots, the Label, and the Remove
  button.
- Size geometry, tones, label overflow, and the disabled treatment.
- Choosing the static, clickable, link, or link-and-remove structure, and the
  surface-click delegation in the clickable and link-and-remove structures.
- The Remove button's name, target size, and isolation from the token's own
  action.
- Marking its own Remove button for a field that holds tokens. Token writes the
  private attribute `data-astryx-token-remove` only through its owner module,
  `privateAttributes/tokenRemove.stylex.ts` (`architecture:public-component-api`
  INV23). Tokenizer reads the mark to tell Token's own Remove from a control a
  custom `renderToken` draws.

**Does not own / non-goals**

- Navigation-destination safety and router substitution — owned by
  `family:navigation-destinations` and `spec:AST-005`; Token renders its link
  through the shared link component.
- Which enclosing contexts make a token a trigger — owned by the shared
  interactive-role context; Token only consumes the resolved role.
- Hover and press overlays and touch press timing — owned by the shared
  interaction overlay used by every pressable surface.
- The supplied icon's and end content's own semantics — owned by those nodes.
- Collections of tokens, token entry, and keyboard deletion — owned by
  `component:Tokenizer` and other composing components.

## Public concepts

| Concept          | Closed values or states                                                                                          | Meaning                                                        | Availability by variant/orientation/state                                       | Default   | Owner             | Stability | Invalid-value behavior                                                                                                       |
| ---------------- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------- | --------- | ----------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Structure        | static; clickable; link; link-and-remove                                                                         | Which element owns the token's own action (FR2–FR4).           | Resolved from `href`, `onClick`, `isDisabled`, and an enclosing trigger context | static    | `component:Token` | Stable    | A disabled link token stays a focusable control that exposes its disabled state (FR5).                                       |
| Size             | `sm`, `md`, `lg`                                                                                                 | Selects the block size.                                        | All structures                                                                  | `md`      | `component:Token` | Stable    | TypeScript rejects other values.                                                                                             |
| Tone (`color`)   | `default`, `red`, `orange`, `yellow`, `green`, `teal`, `cyan`, `blue`, `purple`, `pink`, `gray`; theme additions | Selects fill and text color.                                   | All structures                                                                  | `default` | `component:Token` | Stable    | A theme-added value is reflected on `token` and receives no component fill or color; TypeScript rejects unregistered values. |
| Removable        | present when `onRemove` is supplied; absent                                                                      | Adds the Remove button after the label and end content.        | All structures                                                                  | absent    | `component:Token` | Stable    | —                                                                                                                            |
| Label visibility | visible; visually hidden                                                                                         | Hides the label visually while keeping it as the token's name. | All structures                                                                  | visible   | `component:Token` | Stable    | —                                                                                                                            |
| Disabled         | enabled; disabled                                                                                                | Blocks every token and remove action.                          | All structures                                                                  | enabled   | `component:Token` | Stable    | —                                                                                                                            |

## Behavioral and layout contract

| ID   | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Basis                    |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| FR1  | Content renders in logical inline order: Icon, Label, End content, Remove button. The root is inline-flex with `--spacing-1` gaps, inline padding `--spacing-2`, `--radius-inner` corners, `--text-supporting-size` type at `--font-weight-medium`, and a minimum block size of `--size-element-sm`, `-md`, or `-lg` minus 8px for `sm`, `md`, and `lg`. That size grows with a set text size under `spec:AST-102` FR4; today's fixed size is a gap.                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Current source and tests |
| FR2  | With no `href`, `onClick`, or enclosing trigger context, the token is a static `span` holding its content directly.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Current source and tests |
| FR3  | With an enabled `href` and no `onRemove`, the token root is the shared link component carrying the destination; it takes the root ref, passthrough props, and its own focus-visible outline. A supplied `onClick`, as an accepted event input, reaches the element that owns the contract (`architecture:public-component-api` INV5).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Current source and tests |
| FR4  | With `onClick`, or an enclosing trigger context that resolves the token to a button, the root is a `span` container holding an inner `button` that wraps only the Label and calls `onClick`; a click on the container outside any nested control that Core's shared nested-control list recognizes, or a form control's label, also calls `onClick`, except a click inside an open Tooltip or HoverCard surface (`component:Tooltip` FR11). With an enabled `href` and `onRemove`, the container instead holds an inner link wrapping only the Label; a plain click on the surface outside the Remove button, any nested control that Core's shared nested-control list recognizes, and a form control's label follows that link, and a Cmd/Ctrl-click or middle click on the surface opens it in a new tab. A caller `onMouseUp` on the link-and-remove container runs before its delegation.                                    | Current source and tests |
| FR5  | A disabled token renders at half opacity with pointer events off and fires neither `onClick` nor `onRemove` from pointer, Enter, or Space; inner and Remove buttons stay focusable with `aria-disabled="true"` and never receive native `disabled`. A disabled control keeps its tab stop and exposes its disabled state (`spec:AST-085` FR1, FR5), and the disabled state is reflected on the owning target (`architecture:component-theming-surface` INV6). A disabled token with `href` and no `onClick` or trigger context renders a focusable link with `aria-disabled="true"` and no `href`; when the shared link component rejects that `href` (`family:navigation-destinations`), the link has no tab stop before or after disablement, because disabling keeps the tab order (`spec:AST-085` FR1); disabled, it stays focusable with `tabIndex={-1}`. Every structure reflects the disabled state on the `token` target. | Current source and tests |
| FR6  | `onRemove` renders a `type="button"` Remove button holding a close glyph; a click stops propagation before `onRemove` runs, so it never triggers the token's own action or link. The button is a sibling of the inner button or link, never nested in it. A press from any pointer that starts on the Remove button, or on a control in end content, paints no press on the token, since it does not run the token's own action (`architecture:press-feedback` INV7). The Remove button paints its own hover and press on its round box with the momentary-control recipe (`architecture:press-feedback` INV2).                                                                                                                                                                                                                                                                                                                   | Current source and tests |
| FR7  | The label never wraps: the root is capped at its container's inline size and clips overflow. In the static and link structures the Label ends in an ellipsis; in the clickable and link-and-remove structures the inner control ends the Label in an ellipsis too, so a cut is visible (AR8). Implementation gap: those two structures clip the Label without an ellipsis. `isLabelHidden` keeps the Label in the DOM with a visually hidden clip treatment.                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Current source and tests |
| FR8  | `color` defaults to `default`, painting `--color-neutral` with primary text; every other built-in tone paints its tinted background with its matching colored text. The `token` target reflects the resolved `color` and `size` for every value, including a theme-added color, which receives no component fill or text color until a theme paints it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Current source and tests |
| FR9  | Clickable and link structures paint the shared hover overlay under a hover-capable pointer and the shared pressed overlay for mouse and touch presses; the static structure paints neither.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Current source           |
| FR10 | `ref` reaches the root element of every structure. Supported DOM, ARIA, data, and event props reach the root, except that in the clickable structure `aria-labelledby`, `aria-describedby`, `aria-haspopup`, `aria-expanded` and `aria-pressed` reach the inner button, the element that owns the token's action (`architecture:public-component-api` INV5); `data-testid` reaches the root; `xstyle`, `className`, and `style` merge in that order after component styles.                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Current source and tests |

### Allowed variation

- **AV1 — Theme paint.** A theme may change visual properties of `token` per
  `color` and `size` without changing structure, slot order, or the Remove
  button's target.
- **AV2 — Router link.** A `LinkProvider` link component may replace the native
  anchor in the link structures under `family:navigation-destinations`.

### Representative states

| State              | Required invariant                                                                                                                                                        | Allowed variation           |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| Static             | `span` root; Token adds no focusable element except a Remove button, and one stop on the root while the Label is cut, enabled and outside another control (AR8).          | Tone, size, slots.          |
| Clickable          | One inner button named by the label, by a caller `aria-labelledby`, or inside PowerSearch by the filter token's full visible text (AR2); container click calls `onClick`. | End content.                |
| Link               | Root is the link; focus outline on the link itself.                                                                                                                       | Router link component.      |
| Link and remove    | Container holds a link and a sibling Remove button; surface click activates the link.                                                                                     | Modified and middle clicks. |
| Removable          | Remove button named "Remove {label}" (inside PowerSearch, over the full visible text, AR2) with a 24 by 24 CSS pixel target.                                              | Locale wording.             |
| Disabled clickable | Buttons focusable with `aria-disabled="true"`; no callback fires; half opacity.                                                                                           | Tone.                       |
| Hidden label       | Label text visually hidden; the root's `aria-label` equals the label.                                                                                                     | Structure.                  |

### Transformation and precedence order

- **ORD1 — Structure.** Enabled `href` → `onClick` → enclosing trigger context →
  disabled `href` → static. `onRemove` with an `href` that wins selects the
  link-and-remove container. A disabled `href` yields to `onClick` and a
  trigger context; otherwise it keeps the link structure, rendered disabled
  (FR5).
- **ORD2 — Root attributes.** Component class and `data-color`/`data-size`/`data-disabled` →
  component styles → `xstyle` → `className` → `style` → caller props → `data-testid`, hidden-label
  `aria-label`, and `aria-description`. A hidden label's `aria-label` replaces
  a caller `aria-label`.
- **ORD3 — Remove click.** Stop propagation → `onRemove`.

### Performance and resources

- **PR1 — Shared press controller.** Every structure installs the shared
  document-level press controller once per mount through its counted
  installer. Token tells whether its Label is cut through Core's shared size
  observer (`utils/sharedResizeObserver`), and, only while it is, adds the
  tooltip's listeners and show delay (AR8); it adds no other per-token listener,
  observer, or timer. Only the
  link-and-remove container holds refs for click delegation.

## Accessibility contract

- **AR1 — Separate controls.** The token's own action and the Remove button are
  separate focusable controls in DOM order; neither is nested in the other, so
  the HTML interactive-content rule holds.
- **AR2 — Names.** In the clickable and link-and-remove structures the inner
  button or link takes its name from the Label, or, in the clickable structure,
  from a caller `aria-labelledby` (FR10). In the link structure the link
  is the root and takes its name from all of its content, including End content
  (a label "Inbox" with a count reads "Inbox 12"). The
  Remove button is named by the translated "Remove {label}" string. Inside
  PowerSearch, whose filter tokens show their value after the Label, a filter
  token's inner button is named by its full visible text, or by its full text
  when PowerSearch cuts the value (`component:PowerSearch` FR24), and its
  Remove button by the same translated string over that text.
- **AR3 — Hidden label.** With `isLabelHidden`, the Label text stays in the
  accessibility tree and names the token, and no element with the generic role
  carries a name (WAI-ARIA 1.2). The root carries `aria-label` equal to the
  label. Implementation gap: on the static, clickable, and link-and-remove
  structures that root is a role-less `span`.
- **AR4 — One focus indicator per focus move.** Each focus move shows one
  owning indicator (`architecture:interaction-modality` INV3). The link root
  draws its own focus-visible outline; clickable and link-and-remove containers
  draw the outline for the inner control, which draws none of its own; the
  Remove button draws its own outline. Implementation gap: the containers draw
  their outline while any descendant has `:focus-visible`, so focusing Remove in
  those structures shows the container outline and the button's own.
- **AR5 — Disabled.** A disabled token's controls stay focusable, expose
  `aria-disabled="true"`, and ignore pointer, Enter, and Space (`spec:AST-085`
  FR1, FR2, FR5), the disabled link included.
- **AR6 — Remove target size.** The Remove button's glyph box is 16 by 16 CSS
  pixels and its hit area extends 4 pixels on every side to 24 by 24 at `md`
  and `lg`, meeting WCAG 2.2 2.5.8, while a press on the adjacent label still
  runs the token's own action, in both text directions. Implementation gap: at
  `size="sm"` the 20px-tall root clips the extension, leaving a 24 by 20 target.
- **AR7 — Description.** `description` sets `aria-description` on the root.
- **AR8 — Cut label.** While a token that is not inside another control cuts
  its Label, a Tooltip shows the full Label on keyboard focus wherever the token
  has a focus stop, enabled or disabled, since a disabled clickable token's
  buttons and a disabled link with an accepted destination keep their stops
  (FR5, `spec:AST-085` FR1), and on a pointer hover only while it is enabled; a
  Label that fits shows none. In the clickable, link and link-and-remove
  structures the focus of the token's own control shows it, and a tap keeps
  doing the token's action, so it shows nothing (`component:Tooltip` FR5). An
  enabled static token, which has no action, also shows it on a completed tap,
  and is one focus stop while its Label is cut, and only then; that stop has no role and no click behavior, and every pointer press
  reaches the token's container. A token is inside another control when it is
  part of a focusable or activatable element's own content, such as a field's
  trigger, a Button, a link, or a ClickableCard or Item row with an action; it
  gets no stop of its own there, because an interactive element does not sit
  inside another (AR1). A static token performs no action, so a tap opens its
  tooltip (`component:Tooltip` FR5); a container that acts through a role-less
  `onClick` is a caller fix that needs a role (`component:Tooltip` DEC-1), and
  with that role the token is inside another control. The tooltip text is the Label, so it adds no
  description (DEC-1). Implementation
  gap: no token measures or shows a cut Label, and a static token is never a
  focus stop (Current-state impact).

  AR8 limit: a disabled token's pointer events are off (FR5), so pointer and
  touch users see no full label; a disabled static token gains no stop, and a
  disabled link with a rejected destination has none, so those show none to any
  input. Their full text stays in the accessibility tree.

  AR8 limit: a cut token inside another control, such as PowerSearch's sheet
  trigger or Tokenizer's field, gets no focus stop or tooltip of its own, so it
  shows no full label: a stop there would sit inside that control
  (`component:PowerSearch` FR11, `component:Tokenizer` FR17).

## Design relationships

| Anatomy or state | Design requirement                                           | Representation authority | Hierarchy role | Component contract |
| ---------------- | ------------------------------------------------------------ | ------------------------ | -------------- | ------------------ |
| Token root       | A compact chip whose tone identifies the data it represents. | Current source           | Prominent      | FR1, FR7, FR8      |
| Icon             | Optional leading glyph identifying the token type.           | Current source and docs  | Supporting     | FR1                |
| Label            | The visible text and the default accessible name.            | Current source and docs  | Prominent      | FR7, AR2, AR3      |
| End content      | Optional trailing content such as a count or status dot.     | Current source and docs  | Supporting     | FR1                |
| Remove button    | A trailing close control that dismisses the token.           | Current source and docs  | Supporting     | FR6, AR1, AR2, AR6 |

Theming: the root is the single `token` target and reflects `color`, `size`, and the disabled state.
The Label, End content, and Icon add no targets; the Remove button inherits the
token's text color.

## Family and system relationships

- `family:navigation-destinations` and `spec:AST-005` own destination checks
  for both link structures, including delegated surface clicks; Token adopts
  them through the shared link component and clickable-container delegation.
- `spec:AST-085` owns focusable disabled controls; FR5 and AR5 record Token's
  conformance.
- `architecture:public-component-api` owns ref, passthrough, and styling-input
  rules; FR3 and FR10 apply INV5.
- `architecture:component-theming-surface` owns the `token` target and the
  extensible `color` axis; FR8 records the unthemed fallback.
- `architecture:interaction-modality` owns modality and focus-indicator
  ownership; AR4 records which element draws Token's indicator.

## Verification map

| Contract                      | Verification                                                                                                                                                                                               | Representative states                                                                                                                                                                                    | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                                                   | Audit section          |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| FR2, FR10                     | `Token.test.tsx` render, ref, pass-through, and popup-state suites                                                                                                                                         | Static, clickable, and link roots; caller props; caller naming on a clickable and a disabled link token                                                                                                  | A wrong root element, a detached ref, a dropped caller prop, or a clickable token's `aria-labelledby` left on its root fails DOM assertions; a clickable token whose `aria-pressed` stays on its root, so no pressed button is exposed, fails the role query. Gap: no test covers the ref on the link-and-remove container.                                                                       | `audit:Token/behavior` |
| FR1, FR7                      | `Token.stories.tsx` size, icon, and end-content fixtures in a browser                                                                                                                                      | Sizes, icon and end content                                                                                                                                                                              | Gap: the size and overflow unit tests assert presence only, and no story renders a long label; slot order and block size are visible only in the rendered fixtures, and the ellipsis has no check.                                                                                                                                                                                                | `audit:Token/layout`   |
| FR3, FR4, FR6, AR1            | `Token.test.tsx` link, link `onClick`, clickable, and link-with-remove suites; `nestedTouchPress.adopters.test.tsx` Token cases; `nestedControlPress.test.tsx`; `NestedControlPress.a11y.chromium.spec.ts` | Link, clickable, link and remove, modified and middle clicks; a finger, a pen and a mouse press on the Remove button (no token press paint); a mouse press on the token's own button (token press paint) | Nesting the Remove button, firing the token action from Remove, or losing delegation fails. A caller `onClick` that is not called on a link token fails. Gap: no test asserts that a press on a control in end content paints no token press. Gap: on a device whose primary pointer is fine, a finger press on a nested control still paints the token (`architecture:press-feedback` INV7 gap). | `audit:Token/behavior` |
| FR5, AR5                      | `Token.test.tsx` disabled tests                                                                                                                                                                            | Disabled clickable with remove; disabled static; disabled link with and without remove; a rejected destination before and after disablement                                                              | A native `disabled`, a lost tab stop, a tab stop added to a rejected destination by disabling, a disabled link with a destination, an unreflected disabled state, or a fired callback fails.                                                                                                                                                                                                      | `audit:Token/a11y`     |
| AR2, AR3, AR7                 | `Token.test.tsx` accessibility suite                                                                                                                                                                       | Remove name, hidden label, description                                                                                                                                                                   | A missing remove name, lost hidden label, or missing description fails. Gap: no test asserts the link structure's content-derived name.                                                                                                                                                                                                                                                           | `audit:Token/a11y`     |
| AR6                           | `TokenRemoveTarget.a11y.chromium.spec.ts`                                                                                                                                                                  | Pre-set filter tokens (default size), LTR and RTL                                                                                                                                                        | A remove target that misses its X edge or swallows a label press fails in real Chromium. Gap: the `sm` clipping is not covered.                                                                                                                                                                                                                                                                   | `audit:Token/a11y`     |
| AR8                           | Gap: no test proves a cut Label's full text shows on focus where it has a stop, on hover if enabled, on a tap only on an enabled static token, and not when it fits, or that a static stop passes presses  | A static, clickable and link-and-remove token, each cut at 200% text and fitting, and a cut disabled clickable token                                                                                     | A cut Label with no full-text tooltip, a disabled token's stop that shows nothing on focus, a tooltip on a fitting Label or on a tap that runs an action, a description added, or a static stop that takes a press fails                                                                                                                                                                          | `audit:Token/a11y`     |
| FR8                           | `Token.test.tsx` custom-color test; `extensibleAxes.test.ts`; `themingTargets.test.ts`                                                                                                                     | Theme-added color; map wiring                                                                                                                                                                            | Dropping the `color` reflection fails. Gap: no test asserts `data-size` or any tone's paint; those are visible only in `Token.stories.tsx`.                                                                                                                                                                                                                                                       | `audit:Token/theming`  |
| FR9, AR4                      | `Token.stories.tsx` clickable and link fixtures in a browser                                                                                                                                               | Hover, press, keyboard focus on the token                                                                                                                                                                | Gap: no automated check covers overlays or indicators, and no story renders a clickable or link token with Remove, so the double indicator on Remove has no fixture.                                                                                                                                                                                                                              | `audit:Token/design`   |
| PR1                           | Source review                                                                                                                                                                                              | Every structure                                                                                                                                                                                          | Gap: no automated check fails if Token adds a per-token listener, observer, or timer.                                                                                                                                                                                                                                                                                                             | `audit:Token/behavior` |
| AR2, AR3, AR5, AR7            | Accessibility-tree evidence (`spec:AST-009` FR3)                                                                                                                                                           | Every structure; hidden label; description; disabled                                                                                                                                                     | Gap: no accessibility-tree check proves the computed names, the hidden-label name, the description, or the disabled state; the unit tests assert DOM attributes only.                                                                                                                                                                                                                             | `audit:Token/a11y`     |
| `design:bidirectionality` DR2 | `MixedDirectionText.a11y.chromium.spec.ts`                                                                                                                                                                 | `https://`, `.com`, `+3`, `@alice`, `iPhone جديد` and `example.com موقع` under RTL and LTR (Mixed Direction story)                                                                                       | A label whose weak or neutral characters reorder under RTL (`//:https`, `com.`, `3+`, `alice@`), or right-to-left text with a leading Latin word that lays out left to right, fails on each character's rendered position.                                                                                                                                                                        | `audit:Token/layout`   |

## Decision log

### DEC-1 — A cut chip label outside another control shows its full text on keyboard focus, on hover when enabled, and on a tap when enabled with no action

**Reference:** `component:Token/DEC-1`
**Decider:** `<engineering owner>`, `<date>`

A chip cuts its label to keep one row, most often at large text or in a narrow
field, and the cut text is often the part that tells chips apart. Assistive
technology already reads the whole label, so the gap is sighted pointer, touch
and keyboard users. A full-label tooltip that appears only while the label is
cut reaches keyboard users wherever the chip has a focus stop, pointer users
while it is enabled, and touch users while it is enabled and has no action, and
changes nothing for a label that fits. A chip with an action
already has a focus stop, and a tap keeps doing that action, so a tap shows no
tooltip there. A static chip gains a stop only while it is cut, with no click
behavior, so a press still reaches the row or card around it. A chip inside
another control, such as a field's trigger, gets no stop or tooltip of its own
and shows no full label; a nested badge keeps its native `title` for a mouse. A
disabled token keeps the keyboard path wherever FR5 keeps its stop; its pointer
events are off, so pointer and touch users see no full label, and its full text
stays in the accessibility tree (the AR8 limit). `component:Badge` FR4 applies the
same rule to a badge.

The cost: Badge and Token measure their label, so Badge becomes a client
component, and the tooltip and measurement code join their first load where
no other Core component already brings it. A page that renders only a Badge or
only a Token grows by about 32 KB gzip, and beside Text and Button on the
reference pages a Badge or a Token adds 0.2 to 1.1 KB. This is default
behavior, which `architecture:component-import-boundaries` INV10's allowance
for optional features does not cover, so it needs no exception there.

Rejected: an ellipsis plus the full accessible name, because sighted users
still cannot read the cut text (WCAG 2.2 1.4.4). Rejected: no clip at large
text, with chips that wrap or grow instead, because it breaks the one-row
layout of FR7 and of the fields that hold tokens, and changes every chip's
geometry.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
