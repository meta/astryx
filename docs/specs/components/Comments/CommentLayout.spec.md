---
schema_version: 3
template_version: 7
kind: component
id: component:CommentLayout
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang, imdreamrunner]
review_triggers:
  [public-api, behavior, layout, theming, accessibility, interaction, testing]
verified_by:
  [
    packages/core/src/Comments/CommentList.test.tsx,
    packages/core/src/Comments/Comment.test.tsx,
    apps/storybook/stories/Comments.stories.tsx,
    packages/cli/assets/templates/blocks/components/CommentList/CommentsShowcase.tsx,
    scripts/check-knowledge.mjs,
  ]
modules: []
families: []
design_specs: []
architecture:
  [
    architecture:component-test-sufficiency,
    architecture:component-theming-surface,
    architecture:public-component-api,
    architecture:react-component-runtime,
  ]
contributing: []
system_specs: [spec:AST-002, spec:AST-017, spec:AST-086]
---

# CommentLayout component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                             |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `CommentLayout` and `CommentLayoutProps` from `@astryxdesign/core`.                                                                                                  |
| Behavior                | The shell of a comments pane: it fills its container, scrolls the `CommentList` it holds, docks `composer` after it, and shows `emptyState` while the list is empty. |
| End-user impact         | People scroll the conversation while the composer stays in reach at the end of the pane.                                                                             |
| Builder impact          | Callers hold a `CommentList` as children, pass a `CommentComposer` as `composer`, and wrap both in a `CommentsProvider` so they share one behavior.                  |
| Compatibility/readiness | Additive Core export; Lab does not export it (`component:CommentList` FR12).                                                                                         |
| Review checks           | Reject a behavior prop on the layout, a render or replacement prop, a layout number, and a composer inside the log.                                                  |
| Governing rules         | `architecture:public-component-api` (INV2 naming, INV33 composed patterns) and `spec:AST-086` (status announcements).                                                |

This table is a review projection; the body below is authoritative.

## Intent

A comments pane is a side panel or section that shows the conversation about
one item and keeps the composer in reach. The layout is that shell, slot for
slot as `ChatLayout` is for a chat, so a product that knows one shell knows
the other, and the list stays one part that works with or without it.

## Compatibility and migration

- Released default preserved: not yet released in Core
- Compatibility class: additive Core export; Lab does not export it
  (`component:CommentList` FR12)
- Controlled/uncontrolled behavior: the layout holds no data and no state of
  its own; the list and the provider own the comments and their behavior
- Migration decision: import from `@astryxdesign/core` (`component:CommentList`
  FR12)

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- Filling its container and scrolling the log it holds, through the core `ChatLayout`.
- Docking the `composer` it receives after the log, outside the log region.
- The empty state while the log is empty: the localized default, the product's `emptyState`, or nothing for `null`.
- The spacing of the pane through `density`.

**Does not own / non-goals**

- The comments, their order and the log region — owned by `component:CommentList`.
- The viewer, the actions, drafts and selection — owned by `CommentsProvider` or by the parts' own props (`component:CommentList` FR10).
- The composer's input — owned by `component:CommentComposer`.
- A scroll button or an external scroll container — no comments pane uses them.

## Public concepts

Consumer prop syntax and examples remain in `CommentLayout.doc.mjs`.

| Concept     | Closed values or states                 | Meaning                                                     | Availability by variant/orientation/state | Default           | Owner   | Stability | Invalid-value behavior |
| ----------- | --------------------------------------- | ----------------------------------------------------------- | ----------------------------------------- | ----------------- | ------- | --------- | ---------------------- |
| Composer    | present, absent                         | a composer docked after the log, or none                    | every layout                              | absent            | product | Stable    | absent docks nothing   |
| Empty state | default, product element, none (`null`) | what shows in place of the log while it holds no comments   | every layout                              | localized default | product | Stable    | `null` shows nothing   |
| Density     | `compact`, `balanced`                   | the spacing between threads and around the log and composer | every layout                              | `balanced`        | product | Stable    | closed union           |

## Behavioral and layout contract

Draft requirements identify their basis so observed code is not mistaken for an
intentional decision. A `current` contract contains no unresolved rows.

