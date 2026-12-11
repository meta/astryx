---
schema_version: 3
template_version: 7
kind: component
id: component:CommentList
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
    packages/core/src/Comments/CommentsProvider.test.tsx,
    packages/core/src/Comments/Comment.test.tsx,
    packages/core/src/Comments/icons.test.tsx,
    packages/core/src/Comments/__tests__/CommentList.a11y.chromium.spec.ts,
    packages/lab/src/promotedComponents.test.ts,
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
    architecture:internationalization,
    architecture:interaction-modality,
    architecture:public-component-api,
    architecture:react-component-runtime,
  ]
contributing: []
system_specs:
  [spec:AST-002, spec:AST-017, spec:AST-085, spec:AST-086, spec:AST-087]
---

# CommentList component contract

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/lab/src/promotedComponents.test.ts",
    "packages/core/src/privateAttributes/commentThread.stylex.ts",
    "packages/core/src/privateAttributes/commentAction.stylex.ts",
    "packages/core/src/privateAttributes/commentMoreMenu.stylex.ts",
    "packages/core/src/privateAttributes/commentHistory.stylex.ts"
  ]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                          |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `CommentList`, `CommentListProps`, `CommentsProvider`, `CommentsProviderProps`, `CommentEvent`, `CommentEventProps`, `DEFAULT_COMMENT_REACTIONS`, `COMMENT_ICON_KEYS`, and the family's data types from `@astryxdesign/core`. `CommentThread`, `Comment` and `CommentComposer` have their own records.                                            |
| Behavior                | Threads and activity events in time order, in a log region named for the list: the scrolling log of a `CommentLayout`, or a log at its content height on its own. `CommentsProvider` holds the owned behavior every part shares: the viewer, the mode, the actions, drafts, selection, edit history, failures and the dialogs.                    |
| End-user impact         | People read, post, reply, react, edit, delete and resolve comments with the keyboard, pointer or touch, and focus never drops to the page after a change.                                                                                                                                                                                         |
| Builder impact          | Callers pass controlled threads and events, a viewer, and a callback for each action they allow. They place their own parts as children to arrange the timeline themselves, hold the list in a `CommentLayout` for a pane, and place a `CommentComposer` as its first child for a composer before the threads.                                    |
| Compatibility/readiness | Additive Core export. `@astryxdesign/lab` keeps no copy and no export of the family (FR12).                                                                                                                                                                                                                                                       |
| Review checks           | Reject a list that mutates host data, a host selection change that moves focus or opens a composer, focus that drops to the page after a change, a failure without its own Banner, a live region for content the log already delivers, typing that reaches the log, a render or replacement prop, and an import of a component that stays in Lab. |
| Governing rules         | `architecture:public-component-api` (INV2 naming, INV33 composed patterns), `architecture:react-component-runtime`, `architecture:internationalization`, `spec:AST-017` FR29 and FR29a (lifecycle), `spec:AST-085` (focusable disabled controls) and `spec:AST-086` (status announcements).                                                       |

This table is a review projection; the body below is authoritative.

## Intent

A comment list is the conversation about one document, task or record: its
threads, their replies and its activity.
It gives every product the same comment reading, writing and recovery behavior
while the product keeps its data, transport and authorization, and it is built
from parts the product can arrange itself.

## Compatibility and migration

- Released default preserved: not yet released in Core; the Lab parts keep
  their props and defaults
- Compatibility class: additive Core export; Lab keeps no copy and no export
  of the family (FR12)
- Controlled/uncontrolled behavior: the threads, events and every mutation are
  controlled by the host; the open thread is controlled through
  `selectedThreadId` and `onSelectedThreadChange`, or kept by the family when
  `selectedThreadId` is left out
