---
schema_version: 3
template_version: 7
kind: component
id: component:CommentPin
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang, imdreamrunner]
review_triggers:
  [
    public-api,
    behavior,
    layout,
    theming,
    accessibility,
    interaction,
    testing,
    visual,
  ]
verified_by:
  [
    packages/core/src/CommentPin/CommentPin.test.tsx,
    packages/lab/src/promotedComponents.test.ts,
    apps/storybook/stories/CommentPin.stories.tsx,
    packages/cli/assets/templates/blocks/components/CommentPin/CommentPinShowcase.tsx,
    scripts/check-knowledge.mjs,
  ]
modules: []
families: []
design_specs: []
architecture:
  [
    architecture:component-test-sufficiency,
    architecture:component-theming-surface,
    architecture:interaction-modality,
    architecture:public-component-api,
    architecture:theme-tokens,
  ]
contributing: []
system_specs: [spec:AST-002, spec:AST-017, spec:AST-085]
---

# CommentPin component contract

<!-- path-applicability:v1 -->

```json
{
  "paths": ["packages/lab/src/promotedComponents.test.ts"]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `CommentPin`, `CommentPinProps`, and `CommentUser` from `@astryxdesign/core`. Its participants are the same `CommentUser` records the Comments family takes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Behavior                | A marker renders the first participant for one thread. A marker representing multiple threads renders its distinct participants as an AvatarGroup of at most three circles (two Avatars plus an ellipsis overflow beyond three) and the total thread count. Whenever any represented thread is unread, an accent status dot follows the total, or the participant on a single marker. Activation runs the caller's `onClick`, which opens the area the pin annotates, and `isHighlighted` draws the pin as the current target while that area is open; the pin keeps no state of its own. Three sizes follow the element-size scale with equal padding on every side. |
| End-user impact         | Annotation anchors identify people rather than positions in an ordinal sequence. Grouped anchors keep a bounded set of participant identities while exposing the number of threads they open, and unread activity stays visible as a dot.                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Builder impact          | Callers render a pin for each anchor that should show, and provide every distinct participant in order, the total and unread thread counts, an accessible action label, activation that opens an area (a `usePopover` thread with its `triggerRef`, `toggle` and `triggerProps`, an inline thread, or a side panel), its open state as `isHighlighted`, an optional size, and disabled state. A host that removes a focused pin moves focus first.                                                                                                                                                                                                                    |
| Compatibility/readiness | Core export. `@astryxdesign/lab` exports no `CommentPin`; Lab callers import it from `@astryxdesign/core` (FR13, DEC-1). A pin that opens an inline thread takes `useCollapsible`'s `triggerProps` (`component:Collapsible` FR11). Gap: Core has no trigger wiring for several triggers that share one area, so pins that share one side panel each carry their own expanded state, with the panel's `regionProps` id, only when their caller passes `aria-expanded` and `aria-controls` through the standard ARIA props.                                                                                                                                             |
| Review checks           | Reject ordinal identity, pin-owned clustering or coordinates, center-anchored placement, interactive descendant avatars, more than three participant circles, a numeric overflow beside the count, unequal padding, an unread number beside or instead of the total, a pin that removes or hides itself, generated application copy, hidden thread-count semantics, highlight paint that obscures participant identity, or a pin-owned open, selected, or pressed state.                                                                                                                                                                                              |
| Governing rules         | `architecture:public-component-api`, `architecture:component-theming-surface`, `architecture:interaction-modality`, `architecture:component-test-sufficiency`, `spec:AST-002` and `spec:AST-085` (focusable disabled controls).                                                                                                                                                                                                                                                                                                                                                                                                                                       |

This table is a review projection; the body below is authoritative.

## Intent

CommentPin is the compact interactive surface for opening one anchored
annotation thread or a caller-defined group of threads. It preserves a human
identity cue at the anchor while remaining usable over content or in a content
margin.

## Compatibility and migration

- Released default preserved: the Lab component's props keep their meaning
  and defaults in Core, except the selection props `isSelected`,
  `defaultIsSelected`, and `onSelectedChange`, which `isHighlighted` and
  `onClick` replace (DEC-2)
- Compatibility class: Core export; `@astryxdesign/lab` exports no
  `CommentPin` (FR13, DEC-1)
- Controlled/uncontrolled behavior: the pin keeps no state; the caller owns
  whether the area it opens is open and passes that as `isHighlighted`;
  disabled state and the unread count are caller-controlled; the component
  owns no read state
- Migration decision: a Lab caller imports `CommentPin` and `CommentPinProps`
  from `@astryxdesign/core` (FR13)

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- One button surface, its single/grouped visual transformation, its three
  sizes, and its highlighted, disabled, hover, press, and focus-visible
  presentation.
- Rendering ordered participant data through `Avatar`, or for a group through
  `AvatarGroup` with a non-interactive `AvatarGroupOverflow`, without making
  descendants interactive.
- Showing the total represented thread count when that total is greater than
  one, then an accent `StatusDot` whenever the unread count is above zero.
- The stable `comment-pin` theming target and its reflected states (FR14).

**Does not own / non-goals**

- Thread data, unread tracking, resolved state, authorization, loading,
  transport, which pin's thread is open among its siblings, the open state
  itself, the expanded semantics of that area, or the panel opened by
  activation — owned by the product callsite and the area it composes.
- Which pins render, such as hiding the pins of resolved threads, and where
  focus goes when a focused pin is removed — owned by the product callsite
  (AR7).
- Clustering, participant ordering, anchor identity, coordinates, collision
  handling, image transforms, margin layout, or connector lines — owned by the
  product callsite.
- Avatar loading/fallback, shape, and identity paint — delegated to
  `component:Avatar`; overflow indicator paint — delegated to
  `component:AvatarGroup`. The grouped faces' start offset reads the width of
  the ring an Avatar draws in a group, `avatarRing.width`
  (`Avatar/avatarRing.stylex.ts`).
- Ordinal numbering of annotations. Thread count is a quantity for a grouped
  marker, never the marker's identity.

## Public concepts

Consumer prop syntax and examples remain in `CommentPin.doc.mjs`.

| Concept                  | Closed values or states                        | Meaning                                                                                                                                 | Availability by variant/orientation/state                                                 | Default                  | Owner                               | Stability | Invalid-value behavior                                                                                                      |
| ------------------------ | ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------ | ----------------------------------- | --------- | --------------------------------------------------------------------------------------------------------------------------- |
| participants             | non-empty ordered tuple of `CommentUser`       | every distinct identity in the thread or group, lead first; groups display at most three circles; the pin reads `id`, `name`, and `src` | every pin                                                                                 | required non-empty tuple | product supplies; component renders | Stable    | TypeScript rejects an empty tuple; untyped empty input falls back to a decorative anonymous Avatar and warns in development |
| size                     | `ElementSize`: `sm`, `md`, `lg`                | pin height on the element-size scale (28, 32, 36px) with 20, 24, and 28px participant circles                                           | every pin; a standalone axis, not enrolled in `architecture:component-size-cascade` (OQ2) | `sm`                     | product                             | Stable    | an unknown runtime value resolves to `sm`                                                                                   |
| represented thread total | positive integer                               | number of threads opened by the marker; values above one select grouped presentation                                                    | every marker                                                                              | `1`                      | product                             | Stable    | non-finite, fractional, or values below one resolve to one and warn in development                                          |
| unread thread total      | non-negative integer no greater than the total | number of represented threads with unread activity; above zero, an accent dot follows the total                                         | every marker                                                                              | `0`                      | product                             | Stable    | non-finite, fractional, or negative values are ignored; values above the total are capped; both warn in development         |
| highlight                | highlighted, not highlighted                   | whether the pin is drawn as the current annotation target, usually while the area it opens is open                                      | every pin; a disabled pin keeps it                                                        | not highlighted          | product through `isHighlighted`     | Stable    | closed boolean                                                                                                              |
| disabled state           | disabled, enabled                              | whether the marker can activate                                                                                                         | every marker                                                                              | enabled                  | product                             | Stable    | closed boolean                                                                                                              |
| accessible action name   | non-empty caller-authored string               | names the action and supplies the marker tooltip without generating application-specific copy                                           | every marker                                                                              | required                 | product                             | Stable    | TypeScript requires a string; blank content remains a caller error                                                          |
| DOM extension            | supported button `BaseProps`, styling, and ref | positions the marker and wires product-owned interaction without giving the component coordinates                                       | every marker                                                                              | no additional inputs     | `architecture:public-component-api` | Stable    | unsupported native props remain unavailable                                                                                 |

### Contract block

This record's contract, in the vocabulary of `architecture:component-contracts`. `pnpm check:contracts` validates it.

```astryx
component: CommentPin
cites: [FR1, AR1, AR5, AV1, AV2, AV3, FR4, FR6, FR9, FR13, AR7]
outcome:
  role: button
  name: label-prop
  reachable: when-enabled
  sequential: confirm
  states: [disabled]
