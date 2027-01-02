---
schema_version: 3
template_version: 7
kind: component
id: component:Comment
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-12-22
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility, testing]
verified_by:
  [
    packages/core/src/Comments/Comment.test.tsx,
    packages/core/src/theme/themingTargets.test.ts,
    apps/storybook/stories/CommentParts.stories.tsx,
    packages/core/src/Comments/__tests__/CommentThreadLine.a11y.browser.spec.ts,
  ]
modules: []
families: []
design_specs: []
architecture:
  [
    architecture:public-component-api,
    architecture:component-style-authoring,
    architecture:component-theming-surface,
    architecture:theme-tokens,
    architecture:react-component-runtime,
    architecture:component-test-sufficiency,
    architecture:knowledge-contracts,
  ]
contributing: []
system_specs: [spec:AST-020, spec:AST-029]
---

# Comment component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                         |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `name`, `avatar`, `time`, `children`, `actions`, plus `BaseProps<HTMLElement>` and `ref` on the comment article.                                                                 |
| Behavior                | One comment: an optional avatar column, a name line with the name, the time and the product's actions, then the body. Slots follow `component:ChatMessage`'s rule.               |
| End-user impact         | People reading a discussion see who wrote each comment and when, and a screen reader names each comment by its author and time.                                                  |
| Builder impact          | New component. The product maps over its own data and owns every handler; Comment holds no data and no state.                                                                    |
| Compatibility/readiness | New Core component; no change to Lab Comments.                                                                                                                                   |
| Review checks           | Reject data props, a provider, state, an Effect, reading or cloning slot elements, or a built-in edit, delete, resolve or reply behavior.                                        |
| Governing rules         | `architecture:public-component-api/INV1, INV3, INV5–INV6, INV8–INV9`; `architecture:component-theming-surface/INV3–INV6`; `component:ChatMessage` FR3 and DEC-1 (the slot rule). |

This table is a review projection; the body below is authoritative.

## Intent

Comment is the article for one comment in a discussion. It places the author's
avatar, the name, the time, the product's actions and the body, and names the
article. It holds no data: the product passes each part as a React node and owns
what happens when a person replies, edits, deletes or resolves.

Consumer syntax and examples belong in `Comments.doc.mjs`.

## Compatibility and migration

- Released default preserved: `yes` (new component)
- Compatibility class: new public component
- Controlled/uncontrolled behavior: not applicable; the component owns no
  value.
- Migration decision: none. Lab Comments stays as it is.

## Ownership boundary

**Owns**

- One `<article>` root with `tabIndex={-1}` and its public ref, DOM, data,
  ARIA, class and style passthrough.