- Migration decision: import from `@astryxdesign/core` (FR12)

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The timeline: threads and activity events in time order, the empty state, the loading state, Load earlier comments and the load failure.
- Which thread is open when the host leaves `selectedThreadId` out, and scrolling a host-selected thread into view.
- The dialogs threads open: the delete confirmation and the edit history.
- Pending, failure and Retry presentation for each action, focus after every change, and the announcements of failures and progress.
- Four private attributes, each written only by its owner module under
  `packages/core/src/privateAttributes/`: `data-astryx-comment-thread`
  (`commentThread.stylex.ts`) marks each thread's surface with its id, so a
  delete moves focus to the next thread (FR5); `data-astryx-comment-action`
  (`commentAction.stylex.ts`) and `data-astryx-comment-more-menu`
  (`commentMoreMenu.stylex.ts`) mark a comment's header actions and more menu,
  so focus moves to the control that replaced the pressed one;
  `data-astryx-comment-history` (`commentHistory.stylex.ts`) marks the Edited
  control that focus returns to when the edit history closes. The family
  writes no other `data-*` attribute beyond the theming targets' reflected
  props (`architecture:public-component-api` DEC-2).

**Does not own / non-goals**

- Thread data, unread state, resolution, authorization, transport and persistence — owned by the product callsite.
- Passage anchoring and highlights for inline comments — owned by the product callsite, which passes each thread its `anchor`.
- The emoji picker and the typing line — composed by the product as children of `CommentComposerEmojiButton` and `CommentThread`.
- The pane shell, its docked composer and its empty-state slot — owned by `component:CommentLayout`.
- A single thread's rows and reply composer — owned by `component:CommentThread`; one comment — `component:Comment`; the composer — `component:CommentComposer`.

## Public concepts

Consumer prop syntax and examples remain in `CommentList.doc.mjs`.

| Concept         | Closed values or states                    | Meaning                                                                                                                 | Availability by variant/orientation/state | Default       | Owner             | Stability | Invalid-value behavior                |
| --------------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | ------------- | ----------------- | --------- | ------------------------------------- |
| Mode            | `interactive`, `non-editable`, `read-only` | which actions show                                                                                                      | every list                                | `interactive` | product           | Stable    | closed union                          |
| Layout          | pane, embedded                             | the scrolling log of a `CommentLayout`, or a log at its content height on its own                                       | every list                                | derived       | family            | Stable    | derived from a surrounding layout     |
| Surface         | page, card                                 | threads are outlined Cards on the page and divided Sections on a Card, Dialog, BottomSheet or Popover                   | every list                                | derived       | family            | Stable    | derived from the surrounding surface  |
| Open thread     | one thread id, or none                     | the thread whose body unclamps and whose replies show                                                                   | every list                                | none          | product or family | Stable    | an unknown id opens no thread         |
| Action callback | present, absent                            | each of post, edit, delete, react, retry, resolve, reopen and history is offered only when the host passes its callback | every thread                              | absent        | product           | Stable    | an absent callback hides its action   |
| Content         | default, composed                          | a CommentThread per thread and a CommentEvent per event, or the children the product places                             | every list                                | default       | product           | Stable    | empty children render the empty state |

## Behavioral and layout contract

Draft requirements identify their basis so observed code is not mistaken for an
intentional decision. A `current` contract contains no unresolved rows.

