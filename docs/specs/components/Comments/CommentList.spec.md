---
schema_version: 3
template_version: 7
kind: component
id: component:CommentList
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
    packages/core/src/Comments/CommentList.test.tsx,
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

# CommentList component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                    |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `children`, `emptyState`, `onLoadOlder`, `label`, `density`, plus `ref`.                                                                                    |
| Behavior                | A thin wrapper over `component:ChatMessageList`: a polite log of threads, an empty state when no child renders, and an optional load-older call at the top. |
| End-user impact         | Screen reader users hear new comments once, in order; people with no comments see an invitation instead of a blank panel.                                   |
| Builder impact          | New component. Takes children, as `ChatMessageList` does; no data props.                                                                                    |
| Compatibility/readiness | New Core component; no change to Lab Comments.                                                                                                              |
| Review checks           | Reject data props, a second empty-state mechanism, new state or Effects beyond `ChatMessageList`'s own, or reading children's props.                        |
| Governing rules         | `component:ChatMessageList` FR1, FR4, FR6; `architecture:public-component-api`.                                                                             |

This table is a review projection; the body below is authoritative.

## Intent

CommentList is the list of threads in a comment panel. It reuses
`component:ChatMessageList` for the log semantics, the empty state and loading
older items, with comment wording and comment spacing. It adds no state.

## Compatibility and migration

- Released default preserved: `yes` (new component)
- Compatibility class: new public component
- Controlled/uncontrolled behavior: not applicable.
- Migration decision: none.

## Ownership boundary

**Owns**

- Passing `children`, `emptyState`, `onLoadOlder` (as `scrollToTopAction`),
  `density` and a comment-sized gap to `ChatMessageList`.
- The log's accessible name from `label`.

**Does not own / non-goals**

- Log semantics, the empty-state rule, the top sentinel and its observer:
  `component:ChatMessageList` owns them.
- Thread order and paging data: the product's.
- Scroll position: `component:CommentLayout` and `component:ChatLayout`.

## Public concepts

| Concept       | Closed values or states         | Meaning                                | Availability by variant/orientation/state | Default                                  | Owner            | Stability | Invalid-value behavior          |
| ------------- | ------------------------------- | -------------------------------------- | ----------------------------------------- | ---------------------------------------- | ---------------- | --------- | ------------------------------- |
| `children`    | `CommentThread`s and other rows | The threads                            | every list                                | omitted                                  | caller           | stable    | none renders: empty state       |
| `emptyState`  | `ReactNode`; omitted            | Shown when no child renders            | empty list                                | omitted                                  | caller           | stable    | omitted: nothing shows          |
| `onLoadOlder` | async function; omitted         | Called when the reader reaches the top | when supplied                             | omitted                                  | caller           | stable    | omitted: no sentinel            |
| `label`       | string                          | The log's accessible name              | every list                                | `@astryx.commentList.label` ("Comments") | caller/component | stable    | n/a                             |
| `density`     | `compact`; `balanced`           | Spacing                                | every list                                | `compact`                                | caller           | stable    | closed union; rejected by types |

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                                             | Basis                                                               |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| FR1 | CommentList MUST render through `component:ChatMessageList`, so the root is a polite log (FR1 there), named by `label`.                                                                               | owner decision, 2026-12-22 (the parts gallery)                      |
| FR2 | `emptyState` MUST show only when no child renders: children that are nullish, `false`, or an empty array (`component:ChatMessageList` FR4). Any child that renders, a typing line included, hides it. | owner decision, 2026-12-22 (the empty state only on the list)       |
| FR3 | `onLoadOlder` MUST be passed as `scrollToTopAction` (`component:ChatMessageList` FR6).                                                                                                                | owner decision, 2026-12-22                                          |
| FR4 | CommentList MUST add no state and no Effect of its own and MUST NOT read children's props.                                                                                                            | `architecture:react-component-runtime`; owner direction, 2026-12-22 |

### Representative states

| State                         | Required invariant               | Allowed variation |
| ----------------------------- | -------------------------------- | ----------------- |
| Threads                       | Rendered in order inside the log | Any number        |
| No threads, empty state given | Empty state shows                | Any node          |
| Only a typing line            | Empty state hidden               | —                 |
| `onLoadOlder` given           | Spinner at the top while it runs | —                 |

### Performance and resources

- **PR1 — Reuse.** The only observer is `ChatMessageList`'s top sentinel,
  present only with `onLoadOlder`.

## Accessibility contract

- **AR1 — Log.** New threads and replies are announced politely, once, by the
  log.
- **AR2 — One announcement for typing.** Inside the log a Lab
  `ChatTypingIndicator` does not announce itself, so only the log announces it.
- **AR3 — Product announcements.** A posted or failed comment the log cannot
  see (an edit saved in place, a failed post) is the product's to announce.
  The docs show the pattern with Core's `useAnnounce`.

## Design relationships

No component-local design decision is recorded.

### Theming reachability

| Anatomy part | Disposition                                                      |
| ------------ | ---------------------------------------------------------------- |
| List root    | `delegatesTo` `chat-message-list` (`component:ChatMessageList`). |

## Family and system relationships

- `component:ChatMessageList` owns every behavior CommentList passes through.
- `component:CommentLayout` places the list above the composer.

## Verification map

| Contract | Verification                                                                                                                                                                                                 | Representative states                               | Mutation or failure expectation                                               | Audit section                |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------- | ----------------------------------------------------------------------------- | ---------------------------- |
| FR1–FR3  | `CommentList.test.tsx` log-name, empty-state and `onLoadOlder` cases. Evidence gap: no test covers a typing line alone hiding the empty state                                                                | threads; empty; `onLoadOlder` from the top sentinel | A second empty state, a missing log name, or `onLoadOlder` not run once fails | `audit:CommentList/behavior` |
| AR1–AR2  | None in this record; `component:ChatMessageList` FR1 and Lab's `ChatTypingIndicator` own the announcements. Evidence gap: no Comments test covers a new reply's announcement or a single typing announcement | —                                                   | —                                                                             | `audit:CommentList/a11y`     |
| FR4      | source review                                                                                                                                                                                                | —                                                   | State, an Effect, or reading children fails                                   | `audit:CommentList/behavior` |

## Decision log

- **DEC-1 — The empty state lives on the list.** (`cixzhang`, 2026-12-22) The
  list knows whether it has threads, so `emptyState` is its prop alone.
  Rejected: an empty state on `CommentLayout` too, which cannot see whether the
  list renders anything.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables or examples, audit scores,
or shared-system rules.
