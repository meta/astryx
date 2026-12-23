---
schema_version: 3
template_version: 7
kind: component
id: component:CommentThread
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-12-22
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility, testing]
verified_by:
  [
    packages/core/src/Comments/CommentThread.test.tsx,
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

# CommentThread component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public contract         | `children`, `composer`, `label`, plus `BaseProps<HTMLDivElement>` and `ref` on the thread group.                                                       |
| Behavior                | Groups a first comment and its replies, in the order given, draws the thread line between avatars, and places an optional reply box after the replies. |
| End-user impact         | People see which replies belong to which comment, and a screen reader announces each thread as one named group.                                        |
| Builder impact          | New component. The product passes `Comment`s as children and decides when a reply box shows.                                                           |
| Compatibility/readiness | New Core component; no change to Lab Comments.                                                                                                         |
| Review checks           | Reject reading children's props, cloning children, state, an Effect, or a built-in reply, resolve or collapse behavior.                                |
| Governing rules         | `architecture:public-component-api/INV1, INV3, INV5–INV6, INV8–INV9`; `architecture:component-theming-surface/INV3–INV6`; `component:Comment` FR4–FR5. |

This table is a review projection; the body below is authoritative.

## Intent

CommentThread groups one discussion: the first comment, then its replies, then
an optional reply box. It draws the line that joins the avatars. It holds no
data and no state; the product maps over its own thread and decides when the
reply box shows.

## Compatibility and migration

- Released default preserved: `yes` (new component)
- Compatibility class: new public component
- Controlled/uncontrolled behavior: not applicable.
- Migration decision: none.

## Ownership boundary

**Owns**

- One `role="group"` root with `tabIndex={-1}`, named by `label`, and its
  public ref, DOM, data, ARIA, class and style passthrough.
- The order: children as given, then the `composer` slot.
- The thread line, and the empty avatar column a reply without an avatar keeps
  (`component:Comment` FR4).
- The `comment-thread` target.

**Does not own / non-goals**

- Which comment is first: the first child is first, by position.
- When the reply box shows, and what posting does.
- Resolve, collapse, unread state, and history.

## Public concepts

| Concept      | Closed values or states                                  | Meaning                                                                 | Availability by variant/orientation/state | Default                                          | Owner                | Stability | Invalid-value behavior |
| ------------ | -------------------------------------------------------- | ----------------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------ | -------------------- | --------- | ---------------------- |
| `children`   | `Comment`s and other rows                                | The first comment, then its replies, then any row such as a typing line | every thread                              | required                                         | caller               | stable    | n/a — required         |
| `composer`   | renders content; skipped scalar; omitted                 | A reply box after the replies                                           | every thread                              | omitted                                          | caller               | stable    | skipped: no slot       |
| `label`      | string                                                   | The group's accessible name                                             | every thread                              | `@astryx.commentThread.label` ("Comment thread") | caller/component     | stable    | n/a                    |
| root surface | `ref`; DOM/data/ARIA props; `className`/`style`/`xstyle` | Extends the group                                                       | every thread                              | omitted                                          | public component API | stable    | n/a                    |

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                | Basis                                                               |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| FR1 | CommentThread MUST render its children in the order given, then the `composer` slot. `composer` follows `component:ChatMessage`'s slot rule.                                                                                                                                                                                                                                                             | owner decision, 2026-12-22 (the parts gallery)                      |
| FR2 | The thread line MUST run unbroken from under one comment's avatar to the next comment's avatar, with the same gap at every avatar, straight through a comment without an avatar, and end at the last comment, so the reply box gets no line. The line MUST read only each comment's private avatar mark (`component:Comment` FR5) and its next sibling, through CSS; each comment draws its own segment. | owner decision, 2026-12-22 (the thread line as drawn)               |
| FR3 | A `Comment` inside the thread with no avatar MUST keep the empty avatar column (`component:Comment` FR4).                                                                                                                                                                                                                                                                                                | owner decision, 2026-12-22                                          |
| FR4 | A Lab `ChatTypingIndicator` placed as the thread's last row MUST sit with its dots centred under the avatar column and its text where comment text starts. The thread sets the indicator's dots-column width to the avatar column. The line leads into it as into a row without an avatar.                                                                                                               | owner decision, 2026-12-22 (the typing row as drawn)                |
| FR5 | CommentThread MUST NOT read, clone or inspect its children, and holds no state and no Effect.                                                                                                                                                                                                                                                                                                            | `architecture:react-component-runtime`; owner direction, 2026-12-22 |
| FR6 | Accepted `ref`, DOM/data/ARIA props, `className`, `style` and `xstyle` MUST reach the group that carries the `comment-thread` target, except `aria-label`, which `label` sets.                                                                                                                                                                                                                           | `architecture:public-component-api/INV5–INV6, INV8`                 |

### Allowed variation

- **AV1 — Rows.** Children may be `Comment`s, a typing line, or other rows
  the product builds.
- **AV2 — Line geometry.** Width and gap follow the theme's tokens.

### Representative states

| State                     | Required invariant                                                           | Allowed variation     |
| ------------------------- | ---------------------------------------------------------------------------- | --------------------- |
| One comment, no replies   | No line                                                                      | —                     |
| First comment and replies | Line from avatar to avatar, ending at the last comment                       | Any number of replies |
| A reply without an avatar | Empty column kept; the line runs straight through                            | —                     |
| Typing line last          | Dots under the avatar column; one announcement (`component:CommentList` AR2) | —                     |
| Reply box shown           | After the replies, with no line                                              | Any composer          |
| RTL                       | Line and column mirror                                                       | —                     |

### Performance and resources

- **PR1 — No external resources.** No listener, timer, observer, request or
  Effect. The line is CSS only, with no nested `:has()`.

## Accessibility contract

- **AR1 — One named group.** The root is `role="group"` named by `label`.
- **AR2 — Focusable for the product.** The root takes `tabIndex={-1}`, so after
  a product deletes a comment it can move focus to the thread in one line,
  without adding a Tab stop. The docs show that pattern.
- **AR3 — No keyboard model.** The thread adds no Tab stop and no keys.
- **AR4 — No inspection.** Children are never inspected or cloned.

## Design relationships

| Anatomy or state | Design requirement                             | Representation authority                       | Hierarchy role | Component contract |
| ---------------- | ---------------------------------------------- | ---------------------------------------------- | -------------- | ------------------ |
| Thread line      | Joins avatars, ends at the last comment        | owner decision, 2026-12-22 (the parts gallery) | structure      | FR2                |
| Empty column     | Keeps the indent for a reply without an avatar | owner decision, 2026-12-22                     | structure      | FR3                |
| Typing row       | Dots under the avatar column                   | owner decision, 2026-12-22                     | supporting     | FR4                |

### Theming reachability

| Anatomy part       | Disposition                                                    |
| ------------------ | -------------------------------------------------------------- |
| Thread root        | `target` — `comment-thread`, on the group.                     |
| Thread line        | `none` — drawn by each comment inside the thread, from tokens. | `none` — drawn by the root's CSS from tokens. |
| Comments, composer | `delegatesTo` `component:Comment` and the supplied composer.   |

## Family and system relationships

- `component:Comment` marks whether it has an avatar, draws its segment of the line, and keeps the empty column.
- `component:CommentList` lists threads and owns the announcement.
- Lab `ChatTypingIndicator` owns the typing row's content.

## Verification map

| Contract     | Verification                                                                                                                                              | Representative states                                                                          | Mutation or failure expectation                    | Audit section                  |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------- | ------------------------------ |
| FR1, FR3     | `CommentThreadLine.a11y.browser.spec.ts` (a reply without an avatar keeps the text start). Evidence gap: no test asserts child order or the composer slot | replies; reply box; a reply without an avatar                                                  | A lost column fails                                | `audit:CommentThread/behavior` |
| FR2, FR4     | `CommentThreadLine.a11y.browser.spec.ts` (Chromium; CI's WebKit project)                                                                                  | line at each avatar, through a row without one, into a typing row; no line under the reply box | A gap, a break, or a line under the composer fails | `audit:CommentThread/visual`   |
| AR1–AR2      | `CommentThread.test.tsx` group-name, focus and Tab-stop cases                                                                                             | the label; focus by script                                                                     | A missing name, or a Tab stop, fails               | `audit:CommentThread/a11y`     |
| FR5–FR6, PR1 | source review; `themingTargets.test.ts`                                                                                                                   | —                                                                                              | State, an Effect, or reading children fails        | `audit:CommentThread/behavior` |

## Decision log

- **DEC-1 — Position decides the first comment.** (`cixzhang`, 2026-12-22) The
  first child is the first comment and the rest are replies, as the product
  maps `[thread, ...replies]`. Rejected: a `comment` prop beside `replies`,
  which needs data or reads elements.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables or examples, audit scores,
or shared-system rules.