| ID   | Candidate invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Basis                                                        | Draft review state |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------ |
| FR1  | CommentList MUST render its threads and activity events in time order and MUST NOT mutate the host's data; every change reaches the host through its callback.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | documented promise and current behavior                      | verify             |
| FR2  | An action MUST show only when the host passes its callback and `mode` allows it. A callback that returns a Promise MUST show its action pending until it settles, and a rejection MUST show an error Banner beside what failed, with Retry when the action can repeat.                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | documented promise and current behavior                      | verify             |
| FR3  | A `selectedThreadId` change from the host MUST reveal and scroll that thread into view and MUST NOT move focus or open a composer; only the viewer's Reply action opens the reply composer.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | documented promise and current behavior                      | verify             |
| FR4  | When `selectedThreadId` is left out, the family MUST keep the open thread itself and report each change through `onSelectedThreadChange`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | current behavior                                             | verify             |
| FR5  | After a delete, focus MUST move to the next thread in document order, or to the thread when a reply was deleted. After Load earlier comments, focus MUST stay on that control, or move to the Retry that replaces it when loading fails.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | documented promise and current behavior                      | verify             |
| FR6  | Children MUST replace the default timeline and render inside the log region; a list with no children MUST render a CommentThread for each thread and a CommentEvent for each event, and empty children the empty state.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | composition ruling, pending record                           | human decision     |
| FR7  | The list MUST take no `composer`, `layout` or `density` prop. Inside a `CommentLayout` it MUST be the pane's scrolling log; on its own it MUST be a log at its content height, mounted while empty and holding the empty state. A `CommentComposer` placed as its child MUST keep the viewer's typing out of the log.                                                                                                                                                                                                                                                                                                                                                                                                                          | composition ruling, pending record                           | human decision     |
| FR8  | The list MUST NOT import a component that stays in Lab, and MUST take no render, replacement or piece-switching prop.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | `architecture:public-component-api` INV33                    | human decision     |
| FR9  | Threads MUST be Sections inside a Card, Dialog, BottomSheet or Popover and outlined Cards on the page, with no prop that chooses.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | composition ruling, pending record                           | human decision     |
| FR10 | Every behavior prop on every part MUST be optional. `CommentsProvider` MUST hold the owned behavior for the parts inside it: a part inside it MUST read each behavior prop it does not get from the provider, and a prop it gets MUST win over the provider's value for that part. Selection and drafts are the exception: inside a provider, the provider alone owns them, and a part's own selection props (CommentList's `selectedThreadId` and `onSelectedThreadChange`, CommentThread's `isSelected` and `onSelectedChange`) MUST be ignored, with one development warning. A CommentList, CommentThread or Comment with no provider around it MUST hold the behavior from its own props and offer only the behavior whose props it gets. | `spec:AST-145` FR4 and DEC-10                                | verify             |
| FR11 | The list MUST combine `xstyle`, `className` and `style` on its root, forward its ref and neutral DOM props, and reflect its derived layout and density and its surface on the `comment-list` theming target.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `architecture:public-component-api`                          | verify             |
| FR12 | `@astryxdesign/lab` MUST keep no copy, alias or re-export of the family's parts, hooks, types or constants; `@astryxdesign/core` is the one import path.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `component:TransferList` DEC-1, `component:CommentPin` DEC-1 | settled            |

### Allowed variation

- **AV1 — Data.** Thread content, people, reactions, events and anchors vary freely; the presentation rules stay fixed.
- **AV2 — Surface.** Callers size the list or embed it; the surface it sits on decides the thread container.
- **AV3 — Product parts.** Callers arrange threads, events and their own rows as children, and compose the emoji picker and the typing line into the parts they belong to.

### Representative states

| State          | Required invariant                                                          | Allowed variation                |
| -------------- | --------------------------------------------------------------------------- | -------------------------------- |
| Empty          | the empty state inside the log                                              | a `CommentLayout`'s `emptyState` |
| Loading        | skeleton rows and a busy region                                             | composer actions shown           |
| Load failure   | an error Banner with Retry                                                  | product message                  |
| Open thread    | unclamped body, replies, and the reply composer when the viewer chose Reply | thread content                   |
| Pending action | the action stays focusable and refuses a second press                       | which action                     |
| Failed action  | an error Banner beside what failed, with Retry when it can repeat           | product message                  |
| Read-only      | no composer and no editing actions                                          | reactions and links remain       |

### Transformation and precedence order

- **ORD1 — Timeline.** Merge threads and events, sort by time, then render each with its own part, unless the product passes children.
- **ORD2 — Open thread.** Inside a `CommentsProvider`, the provider's selection, and the list's own `selectedThreadId` is ignored (FR10); with no provider, `selectedThreadId` when passed, else the family's own selection. Then reveal and scroll that thread.

### Performance and resources

- **PR1 — No polling.** The family opens no connection and runs no timer for live state; typing and unread state arrive as host data.
- **PR2 — Unused pieces.** The family imports no emoji picker and no typing indicator; a product that composes neither loads neither.

Current measurements belong in the audit record; this subsection owns only
durable constraints and their verification target.

## Accessibility contract