- The avatar column, the name line (name, a separator, the time, then the
  actions at the line's end) and the body, in that order.
- The article's accessible name (AR1).
- The `comment` target, the private avatar mark, and its own segment of the thread line inside a `CommentThread` (FR5).

**Does not own / non-goals**

- Avatar appearance and size: the product passes the node, commonly
  `component:Avatar` (OQ1).
- The name's content: text, a `Link`, a `HoverCard` trigger or a badge, all
  the product's.
- Action buttons and what they do; edit, delete, resolve and reply.
- Comment data, data types, a provider, and history.
- Reactions, quotes, events and typing lines: a quote is Core `Blockquote` in
  `children`, and a typing line is Lab `ChatTypingIndicator` in the thread.

## Public concepts

| Concept      | Closed values or states                                   | Meaning                                           | Availability by variant/orientation/state | Default  | Owner                | Stability | Invalid-value behavior                                    |
| ------------ | --------------------------------------------------------- | ------------------------------------------------- | ----------------------------------------- | -------- | -------------------- | --------- | --------------------------------------------------------- |
| `name`       | any `ReactNode`                                           | Who wrote the comment; names the article          | every comment                             | required | caller               | stable    | renders no text: AR1 fallback                             |
| `avatar`     | renders content; renders nothing; skipped scalar; omitted | The author's picture                              | every comment                             | omitted  | caller               | stable    | skipped: no avatar, or the empty column in a thread (FR4) |
| `time`       | ISO string; epoch milliseconds                            | When it was written, shown as short relative time | every comment                             | required | caller               | stable    | invalid: `component:Timestamp` rules                      |
| `children`   | any `ReactNode`                                           | The body                                          | every comment                             | required | caller               | stable    | n/a — required                                            |
| `actions`    | renders content; renders nothing; skipped scalar; omitted | The product's buttons at the end of the name line | every comment                             | omitted  | caller               | stable    | skipped: no actions slot                                  |
| root surface | `ref`; DOM/data/ARIA props; `className`/`style`/`xstyle`  | Extends the article                               | every comment                             | omitted  | public component API | stable    | n/a                                                       |

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                                                                                   | Basis                                                                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| FR1 | Comment MUST render the avatar column, then a column holding the name line and the body. The name line MUST hold the name, a separator hidden from assistive technology, the time, and the actions at the line's inline end, in that order. | owner decision, 2026-12-22 (the parts gallery)                                                 |
| FR2 | `name`, `avatar` and `actions` MUST follow `component:ChatMessage`'s slot rule: `null`, booleans and `""` create no slot, any other value passes to React unchanged, and a wrapper whose content renders nothing collapses.                 | owner decision, 2026-12-22 (the avatar like Chat)                                              |
| FR3 | A plain-text `name` MUST draw in the body type at semibold. A `Link` with `type="inherit"` or a `HoverCard` trigger in `name` MUST draw in that same weight and color. A name longer than the line wraps; it does not cut off.              | owner decision, 2026-12-22 (a linked name with `Link type="inherit"`)                          |
| FR4 | Outside a `CommentThread`, a skipped `avatar` leaves no column. Inside a `CommentThread`, it leaves the empty avatar column so the indent and the thread line stay aligned.                                                                 | owner decision, 2026-12-22 (the parts gallery)                                                 |
| FR5 | The article MUST mark whether it has an avatar with a private attribute (`architecture:public-component-api` INV23), which the thread line reads; Comment exposes no public attribute for it.                                               | owner decision, 2026-12-22 (the thread line as drawn)                                          |
| FR6 | `time` MUST render through `component:Timestamp` with the `relative_short` format, in secondary color.                                                                                                                                      | owner decision, 2026-12-22 (the parts gallery)                                                 |
| FR7 | Comment MUST NOT read, clone or inspect its slot elements, and holds no state and no Effect.                                                                                                                                                | `architecture:react-component-runtime`; owner direction, 2026-12-22 (components only, no data) |
| FR8 | Accepted `ref`, DOM/data/ARIA props, `className`, `style` and `xstyle` MUST reach the article that carries the `comment` target, except `aria-labelledby`, which the component owns (AR1).                                                  | `architecture:public-component-api/INV5–INV6, INV8`                                            |

### Allowed variation

- **AV1 — Body.** `children` may be text, a `Blockquote`, rich content, an
  edit box, or any other product node.
- **AV2 — Name.** `name` may be text, a `Link`, a `HoverCard` trigger, or text
  with a badge or status beside it.
- **AV3 — Density geometry.** Gaps follow the theme's spacing scale.

### Representative states

| State                       | Required invariant                                                                             | Allowed variation |
| --------------------------- | ---------------------------------------------------------------------------------------------- | ----------------- |
| Name, avatar, time and body | FR1 order; the article is named by the name and the time                                       | Any product nodes |
| No avatar, outside a thread | No column                                                                                      | —                 |
| No avatar, inside a thread  | The empty column stays                                                                         | —                 |
| Linked name in a HoverCard  | Same weight and color as text; the card's content is not in the article's name, open or closed | Any card content  |
| Name with a badge           | The badge's text is part of the article's name (gap below)                                     | Any badge         |
| Long name                   | Wraps onto more lines                                                                          | —                 |
| Actions present             | At the name line's end                                                                         | Any buttons       |
| RTL                         | Avatar column and actions mirror                                                               | —                 |

### Transformation and precedence order

- **ORD1 — Accessible name.** The article references the name wrapper and the
  time through `aria-labelledby`. A caller `aria-labelledby` does not override
  it.

### Performance and resources

- **PR1 — No external resources.** Comment installs no listener, timer,
  observer, request or Effect. The time's own refresh belongs to
  `component:Timestamp`.

## Accessibility contract

- **AR1 — Naming.** The article is named by the rendered name and the time, in
  that order. A name that renders no text leaves the time alone as the name.
- **AR2 — HoverCard content stays out.** A `HoverCard` in `name` contributes
  only its trigger's text to the article's name; the card's content never
  joins it, open or closed.
- **AR3 — Focusable for the product.** The article takes `tabIndex={-1}`, so a
  product can move focus to it (for example after an edit is saved) without
  adding a Tab stop.
- **AR4 — Tab stops.** Comment adds no Tab stop of its own. The time adds one,
  the Timestamp's card with the full date; the actions add their own. The docs
  show the built-in Avatar with `tooltip={false}`, since the name sits beside
  it.
- **AR5 — No inspection.** Slot content is never inspected, cloned or executed;
  collapse follows the rendered DOM.

AR1 limit: a badge or status inside `name` becomes part of the comment's accessible
name ("Tomás Ruiz Editor 23h ago"). Comment has no separate slot for it.

## Design relationships

| Anatomy or state | Design requirement                    | Representation authority                       | Hierarchy role | Component contract |
| ---------------- | ------------------------------------- | ---------------------------------------------- | -------------- | ------------------ |
| Avatar column    | 28 px, top-aligned with the name line | owner decision, 2026-12-22 (the parts gallery) | supporting     | FR1, FR4           |
| Name             | Body type, semibold                   | owner decision, 2026-12-22                     | content        | FR3                |
| Time             | Short relative time, secondary color  | owner decision, 2026-12-22                     | supporting     | FR6                |
| Actions          | End of the name line                  | owner decision, 2026-12-22                     | supporting     | FR1                |

### Theming reachability

| Anatomy part  | Disposition                                                                     |
| ------------- | ------------------------------------------------------------------------------- |
| Comment root  | `target` — `comment`, on the article.                                           |
| Avatar        | `delegatesTo` the supplied node, commonly `avatar`.                             |
| Name          | `none` — the product's node; a plain-text name draws in the semibold body type. |
| Time          | `delegatesTo` `component:Timestamp`.                                            |
| Actions, body | `delegatesTo` the product's nodes.                                              |

## Family and system relationships

- `component:CommentThread` groups a first comment and its replies, draws the
  thread line and keeps the empty avatar column (FR4).
- `component:ChatMessage` owns the slot rule Comment follows (DEC-1 there).
- `component:Timestamp` owns the time's text, card and refresh.

## Verification map

| Contract         | Verification                                                                                                                                        | Representative states                                                              | Mutation or failure expectation                                           | Audit section            |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------ |
| FR1–FR2, FR4–FR5 | `Comment.test.tsx` slot, skipped-value, empty-wrapper and avatar-mark cases; `CommentThreadLine.a11y.browser.spec.ts`                               | all slots; skipped values (`null`, booleans, `""`, 0); inside and outside a thread | An empty wrapper, a lost column in a thread, or a wrong avatar mark fails | `audit:Comment/behavior` |
| FR3              | `CommentThreadLine.a11y.browser.spec.ts` long-name case. Evidence gap: no test reads the weight of a plain, `Link type="inherit"` or HoverCard name | long name                                                                          | A cut-off name fails                                                      | `audit:Comment/visual`   |
| AR1–AR2          | `Comment.test.tsx` naming cases. Evidence gap: no test covers a HoverCard name, open or closed, or an empty name                                    | name and time; time as milliseconds and as ISO                                     | A missing name or time fails                                              | `audit:Comment/a11y`     |
| FR7, PR1         | source review                                                                                                                                       | —                                                                                  | An Effect, state, or a read of a slot element's props fails               | `audit:Comment/behavior` |
| FR8              | `Comment.test.tsx`; `themingTargets.test.ts`                                                                                                        | ref; data prop; class; style                                                       | Passthrough off the article fails                                         | `audit:Comment/theming`  |

## Decision log

- **DEC-1 — Components only.** (`cixzhang`, 2026-12-22) Comment takes nodes,
  not data: no `author` object, no comment data type, no provider. `name` and
  `avatar` are React nodes, as on `component:ChatMessage`, so a name can be a
  link or a hover card. Rejected: an `author` object with `name` and `src`,
  which holds data and cannot carry a link, a hover card or a badge.

## Open questions

- **OQ1 — Should Comment size the avatar it is given?** (`human-api`)
  `component:Avatar` reads no size from context, so each avatar repeats
  `size={28}`. A size context would change Avatar's public behavior; this
  record leaves the size with the product.

## Content boundary

This file does not duplicate consumer prop tables or examples, audit scores,
or shared-system rules.