parts:
  root: {}
  marker surface: {}
  representative avatars: {}
  overflow indicator: {}
  group count: {}
  unread dot: {}
props:
  label:
    type: string
    required: true
    doc: Required accessible action name and hover/focus tooltip.
  participants:
    type: runtime(readonly [CommentUser, ...CommentUser[]])
    class: web
    required: true
    doc: Non-empty ordered participants, lead first.
  size:
    type: named(ElementSize:enum[sm,md,lg])
    default: sm
    doc: 'Pin height on the element-size scale: sm 28px, md 32px, lg 36px, with 20px, 24px, and 28px participant circles.'
  threadCount: {type: integer, default: 1, doc: Total represented threads.}
  unreadCount:
    type: integer
    default: 0
    doc: Represented threads with unread activity.
  isHighlighted:
    type: boolean
    default: false
    doc: 'Draws the pin as the current annotation target: a solid 2px accent outline outside the pin, keeping its elevation; the shared offset focus outline remains farther outside for keyboard focus. Visual only. Pass the open state of the area the pin opens, such as `isHighlighted={thread.isOpen}`.'
  isDisabled:
    type: boolean
    default: false
    doc: 'Disables activation: the pin exposes aria-disabled, keeps its tab stop, and blocks every activation path.'
  onClick:
    type: callback( preventable)
    doc: 'Opens or closes the area the pin annotates: the `toggle` of `usePopover`, or a setter for an inline thread or a side panel.'
