---
schema_version: 3
template_version: 7
kind: component
id: component:Comment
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
    packages/core/src/Comments/Comment.test.tsx,
    packages/core/src/Comments/CommentThread.test.tsx,
    apps/storybook/stories/Comments.stories.tsx,
    packages/cli/assets/templates/blocks/components/Comment/CommentShowcase.tsx,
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

# Comment component contract

<!-- path-applicability:v1 -->

```json
{
  "paths": ["packages/core/src/Comments/CommentPartContext.ts"]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                     |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `Comment`, `CommentProps`, `CommentActions`, `CommentActionsProps`, `CommentQuote`, `CommentQuoteProps`, `CommentHistoryVersion`, `CommentHistoryVersionProps`, `useCommentHistory` and `UseCommentHistoryReturn` from `@astryxdesign/core`. |
| Behavior                | One comment as an article: author, avatar, time, edited, unread and resolved state, quoted passage, body, reactions and actions. On its own it offers only the actions whose callbacks it receives.                                          |
| End-user impact         | A screen reader lists each comment as one item, named by its author and creation time.                                                                                                                                                       |
| Builder impact          | Callers render a comment alone or let a thread render it, and draw its content as children, starting with `CommentActions`.                                                                                                                  |
| Compatibility/readiness | Additive Core export; Lab does not export it (`component:CommentList` FR12).                                                                                                                                                                 |
| Review checks           | Reject a comment that needs a list or thread to render, a name without author and absolute time, and an action shown without its callback.                                                                                                   |
| Governing rules         | `architecture:public-component-api`, `architecture:internationalization`, `spec:AST-085` and `spec:AST-086`.                                                                                                                                 |

This table is a review projection; the body below is authoritative.

## Intent

One comment is the smallest part of a discussion. It stands on its own, so a
product can show a single comment anywhere, and it is the part a thread
repeats for its comments.

## Compatibility and migration

- Released default preserved: not yet released in Core
- Compatibility class: additive Core export; Lab does not export it
  (`component:CommentList` FR12)
- Controlled/uncontrolled behavior: the comment data and every mutation are
  controlled by the host
- Migration decision: import from `@astryxdesign/core` (`component:CommentList`
  FR12)

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The article, its name, the header line and its actions, reactions, the edit composer, and the delivery failure Banner.
- Opening edit history from the versions `loadVersions` returns.

**Does not own / non-goals**

- Which comments a thread shows and the reply composer — owned by `component:CommentThread`.
- Body extensions beyond Markdown plugins — composed by the product as children.

## Public concepts

Consumer prop syntax and examples remain in `Comment.doc.mjs`.

| Concept         | Closed values or states | Meaning                                                                                    | Availability by variant/orientation/state | Default | Owner   | Stability | Invalid-value behavior              |
| --------------- | ----------------------- | ------------------------------------------------------------------------------------------ | ----------------------------------------- | ------- | ------- | --------- | ----------------------------------- |
| Content         | default, composed       | actions, quote and Markdown body, or the children the product places after the author line | every comment                             | default | product | Stable    | children replace the default        |
| Action callback | present, absent         | an action shows only with its callback; Reply and Resolve only inside a thread             | every comment                             | absent  | product | Stable    | an absent callback hides its action |

## Behavioral and layout contract

Draft requirements identify their basis so observed code is not mistaken for an
intentional decision. A `current` contract contains no unresolved rows.

| ID  | Candidate invariant                                                                                                                                                                                                                                           | Basis                               | Draft review state |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | ------------------ |
| FR1 | A comment MUST render outside any list or thread and offer only the actions whose callbacks it receives; Reply and Resolve need a thread.                                                                                                                     | composition ruling, pending record  | verify             |
| FR2 | A comment MUST be an article named by its author and its creation time in the viewer's locale, to the minute, never the relative label.                                                                                                                       | composition ruling, pending record  | verify             |
| FR3 | Children MUST replace the content after the author line; `CommentActions` MUST render the header actions wherever it is placed in them.                                                                                                                       | composition ruling, pending record  | human decision     |
| FR4 | `loadVersions` MUST be the only source of edit history; a history returned at once MUST open with no loading state.                                                                                                                                           | current behavior                    | verify             |
| FR5 | A reaction option MUST be `{key, emoji, label?}`, a reaction MUST mark the viewer's own with `isSelected`, and its name MUST be its `label`, else the localized default name, else its emoji.                                                                 | current behavior                    | verify             |
| FR6 | Lists of names MUST join through the provider-aware list formatter, never raw `Intl`.                                                                                                                                                                         | `architecture:internationalization` | settled            |
| FR7 | Each part MUST combine `xstyle`, `className` and `style` on its root and forward its ref; `Comment` reflects on `comment`, `CommentActions` on `comment-actions`, `CommentQuote` on `comment-quote` and `CommentHistoryVersion` on `comment-history-version`. | `architecture:public-component-api` | verify             |

### Allowed variation

- **AV1 — Body.** Markdown plugins extend the default body; children replace it.

### Representative states

| State           | Required invariant                     | Allowed variation |
| --------------- | -------------------------------------- | ----------------- |
| Read-only       | no actions without callbacks           | content           |
| Editing         | the edit composer in place of the body | draft             |
| Failed delivery | an error Banner with Retry             | product message   |

### Transformation and precedence order

- **ORD1 — Name.** Author name, then the absolute creation time.

### Performance and resources

- **PR1 — No timers.** The relative time follows Timestamp; the comment runs no timer of its own.

Current measurements belong in the audit record; this subsection owns only
durable constraints and their verification target.

## Accessibility contract

- **AR1 — Article.** Each comment is an article named by its author and creation time (FR2).
- **AR2 — Actions.** The more menu follows the Menu Button pattern; focus returns to it after an edit or delete dialog.

## Design relationships

| Anatomy or state | Design requirement                                                          | Representation authority | Hierarchy role | Component contract |
| ---------------- | --------------------------------------------------------------------------- | ------------------------ | -------------- | ------------------ |
| Header line      | One avatar tall; actions reveal while the pointer or focus is on the thread | current implementation   | supporting     | FR3                |

The comment paints the `comment` target.

## Family and system relationships

- `component:CommentThread` renders a Comment for each comment it shows.
- `spec:AST-087` owns the `comment:*` icon keys.

## Verification map

| Contract     | Verification                                            | Representative states                                             | Mutation or failure expectation                                                             | Audit section            |
| ------------ | ------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------ |
| FR1–FR3, AR1 | `Comment.test.tsx`                                      | alone, in a thread, in the list, by a person and an agent, edited | a comment that needs a thread, or a duplicate name for comments in different minutes, fails | `audit:Comment/behavior` |
| FR4–FR6      | `Comment.test.tsx`, `CommentList.test.tsx`              | synchronous and Promise history, reactions                        | a loading flash or a raw Intl list fails                                                    | `audit:Comment/api`      |
| FR7          | `hostDataAttributes.test.tsx` and the probe theme check | root passthrough                                                  | a dropped input fails                                                                       | `audit:Comment/api`      |

## Decision log

### DEC-1 — One comment stands on its own

**Reference:** `component:Comment/DEC-1`
**Decider:** pending engineering-owner approval

A `Comment` renders outside any list or thread and offers only the actions
whose callbacks it receives; Reply and Resolve belong to a thread.
Rejected: a comment that needs a thread around it to render.

## Open questions

- **OQ1 — How does a product add an emoji button to the edit composer?** (`human-api`) The edit composer is internal to `Comment` and has none; no part reaches it.
- **OQ2 — Does edit history move out of the eager graph?** (`human-api`) The family renders its own history dialog when `loadVersions` is set, so the
  dialog is in the graph of every page that uses the family.

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
