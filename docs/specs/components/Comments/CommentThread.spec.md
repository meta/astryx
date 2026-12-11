---
schema_version: 3
template_version: 7
kind: component
id: component:CommentThread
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
    packages/core/src/Comments/CommentThread.test.tsx,
    packages/core/src/Comments/CommentsProvider.test.tsx,
    packages/core/src/Comments/Comment.test.tsx,
    packages/lab/src/commentsComposition.test.tsx,
    apps/storybook/stories/Comments.stories.tsx,
    packages/cli/assets/templates/blocks/components/CommentThread/CommentThreadShowcase.tsx,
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
system_specs: [spec:AST-002, spec:AST-017, spec:AST-085, spec:AST-086]
---

# CommentThread component contract

<!-- path-applicability:v1 -->

```json
{
  "paths": ["packages/core/src/Comments/useCommentThreadDismissal.ts"]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                         |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public contract         | `CommentThread`, `CommentThreadProps`, `useCommentThread`, `UseCommentThreadReturn`, `CommentAvatarColumn` and `CommentAvatarColumnProps` from `@astryxdesign/core`.                                                                             |
| Behavior                | One conversation: a first comment and one level of replies as `Comment` parts, with the reply composer. Selecting it opens it; a host selection reveals it without moving focus. It owns its anchored host's light dismissal when the host asks. |
| End-user impact         | People open a thread, read its replies, reply, and dismiss it from a popover without losing a draft.                                                                                                                                             |
| Builder impact          | Callers pass the thread data and the callbacks they allow, or place it in a `CommentsProvider` or `CommentList`. They arrange its comments and pieces, such as a typing line, as children.                                                       |
| Compatibility/readiness | Additive Core export; Lab does not export it (`component:CommentList` FR12).                                                                                                                                                                     |
| Review checks           | Reject a host selection that moves focus, a typing list that repeats a person or includes the viewer, a piece placed in the content column that needs a width to line up, and a live role on a composed typing line.                             |
| Governing rules         | `architecture:public-component-api`, `architecture:react-component-runtime`, `spec:AST-085` and `spec:AST-086`.                                                                                                                                  |

This table is a review projection; the body below is authoritative.

## Intent

A comment thread shows one conversation on its own surface: a margin comment
beside a document or a popover under a highlight. It keeps the reading,
replying and dismissal behavior the list gives each thread.

## Compatibility and migration

- Released default preserved: not yet released in Core
- Compatibility class: additive Core export; Lab does not export it
  (`component:CommentList` FR12)
- Controlled/uncontrolled behavior: the thread data and every mutation are
  controlled by the host; with no provider or list around it, `isSelected` and
  `onSelectedChange` control whether it is open, or the thread keeps it; inside
  a `CommentsProvider` or `CommentList`, which owns selection and drafts, they
  are ignored, with one development warning (`spec:AST-145` FR4 and DEC-10)
- Migration decision: import from `@astryxdesign/core` (`component:CommentList`
  FR12)

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- Whether the thread is open when the host leaves `isSelected` out, the reply disclosure, and the reply composer's visibility.
- The avatar rails, the two columns its rows line up on, and the `CommentThreadContext` its comments and pieces read.
- Light dismissal of an anchored host through `onDismiss`, with the unsaved-draft warning.

**Does not own / non-goals**

- One comment's presentation — owned by `component:Comment`; the composer — `component:CommentComposer`.
- A typing line — composed by the product from `useCommentThread`; the line owns its own announcement outside a log.

## Public concepts

Consumer prop syntax and examples remain in `CommentThread.doc.mjs`.

| Concept | Closed values or states | Meaning                                                                          | Availability by variant/orientation/state | Default | Owner             | Stability | Invalid-value behavior               |
| ------- | ----------------------- | -------------------------------------------------------------------------------- | ----------------------------------------- | ------- | ----------------- | --------- | ------------------------------------ |
| Surface | page, card              | an outlined Card on the page, a divided Section on a card surface                | every thread                              | derived | family            | Stable    | derived from the surrounding surface |
| Open    | open, closed            | whether the body unclamps and replies show                                       | every thread                              | closed  | product or family | Stable    | boolean                              |
| Content | default, composed       | a Comment per comment and the reply composer, or the children the product places | every thread                              | default | product           | Stable    | children replace the default         |

## Behavioral and layout contract

Draft requirements identify their basis so observed code is not mistaken for an
intentional decision. A `current` contract contains no unresolved rows.

| ID  | Candidate invariant                                                                                                                                                                                                                                                                   | Basis                                   | Draft review state |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- | ------------------ |
| FR1 | A thread MUST render its first comment and replies as `Comment` parts and its reply composer as a `CommentComposer`, unless the product passes children, which replace them.                                                                                                          | composition ruling, pending record      | human decision     |
| FR2 | `useCommentThread` MUST give the thread, whether it is open, its replies and the other people typing in it, each once and without the viewer.                                                                                                                                         | composition ruling, pending record      | verify             |
| FR3 | A piece placed in the content column MUST line up with the comment text, and a child of `CommentAvatarColumn` with the avatars, with no width the product passes.                                                                                                                     | composition ruling, pending record      | verify             |
| FR4 | A host `isSelected` change MUST reveal the thread without moving focus or opening the reply composer.                                                                                                                                                                                 | documented promise and current behavior | verify             |
| FR5 | With `onDismiss`, an outside press or an unhandled Escape MUST dismiss the thread, except that the first request over an unsaved reply or edit shakes the thread, returns focus to the draft and announces the warning.                                                               | documented promise and current behavior | verify             |
| FR6 | Inside the list, the list's log MUST deliver a composed typing line once per change, and the thread MUST add no live role and no announcement of its own. FR6 gap: in a standalone thread the family announces no typing change; only a composed line that announces itself is heard. | composition ruling, pending record      | human decision     |
| FR7 | The thread MUST combine `xstyle`, `className` and `style` on its root, forward its ref and neutral DOM props, and reflect its surface on the `comment-thread` theming target.                                                                                                         | `architecture:public-component-api`     | verify             |
| FR8 | Inside a `CommentsProvider` or `CommentList`, which owns selection and drafts, the thread MUST ignore its own `isSelected` and `onSelectedChange` and warn once in development.                                                                                                       | `spec:AST-145` FR4 and DEC-10           | verify             |

### Allowed variation

- **AV1 — Data.** Comment content, people and anchors vary freely.
- **AV2 — Pieces.** Products place their own rows and a typing line among the comments.

### Representative states

| State                   | Required invariant                               | Allowed variation |
| ----------------------- | ------------------------------------------------ | ----------------- |
| Collapsed               | clamped body, reply disclosure                   | thread content    |
| Open                    | unclamped body and replies                       | thread content    |
| Replying                | reply composer with focus after a pointer press  | draft content     |
| Unsaved draft dismissal | shake, focus back to the draft, one announcement | which draft       |

### Transformation and precedence order

- **ORD1 — Rows.** Children when passed, else the first comment, the replies in order, then the reply composer.

### Performance and resources

- **PR1 — No timers.** The thread runs no timer for live state; typing arrives as host data.

Current measurements belong in the audit record; this subsection owns only
durable constraints and their verification target.

## Accessibility contract

- **AR1 — Toggle.** The thread has one toggle button named for its author; the surface takes the focus ring while the toggle has focus.
- **AR2 — Replies.** View replies is a disclosure button with `aria-expanded` and `aria-controls`.
- **AR3 — Typing.** A composed typing line carries no live role; FR6 decides who announces it.

## Design relationships

| Anatomy or state | Design requirement                                                | Representation authority | Hierarchy role | Component contract |
| ---------------- | ----------------------------------------------------------------- | ------------------------ | -------------- | ------------------ |
| Thread surface   | An outlined Card on the page, a divided Section on a card surface | current implementation   | prominent      | FR7                |
| Avatar rail      | A 2px rail joins the avatars of an open thread                    | current implementation   | supporting     | FR3                |

The thread paints the `comment-thread` target; `CommentAvatarColumn` paints
`comment-avatar-column`.

## Family and system relationships

- `component:CommentList` renders one thread per thread data entry.
- `component:Comment` owns each comment; `component:CommentComposer` owns the reply composer.
- `spec:AST-086` owns the unsaved-draft announcement channel.

## Verification map

| Contract           | Verification                                                                                                           | Representative states                                                                         | Mutation or failure expectation                                                          | Audit section                  |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------ |
| FR1–FR5, AR1–AR2   | `CommentThread.test.tsx`                                                                                               | collapsed, open, replying, popover dismissal                                                  | focus moved by a host selection, or a lost draft, fails                                  | `audit:CommentThread/behavior` |
| FR2, FR3, FR6, AR3 | `Comment.test.tsx`, `CommentList.test.tsx`, Lab `commentsComposition.test.tsx`, `CommentsLayout.a11y.chromium.spec.ts` | composed typing line, avatar-column row, LTR and RTL                                          | a repeated typer, the viewer listed, a misaligned piece, or a doubled announcement fails | `audit:CommentThread/api`      |
| FR7                | `hostDataAttributes.test.tsx` and the probe theme check                                                                | root passthrough and reflected surface                                                        | a dropped input fails                                                                    | `audit:CommentThread/api`      |
| FR8                | `CommentsProvider.test.tsx`                                                                                            | a thread with its own `isSelected` beside another thread in one provider; a reply in progress | two open threads, a lost reply, or a missing or repeated warning fails                   | `audit:CommentThread/behavior` |

## Decision log

### DEC-1 — A thread renders its comments as Comment parts

**Reference:** `component:CommentThread/DEC-1`
**Decider:** pending engineering-owner approval

A thread renders its first comment and its replies as `Comment` parts and its
reply composer as a `CommentComposer`; a product that passes children arranges
the same parts itself and keeps the same focus and dismissal behavior.
Rejected: a thread with its own row rendering, which a product could not rearrange
without losing that behavior.

## Open questions

- **OQ1 — Does a standalone thread announce a composed typing line itself (FR6)?** (`human-api`) A composed line that announces itself is heard; one that does not stays silent (FR6 gap).

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