offers:
  activation: [direct-press, focus-activate, spoken-name]
  press-feedback:
    - hover-overlay+press-overlay
    - press-overlay
    - press-invert
    - activate-flash
    - earcon
  focus-indication: [focus-ring-on-keys, focus-invert, no-focus-indication]
availability:
  runtimes: [web, react-native/ios, react-native/android]
uses:
  focus-rescue:
    part: root
    bind: {}
```

## Behavioral and layout contract

Draft requirements identify their basis so observed code is not mistaken for an
intentional decision. A `current` contract contains no unresolved rows.

| ID   | Candidate invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Basis                                                   | Draft review state                                          |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ----------------------------------------------------------- |
| FR1  | CommentPin MUST render one button and MUST NOT accept, derive, or mutate anchor coordinates, grouping membership, which thread is open among its siblings, an open, selected, or pressed state of its own, or collision layout.                                                                                                                                                                                                                                                                                                                                      | product ownership boundary                              | product direction; pending owner approval                   |
| FR2  | With one represented thread, the marker MUST render only the first participant Avatar and MUST NOT use an ordinal number as identity.                                                                                                                                                                                                                                                                                                                                                                                                                                | product direction                                       | product direction; pending owner approval                   |
| FR3  | With more than one represented thread, the marker MUST render its distinct participants as an AvatarGroup of at most three circles — every participant when three or fewer are distinct, otherwise the first two followed by a non-interactive AvatarGroupOverflow circle that shows an ellipsis and no number — followed by the exact represented thread total unless FR10 applies.                                                                                                                                                                                 | product direction                                       | product direction; pending owner approval                   |
| FR4  | Participant Avatars and the overflow circle MUST use their core components' fallback and paint, MUST suppress tooltips and interaction, and MUST remain decorative descendants of the marker button.                                                                                                                                                                                                                                                                                                                                                                 | Avatar composition and valid interaction tree           | candidate implementation                                    |
| FR5  | `isHighlighted` and `isDisabled` MUST combine freely. The highlighted presentation MUST follow `isHighlighted` alone, MUST set no ARIA state, and MUST draw a solid 2px accent outline outside the pin as a box-shadow ring over a transparent border, with no accent fill and no layout shift, MUST preserve the resting medium elevation and Avatar legibility, MUST remain distinct from the shared focus outline positioned farther outside, and MUST retain a visible forced-colors fallback. The pin MUST NOT remove or hide itself in any state.              | migration use cases and visual direction                | candidate implementation; rendered visual review pending    |
| FR6  | The marker root MUST combine `xstyle`, `className`, and `style`, forward neutral button DOM/event props and its ref, and keep component-owned type, label, disabled state, target, and reflected states authoritative; the ARIA props an area's trigger wiring supplies, such as `usePopover`'s `triggerProps`, reach the button.                                                                                                                                                                                                                                    | public component API architecture                       | candidate implementation                                    |
| FR7  | Hover paint MUST be guarded by hover capability, touch press feedback MUST use the shared press model, and keyboard focus MUST use the shared focus-visible treatment.                                                                                                                                                                                                                                                                                                                                                                                               | interaction-modality architecture                       | candidate implementation                                    |
| FR8  | The root MUST keep a speech-bubble silhouette with a fixed 2px logical bottom-start corner and fully round logical start-start, start-end, and end-end corners of half the pin's height in every visual state, in LTR and RTL. The 2px corner MUST NOT follow a theme radius override, and no corner MAY be large enough to make the browser scale the corners to fit (the CSS corner-overlap rule), which would erase the 2px corner.                                                                                                                               | product visual direction and logical-layout requirement | candidate implementation; rendered visual review pending    |
| FR9  | The root's transform origin and documented absolute-placement convention MUST use the logical bottom-start corner. A host maps its anchor point to that corner by translating the pin upward by its full height and MUST NOT center the pin over the point.                                                                                                                                                                                                                                                                                                          | product placement direction                             | candidate implementation; rendered placement review pending |
| FR10 | When `unreadCount` resolves above zero, the marker MUST show an accent `StatusDot` after the thread total, or after the participant on a single marker, and MUST NOT show the unread number; the dot MUST keep a visible forced-colors treatment and MUST remain decorative.                                                                                                                                                                                                                                                                                         | product direction                                       | product direction; rendered visual review pending           |
| FR11 | `size` MUST set the root height and minimum width to `--size-element-sm`, `--size-element-md`, or `--size-element-lg` and draw 20, 24, or 28px participant circles, and the reflected size MUST match. Padding MUST be equal on every side and equal to the inset that centers one participant circle in that height; a grouped marker MUST sit its first AvatarGroup ring inside the start padding, so participant circles keep that inset from the start edge. The trailing total or unread dot MUST add `--spacing-1` of end padding, so neither crowds the edge. | product visual direction                                | product direction; rendered visual review pending           |
| FR12 | Activation by click, Enter, or Space on an enabled pin MUST run the caller's `onClick` and MUST NOT change any state of the pin's own; the caller decides whether the area opens and whether the pin is highlighted. A disabled pin MUST NOT run it.                                                                                                                                                                                                                                                                                                                 | product direction                                       | candidate implementation                                    |
| FR13 | `@astryxdesign/lab` MUST NOT export `CommentPin` or `CommentPinProps`; `@astryxdesign/core` is their one import path (DEC-1).                                                                                                                                                                                                                                                                                                                                                                                                                                        | `spec:AST-017` FR2                                      | pending owner approval                                      |
| FR14 | The `comment-pin` target MUST reflect `size`, `highlighted`, and `disabled` on itself rather than on parallel targets (`architecture:component-theming-surface` INV6), plus `grouped` while the pin stands for more than one thread and `unread` while `unreadCount` resolves above zero. Themes need `grouped` and `unread` because those pins take the wider layout that holds the count or the dot; the dot itself stays `component:StatusDot`'s target.                                                                                                          | `architecture:public-component-api` DEC-2               | pending owner approval                                      |

### Allowed variation

- **AV1 — Participant identity.** Names and image sources vary; Avatar owns
  image loading, fallback initials, and anonymous fallback.
- **AV2 — Product placement.** Callers position the root over content or in a
  content margin through layout composition and supported styling inputs. An
  absolute anchor coordinate maps to the logical bottom-start corner rather
  than the pin's center. Over media that does not mirror, such as a photo, the
  anchor coordinate is physical, so in right-to-left the host also moves the
  pin back by its own width to bring that corner to the point.
- **AV3 — Thread grouping.** Callers may use any clustering policy and
  participant ordering while the marker's visual transformation remains fixed.
- **AV4 — Theme output.** Themes may repaint the admitted root target and its
  reflected states without changing behavior or descendant Avatar ownership.

### Representative states

| State                    | Required invariant                                                                                                                                                                                                                   | Allowed variation                                                           |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| Single                   | first participant Avatar; no visible count; an accent dot after it when unread                                                                                                                                                       | identity, highlighted/disabled state, placement                             |
| Grouped, one identity    | one Avatar plus total thread count                                                                                                                                                                                                   | count and states                                                            |
| Grouped, two or three    | every distinct participant Avatar plus total thread count                                                                                                                                                                            | ordered identities, count, and states                                       |
| Grouped, more than three | first two distinct Avatars, an ellipsis overflow circle, and total thread count                                                                                                                                                      | ordered identities and states                                               |
| Unread                   | accent dot after the total, or after the participant on a single marker                                                                                                                                                              | other states                                                                |
| Sizes                    | 28, 32, or 36px tall with 20, 24, or 28px circles and the same inset on every side                                                                                                                                                   | every other state                                                           |
| Highlighted              | active accent treatment preserves Avatar and count legibility                                                                                                                                                                        | theme paint                                                                 |
| Disabled                 | an aria-disabled button does not activate but keeps its tab stop, so keyboard and screen-reader users reach it and hear it is unavailable; a disabled pin without the highlight paints GrayText color and border under forced colors | highlighted representation remains visible, keeping its Highlight treatment |

### Transformation and precedence order

- **ORD1 — Count normalization.** Validate `threadCount`; an invalid value
  resolves to one, then a value above one selects grouped presentation.
  Validate `unreadCount` next; an invalid value is ignored and a value above
  the resolved total is capped to it.
- **ORD2 — Participants.** Preserve caller order and remove duplicate IDs. A
  single marker takes the first participant; a grouped marker shows every
  distinct participant when three or fewer remain, otherwise the first two plus
  an ellipsis overflow circle.
- **ORD3 — Count display.** A grouped marker shows the total; a resolved unread
  count above zero adds an accent dot after it, or after the participant on a
  single marker.
- **ORD4 — Paint.** Base surface, highlighted treatment, then disabled
  treatment compose in that order. Highlighted identity remains fully
  prominent, and disabled interaction always wins.

### Performance and resources

- **PR1 — Bounded anatomy.** Rendering work is bounded to at most three
  participant circles (Avatars plus overflow indicator), one count element,
  and one unread dot regardless of the number of represented threads or
  supplied participants.
- **PR2 — Shared interaction resources.** Touch feedback uses the shared
  document-level press controller and adds no marker-local listener, observer,
  timer, or state.

Current measurements belong in the audit record; this subsection owns only
durable constraints and their verification target.

## Accessibility contract

- **AR1 — Action.** The root is one native `button type="button"` named by the
  required `label`; `isDisabled` exposes `aria-disabled="true"` and blocks every
  activation path while the pin keeps its tab stop (`spec:AST-085`).
- **AR2 — Open state.** The pin's expanded semantics come from composing it
  with an expandable area: a `usePopover` thread's `triggerProps` give the
  button `aria-expanded` and `aria-controls`. The pin sets no pressed state,
  and `isHighlighted` is visual only: one solid 2px accent outline outside the
  pin and a forced-colors Highlight treatment; the outline hugs the pin while
  the shared focus-visible outline sits farther outside, so the two states
  remain distinguishable (DEC-2).
- **AR3 — Decorative descendants.** Participant Avatars, the overflow circle,
  the visible thread total, and the unread dot are hidden from assistive
  technology because the caller-authored button label owns the complete action
  name.
- **AR4 — Tooltip.** The action label is available visually on pointer hover and
  keyboard focus; activation remains the primary touch behavior.
- **AR5 — State naming.** Callers include grouped or unread context in
  `label` when it changes the action's meaning; the component does not mint
  application-specific or locale-sensitive copy.
- **AR7 — Focus when a host removes a pin.** The pin never unmounts itself.
  A host that stops rendering a focused pin, such as the pin of a thread just
  resolved, moves focus before it removes the pin: to the thread's entry in
  its comments list when one shows, otherwise to the next pin in reading
  order, or to the annotated content when no pin is left.

## Design relationships

| Anatomy or state       | Design requirement                                                                                                           | Representation authority                       | Hierarchy role          | Component contract |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- | ----------------------- | ------------------ |
| Marker surface         | Compact floating surface distinguishes the action from underlying content                                                    | candidate implementation pending visual review | prominent anchor        | FR1, FR5, FR7      |
| Representative avatars | Human identity remains the primary recognition cue; groups cap at three circles                                              | human-selected product direction               | primary content         | FR2–FR4            |
| Overflow indicator     | An ellipsis circle summarizes participants beyond the first two without a number, so it never competes with the thread count | human-selected product direction               | supporting content      | FR3, FR4, AR3      |
| Group count            | Count communicates quantity without becoming ordinal identity                                                                | human-selected product direction               | supporting content      | FR3, AR3           |
| Unread dot             | An accent dot after the total marks unread activity without a second number                                                  | human-selected product direction               | supporting state signal | FR10, AR3          |
| Highlight              | A highlight draws one solid 2px accent outline outside the pin with no fill, distinct from the farther-out focus outline     | human-selected product direction               | supporting state signal | FR5, FR12, AR2     |
| Speech-bubble corner   | Logical bottom-start stays fixed at 2px and mirrors in RTL; the other three logical corners stay fully rounded               | human-selected product direction               | silhouette cue          | FR8                |
| Placement origin       | Absolute host coordinates map to logical bottom-start, never the center                                                      | human-selected product direction               | spatial anchor          | FR9                |
| Sizes                  | Three heights on the element-size scale; participant circles, overflow, and count keep one inset from every edge             | human-selected product direction               | density                 | FR11               |

### Design decisions

<!-- design-decisions:v1 -->

| ID  | Decision                                                                                                                                                                                                                                                                           | Intent or reason                                                                                                                                                                                                                                                                                                                                       | Applies to                                      | Allowed variation                                                                               |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| DD1 | Participant Avatars, not ordinal numbers, identify comment pins.                                                                                                                                                                                                                   | Ordinal identity becomes hard to scan and manage as annotation volume grows.                                                                                                                                                                                                                                                                           | single and grouped markers                      | identity data and Avatar fallback may vary                                                      |
| DD2 | A grouped marker shows at most three participant circles — two Avatars plus an ellipsis overflow circle when more than three people participate — and separately shows the thread total.                                                                                           | Identity and quantity answer different questions; capping the facepile keeps grouped pins compact and scannable as participation grows, and an ellipsis keeps the total the pin's only number.                                                                                                                                                         | grouped markers                                 | caller chooses participant order and grouping policy; themes choose the ellipsis glyph          |
| DD3 | Highlight paint, while `isHighlighted` is true, is one solid 2px accent outline outside the pin, drawn as a box-shadow ring over a transparent border; it preserves the pin's medium elevation and adds no accent fill; the shared focus outline sits farther outside.             | A single 2px outline reads as the open thread's anchor rather than input chrome, shifts no layout, preserves the Avatar area, and remains distinct from keyboard focus.                                                                                                                                                                                | highlighted and highlighted-plus-focused states | theme accent and elevation tokens may vary; the outline width, placement, and separation do not |
| DD4 | The logical bottom-start corner is a fixed 2px logical longhand; the other three logical corners are half the pin's height.                                                                                                                                                        | A theme may enlarge `--radius-inner`, so a literal keeps the speech-bubble cue exactly 2px. Half-height corners are fully round without the 9999px full-radius token, which makes the browser scale all four corners to fit and erases the small one. Explicit logical longhands avoid shorthand cascade collisions and mirror in RTL by construction. | every pin and visual state                      | the three rounded corners follow the element-size tokens; the 2px anchor corner does not vary   |
| DD5 | Absolute anchor coordinates map to the pin's logical bottom-start corner, not its center.                                                                                                                                                                                          | The speech-bubble corner stays attached to the annotated point while the body grows toward block-start and inline-end.                                                                                                                                                                                                                                 | pins positioned over content or in margins      | host coordinates and transforms may vary; the anchor corner does not                            |
| DD7 | Unread threads add an accent `StatusDot` after the thread total, or after the participant on a single marker; the unread number is not shown.                                                                                                                                      | A dot keeps unread activity visible on every pin without a second number that competes with the total.                                                                                                                                                                                                                                                 | single and grouped markers                      | theme accent may vary; the dot's place after the total does not                                 |
| DD8 | Sizes `sm`, `md`, and `lg` are 28, 32, and 36px tall on the element-size tokens with 20, 24, and 28px participant circles, padded equally on every side; a grouped marker's first ring sits in the start padding, and the trailing total or dot adds `--spacing-1` of end padding. | Hosts match the pin to the density of what it annotates; one inset on every edge keeps identity and count centered and gives single and grouped pins the same edge rhythm. At the default heights the circles step by 4px with the pin, so all three sizes keep the same inset, and every circle is a standard Avatar size.                            | every pin                                       | themes may change the element-size tokens; the circle diameters and the equal inset do not vary |

### Theming anatomy

<!-- anatomy-theming:v1 -->

```json
{
  "Marker surface": {"target": "comment-pin"},
  "Representative avatars": {
    "delegatesTo": {"owner": "component:Avatar", "target": "avatar"}
  },
  "Overflow indicator": {
    "delegatesTo": {
      "owner": "component:AvatarGroup",
      "target": "avatar-group-overflow"
    }
  },
  "Group count": {"inherits": "comment-pin"},
  "Unread dot": {
    "delegatesTo": {"owner": "component:StatusDot", "target": "status-dot"}
  }
}
```

## Family and system relationships

- `architecture:public-component-api` owns DOM reachability, prop semantics,
  styling composition, handler forwarding, and React 19 refs.
- `architecture:component-theming-surface` owns the one root painting target,
  reflected states, and delegated Avatar ownership.
- `architecture:interaction-modality` owns hover capability, touch press, and
  focus-visible behavior.
- `architecture:component-test-sufficiency` owns representative-state and
  mutation-sensitive regression evidence.
- `architecture:theme-tokens` owns the semantic color, radius, spacing,
  typography, motion, and shadow vocabulary used by the baseline paint.
- `spec:AST-002` owns admission of the public surface and invalid-input
  behavior.
- `spec:AST-085` owns the focusable disabled state that AR1 applies.

## Verification map

| Contract                           | Verification                                                                       | Representative states                                                                                                                                                                                                                                           | Mutation or failure expectation                                                                                                                                                                                                                                                                              | Audit section                  |
| ---------------------------------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------ |
| FR1–FR4, FR10, FR11, PR1, AR1, AR3 | `CommentPin.test.tsx` plus the Storybook size matrix                               | single, grouped within three, grouped overflow, unread single and grouped, invalid unread, duplicate identities, empty participants, each size                                                                                                                  | extra anatomy, more than three circles, a numeric overflow, an unread number or a missing unread dot, ordinal identity, lost count, a size whose circles or reflected value disagree, or interactive/avatar semantics fail focused assertions                                                                | `audit:CommentPin/behavior`    |
| FR5, FR8, FR9, FR12, AR2, AR5, AR7 | focused tests plus Storybook state matrix, placement example, and docsite showcase | highlighted, highlighted+focused, a `usePopover` thread that sets the button's `aria-expanded` and `aria-controls` while `isHighlighted` follows it, a focused pin whose caller clears the highlight, forced colors, disabled, LTR/RTL silhouette and placement | missing state reflection, a highlight paint that ignores `isHighlighted` or sets ARIA, a pin-owned pressed or open state, a pin that unmounts or loses focus when the highlight clears, merged highlight/focus cues, or centered/non-mirroring placement fails semantic/source assertions or rendered review | `audit:CommentPin/states`      |
| FR6, FR14                          | focused passthrough, ref, stable-target, and state-reflection tests                | custom DOM/style inputs and every state                                                                                                                                                                                                                         | dropped inputs/ref or overwritten component-owned semantics fail focused assertions                                                                                                                                                                                                                          | `audit:CommentPin/api-theming` |
| FR7, PR2, AR4                      | focus, hover-capability source inspection, tooltip test, build scan                | pointer, keyboard, touch model                                                                                                                                                                                                                                  | unguarded hover, missing focus treatment, or local press machinery fails source/test/build checks                                                                                                                                                                                                            | `audit:CommentPin/interaction` |
| FR13                               | Lab `promotedComponents.test.ts`: no `CommentPin` export                           | Lab root and subpath exports                                                                                                                                                                                                                                    | Any Lab `CommentPin` or `CommentPinProps` export fails.                                                                                                                                                                                                                                                      | `audit:CommentPin/api-theming` |
| Documentation and surface          | component docs, block metadata, root export, Storybook, and knowledge check        | public examples and component discovery                                                                                                                                                                                                                         | missing or stale discoverability, syntax, boundaries, or relationships fail repository checks                                                                                                                                                                                                                | `audit:CommentPin/docs`        |

## Decision log

### DEC-1 — A same-name promotion keeps no Lab alias

**Reference:** `component:CommentPin/DEC-1`
**Decider:** `cixzhang`, `2026-12-03 17:54 PT`

A component promoted from Lab to Core under the same name keeps no Lab alias:
`@astryxdesign/lab` has no copy and no export of it, and Core is the one import
path.
Rejected: a Lab re-export of the Core component, which keeps two import paths
for one component.

### DEC-2 — The pin is highlighted by its caller and composes with an open area

**Reference:** `component:CommentPin/DEC-2`
**Decider:** `cixzhang`, `2026-12-04 05:11 PT`

The pin keeps no selected, pressed, or open state of its own. `isHighlighted`
draws it as the current target and sets no ARIA; `onClick` opens the area it
annotates. Its expanded semantics come from that area's own trigger wiring,
such as `usePopover`'s or `useCollapsible`'s `triggerProps`, which reach the
button through the standard ARIA props; no ARIA prop is required. The owner's words, 2026-12-04:
at 04:13, "Expanded is better but then it needs to point at the comment thread
and needs an expanded ref"; at 04:14:16, "Then we need is expanded? But also
the api needs y to guarantee a pointer"; at 04:17, "only use what parents were
already have"; at 05:10, "Don’t require aria props"; at 05:11:49, "I think
is highlighted and on click maybe. But the example should show usage with
expandable areas"; at 05:11:56, "not all areas will be popovers"; at 05:25,
"We don’t need aria pressed".
Rejected: `isSelected`, `defaultIsSelected`, and `onSelectedChange` with
`aria-pressed`, which do not name the area the pin opens; new `isExpanded`,
`onExpandedChange`, and thread-ref props, which add three loosely connected
props; and required `aria-expanded` and `aria-controls` props.

## Open questions

- **OQ1 — Does the highlight treatment preserve enough contrast on
  representative images and every theme while remaining distinct over both
  image content and page margins?** (`human-design`)
- **OQ2 — Does `size` enroll in `architecture:component-size-cascade`, so a
  pin without `size` takes the nearest provider's value before `sm`?**
  (`human-api`)
  A yes changes the size of an unsized pin inside a size provider, so it is
  a compatibility decision under `spec:AST-017` FR5.
- **OQ3 — Does a participant whose `kind` is `agent` draw a square-cornered
  avatar, as it does in Comments?** (`human-api`)
  Any answer is additive to the Stable `participants` prop.

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, product grouping algorithms, coordinate systems,
or family/system rules. It links to their owners.