| ID  | Candidate invariant                                                                                                                                                                                                                    | Basis                               | Draft review state |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | ------------------ |
| FR1 | The layout MUST fill its container and scroll the log it holds as `children`; a `CommentList` inside it MUST be the pane's scrolling log.                                                                                              | composition ruling, pending record  | verify             |
| FR2 | The layout MUST dock the `composer` it receives after the log, outside the log region; without `composer` the pane has no new-comment composer.                                                                                        | composition ruling, pending record  | verify             |
| FR3 | While the log holds no comments, the layout MUST show `emptyState`: the localized "No comments yet" when it is left out, which invites a first comment only when a composer is docked and the viewer can post, and nothing for `null`. | composition ruling, pending record  | verify             |
| FR4 | The layout MUST take only `children`, `composer`, `emptyState`, `density` and its root props: no behavior prop, render or replacement prop, or layout number.                                                                          | `architecture:public-component-api` | human decision     |
| FR5 | The layout MUST combine `xstyle`, `className` and `style` on its root, forward its ref and neutral DOM props, and reflect `density` on the `comment-layout` theming target.                                                            | `architecture:public-component-api` | verify             |

### Allowed variation

- **AV1 — Size.** Callers give the layout a definite height; the log scrolls inside it.
- **AV2 — Slots.** Callers pass their own composer and empty state elements.

### Representative states

| State       | Required invariant                                           | Allowed variation       |
| ----------- | ------------------------------------------------------------ | ----------------------- |
| Empty       | the empty state in place of the threads, the composer docked | product empty state     |
| Long        | the log scrolls; the composer stays docked                   | thread content          |
| No composer | the log fills the pane                                       | read-only or no posting |

### Transformation and precedence order

- **ORD1 — Empty state.** The product's `emptyState`, else the localized default; `null` shows nothing.

### Performance and resources

- **PR1 — No observers of its own.** The layout adds no observer or timer beyond those of the core `ChatLayout`.

Current measurements belong in the audit record; this subsection owns only
durable constraints and their verification target.

## Accessibility contract

- **AR1 — Composer outside the log.** The docked composer sits after the log in reading and focus order, outside the log region, so the text a person types is not announced as new content.
- **AR2 — First comment.** The log stays mounted while it is empty, so the first comment that arrives is announced (`component:CommentList` AR1).

## Design relationships

| Anatomy or state | Design requirement                          | Representation authority | Hierarchy role | Component contract |
| ---------------- | ------------------------------------------- | ------------------------ | -------------- | ------------------ |
| Log              | Scrolls inside the pane                     | current implementation   | prominent      | FR1                |
| Composer         | Docked after the log behind a frosted layer | current implementation   | prominent      | FR2                |
| Empty state      | Centered in place of the threads            | current implementation   | supporting     | FR3                |

The layout paints the `comment-layout` target; the list it holds paints
`comment-list`.

## Family and system relationships

- `component:CommentList` is the log the layout holds; on its own the list takes its content height.
- `component:CommentComposer` is the composer the layout docks.
- The core `ChatLayout` supplies the scrolling and the dock; the layout takes its `children`, `composer`, `emptyState` and `density` slots.
- `spec:AST-086` owns how the log announces new comments.

## Verification map

| Contract     | Verification                                                    | Representative states                         | Mutation or failure expectation                                       | Audit section                  |
| ------------ | --------------------------------------------------------------- | --------------------------------------------- | --------------------------------------------------------------------- | ------------------------------ |
| FR1–FR3, AR1 | `CommentList.test.tsx` and `Comment.test.tsx` composition cases | empty, long, no composer, product empty state | a composer inside the log, or a missing or doubled empty state, fails | `audit:CommentLayout/behavior` |
| FR4, FR5     | public-API report and the probe theme check                     | root passthrough and reflected density        | a behavior prop, a dropped input or an unreflected density fails      | `audit:CommentLayout/api`      |
| AR2          | `CommentList.test.tsx`                                          | empty, then a first comment                   | a log mounted only once comments exist fails                          | `audit:CommentLayout/behavior` |

## Decision log

### DEC-1 — The pane shell matches ChatLayout

**Reference:** `component:CommentLayout/DEC-1`
**Decider:** pending engineering-owner approval

The comments pane is a `CommentList` inside a `CommentLayout` that takes the
log as `children`, with `composer`, `emptyState` and `density`, the names
`ChatLayout` uses. A list on its own is embedded at its content height.
Rejected: a `layout` and a `composerPosition` prop on the list.

## Open questions

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