- **AR1 — Log.** The threads sit in a log named after the region, in a pane and on its own, so new comments are read politely; the log stays mounted while it is empty; each comment is an article named by its author and creation time, and the region reports busy while comments load.
- **AR2 — Failures and progress.** An error Banner carries no live role. Its title and description are announced once, assertively, through the shared channel, unless it sits inside the log, which delivers it; a comment's progress label follows the same rule, politely (`spec:AST-086`). A failure or label present while the page loads is part of the page and is not announced. The edit-history dialog announces its busy start once and its failure through an alert region inside the dialog.
- **AR3 — Focus.** Focus never drops to the page after a change (FR5), and busy actions stay focusable (`spec:AST-085`).
- **AR4 — Typing stays out of the log.** A composer a `CommentLayout` docks sits outside the log. A composer placed inside the list turns live announcements off for its content, and its error Banner announces itself once. The text a person types is never announced as new content.

## Design relationships

| Anatomy or state | Design requirement                                                | Representation authority | Hierarchy role | Component contract |
| ---------------- | ----------------------------------------------------------------- | ------------------------ | -------------- | ------------------ |
| Thread surface   | An outlined Card on the page, a divided Section on a card surface | current implementation   | prominent      | FR9                |
| Composer         | Docked by a `CommentLayout`; placed by the product otherwise      | current implementation   | prominent      | FR7                |
| Activity event   | A timeline row between threads, in time order                     | current implementation   | supporting     | FR1                |

The list paints the `comment-list` target; threads paint `comment-thread`, comments
`comment`, events `comment-event` and the composer `comment-composer`.

## Family and system relationships

- `component:CommentThread` owns a thread's rows and reply composer; the list renders one for each thread.
- `component:CommentLayout` holds the list as a pane's scrolling log and docks the composer.
- `component:Comment` owns one comment; `component:CommentComposer` owns the composer.
- `component:CommentPin` takes the same `CommentUser` records for its participants.
- `spec:AST-086` owns how failures and progress are announced (AR2).
- `spec:AST-087` owns the icon slots the family's `comment:*` keys use.
- `component:TransferList` DEC-1 and `component:CommentPin` DEC-1 record the
  owner's ruling that a promotion to Core leaves Lab (FR12).

## Verification map

| Contract                  | Verification                                                                                         | Representative states                                                                                                                                   | Mutation or failure expectation                                                                                                                                 | Audit section                |
| ------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| FR1–FR5, AR1–AR3          | `CommentList.test.tsx`                                                                               | empty, loading, load failure, open thread, pending and failed actions, read-only                                                                        | a mutation of host data, a missing Banner or Retry, or focus on the page body after a change fails focused assertions                                           | `audit:CommentList/behavior` |
| FR6–FR9, AR4              | `CommentList.test.tsx`, `Comment.test.tsx` composition cases and `CommentList.a11y.chromium.spec.ts` | default and composed timelines, docked and first-child composers, each surface                                                                          | a composed list that loses focus return or announcements, or typing that reaches the log, fails                                                                 | `audit:CommentList/api`      |
| FR10                      | `CommentsProvider.test.tsx`                                                                          | each part alone, alone with one action, in a provider with no props, in a provider with one overriding prop; a part's own selection props in a provider | a part that needs a provider to show its content, a provider value that wins over a part's own prop, two open threads, a lost reply, or a missing warning fails | `audit:CommentList/api`      |
| FR11                      | `hostDataAttributes.test.tsx` and the probe theme check                                              | root passthrough and reflected states                                                                                                                   | a dropped input or an unreflected state fails                                                                                                                   | `audit:CommentList/api`      |
| FR12                      | Lab `promotedComponents.test.ts`                                                                     | the Lab entry's values and types                                                                                                                        | any Lab export of a family name fails                                                                                                                           | `audit:CommentList/api`      |
| Documentation and surface | component docs, block metadata, root export, Storybook                                               | public examples and discovery                                                                                                                           | missing or stale discoverability fails repository checks                                                                                                        | `audit:CommentList/docs`     |

## Decision log

### DEC-1 — The Comments family is Core's, built from parts

**Reference:** `component:CommentList/DEC-1`
**Decider:** pending engineering-owner approval

The family's parts are `CommentList`, `CommentThread`, `Comment` and
`CommentComposer`, with `CommentsProvider`, the parts a product composes into
and the three hooks, all exported from Core. Products compose the emoji
picker and the typing line, so Core imports neither, and Lab keeps no copy and
no export of the family.
Rejected: render props for a product's pieces, and an emoji picker and a typing
indicator inside the family, which put pieces a product may not use in every
page's graph.

## Open questions

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
