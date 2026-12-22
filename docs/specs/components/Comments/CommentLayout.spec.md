---
schema_version: 3
template_version: 7
kind: component
id: component:CommentLayout
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-12-22
owners: [cixzhang]
review_triggers:
  [public-api, behavior, layout, scrolling, accessibility, testing]
verified_by:
  [
    packages/core/src/Comments/CommentLayout.test.tsx,
    apps/storybook/stories/CommentParts.stories.tsx,
  ]
modules: []
families: []
design_specs: []
architecture:
  [
    architecture:public-component-api,
    architecture:component-style-authoring,
    architecture:component-theming-surface,
    architecture:react-component-runtime,
    architecture:component-test-sufficiency,
    architecture:knowledge-contracts,
  ]
contributing: []
system_specs: [spec:AST-020, spec:AST-029]
---

# CommentLayout component contract

## Contract at a glance

| Area                    | Contract                                                                                      |
| ----------------------- | --------------------------------------------------------------------------------------------- |
| Public contract         | `children`, `composer`, `scrollRef`, `density`, plus `ref` and `className`.                   |
| Behavior                | A thin wrapper over `component:ChatLayout`: the comment list scrolls above a docked composer. |
| End-user impact         | People reading a comment panel keep the composer in reach while the comments scroll.          |
| Builder impact          | New component. Takes children, as `ChatLayout` does.                                          |
| Compatibility/readiness | New Core component; no change to Lab Comments.                                                |
| Review checks           | Reject an empty state here, data props, or state and Effects beyond `ChatLayout`'s own.       |
| Governing rules         | `component:ChatLayout`; `architecture:public-component-api`.                                  |

This table is a review projection; the body below is authoritative.

## Intent

CommentLayout is the frame of a comment panel: a scrolling area for a
`CommentList` and a composer docked below it. It reuses `component:ChatLayout`
and adds comment density.

## Compatibility and migration

- Released default preserved: `yes` (new component)
- Compatibility class: new public component
- Controlled/uncontrolled behavior: not applicable.
- Migration decision: none.

## Ownership boundary

**Owns**

- Passing `children`, `composer`, `scrollRef` and `density` to `ChatLayout`.

**Does not own / non-goals**

- Scrolling, the scroll-to-latest button and its one state: `component:ChatLayout`.
- The empty state: `component:CommentList` (its DEC-1).

## Public concepts

| Concept     | Closed values or states | Meaning                               | Availability by variant/orientation/state | Default   | Owner  | Stability | Invalid-value behavior          |
| ----------- | ----------------------- | ------------------------------------- | ----------------------------------------- | --------- | ------ | --------- | ------------------------------- |
| `children`  | a `CommentList`         | The scrolling content                 | every layout                              | omitted   | caller | stable    | n/a                             |
| `composer`  | `ReactNode`             | The docked composer                   | every layout                              | required  | caller | stable    | n/a                             |
| `scrollRef` | ref object; omitted     | The scroll container, for the product | every layout                              | omitted   | caller | stable    | n/a                             |
| `density`   | `compact`; `balanced`   | Spacing                               | every layout                              | `compact` | caller | stable    | closed union; rejected by types |

## Behavioral and layout contract

| ID  | Invariant                                                                                                                       | Basis                                                               |
| --- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| FR1 | CommentLayout MUST render through `component:ChatLayout`, with `children` in the scrolling area and `composer` docked below it. | owner decision, 2026-12-22 (the parts gallery)                      |
| FR2 | It MUST have no empty-state prop.                                                                                               | owner decision, 2026-12-22 (the empty state only on the list)       |
| FR3 | It MUST add no state and no Effect of its own.                                                                                  | `architecture:react-component-runtime`; owner direction, 2026-12-22 |

Gap: the panel opens scrolled to the newest comment, as a chat does
(`component:ChatLayout`). A document's comment panel often reads from the top;
CommentLayout has no way to open there.

### Representative states

| State             | Required invariant                      | Allowed variation |
| ----------------- | --------------------------------------- | ----------------- |
| List and composer | List scrolls; composer stays docked     | Any list length   |
| Long list         | Opens at the newest comment (gap above) | —                 |

### Performance and resources

- **PR1 — Reuse.** CommentLayout's state and observers are `ChatLayout`'s.

## Accessibility contract

- **AR1 — Inherited.** Scroll, focus and the scroll-to-latest button follow
  `component:ChatLayout`.

## Design relationships

No component-local design decision is recorded.

### Theming reachability

| Anatomy part | Disposition                                           |
| ------------ | ----------------------------------------------------- |
| Layout root  | `delegatesTo` `chat-layout` (`component:ChatLayout`). |

## Family and system relationships

- `component:ChatLayout` owns every behavior CommentLayout passes through.
- `component:CommentList` and `component:CommentComposer` fill it.

## Verification map

| Contract | Verification                                         | Representative states        | Mutation or failure expectation                             | Audit section                  |
| -------- | ---------------------------------------------------- | ---------------------------- | ----------------------------------------------------------- | ------------------------------ |
| FR1–FR3  | `CommentLayout.test.tsx`; `CommentParts.stories.tsx` | list and composer; long list | A composer that scrolls away, or an empty-state prop, fails | `audit:CommentLayout/behavior` |

## Decision log

None.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables or examples, audit scores,
or shared-system rules.
