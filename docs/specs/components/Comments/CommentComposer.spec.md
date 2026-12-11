---
schema_version: 3
template_version: 7
kind: component
id: component:CommentComposer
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
    packages/core/src/Comments/CommentComposer.test.tsx,
    packages/core/src/Comments/CommentsProvider.test.tsx,
    packages/core/src/Comments/Comment.test.tsx,
    packages/core/src/Comments/CommentList.test.tsx,
    packages/core/src/Comments/__tests__/CommentList.a11y.chromium.spec.ts,
    packages/lab/src/commentsComposition.test.tsx,
    apps/storybook/stories/Comments.stories.tsx,
    packages/cli/assets/templates/blocks/components/CommentComposer/CommentComposerShowcase.tsx,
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

# CommentComposer component contract

<!-- path-applicability:v1 -->

```json
{
  "paths": ["packages/core/src/Comments/CommentMarkdown.tsx"]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                          |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `CommentComposer`, `CommentComposerProps`, `CommentComposerFooter`, `CommentComposerFooterProps`, `CommentComposerEmojiButton`, `CommentComposerEmojiButtonProps`, `useCommentComposer` and `UseCommentComposerReturn` from `@astryxdesign/core`. |
| Behavior                | An input that grows to five lines above its footer and Post. Standalone it is controlled; inside a provider it writes new comments, and inside a thread the thread's replies.                                                                     |
| End-user impact         | People write, attach images, insert an emoji at the caret, and post with Enter or Post.                                                                                                                                                           |
| Builder impact          | Callers compose an emoji button with their picker in the footer, and pass one control of their own as `controls`.                                                                                                                                 |
| Compatibility/readiness | Additive Core export; Lab does not export it (`component:CommentList` FR12).                                                                                                                                                                      |
| Review checks           | Reject an insert that loses the caret, a busy Post that loses focus, a built-in emoji picker, and typing that a surrounding log reads aloud.                                                                                                      |
| Governing rules         | `architecture:public-component-api`, `spec:AST-085` and `spec:AST-086`.                                                                                                                                                                           |

This table is a review projection; the body below is authoritative.

## Intent

A comment composer writes a new comment or a reply. It is the one input the
family uses for writing, so every place a comment starts behaves the same.

## Compatibility and migration

- Released default preserved: not yet released in Core
- Compatibility class: additive Core export; Lab does not export it
  (`component:CommentList` FR12)
- Controlled/uncontrolled behavior: standalone, `value`, `onChange` and
  `onSubmit` are controlled by the host; inside a provider or thread the family
  owns the draft
- Migration decision: import from `@astryxdesign/core` (`component:CommentList`
  FR12)

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The input, its growth, typeahead triggers, pasted and dropped images, the footer, the `controls` slot and Post, and the busy and error states.
- Keeping the viewer's typing out of a surrounding log: it turns live announcements off for its own content, and its error Banner announces itself once.
- Inserting text at the caret the viewer left, through `useCommentComposer`.

**Does not own / non-goals**

- The emoji picker — composed by the product as the child of `CommentComposerEmojiButton`.
- Where the new-comment composer sits — a pane docks it through `component:CommentLayout`'s `composer`; otherwise the product places it, such as the first child of a `CommentList`.

## Public concepts

Consumer prop syntax and examples remain in `CommentComposer.doc.mjs`.

| Concept  | Closed values or states        | Meaning                                                                              | Availability by variant/orientation/state | Default                    | Owner   | Stability | Invalid-value behavior              |
| -------- | ------------------------------ | ------------------------------------------------------------------------------------ | ----------------------------------------- | -------------------------- | ------- | --------- | ----------------------------------- |
| Mode     | standalone, new comment, reply | who owns the draft                                                                   | every composer                            | standalone without a scope | family  | Stable    | derived from the surrounding parts  |
| Footer   | default, composed              | the attach button alone, or the pieces the product composes, such as an emoji button | every composer                            | default                    | product | Stable    | children replace the default footer |
| Controls | present, absent                | one product control after the footer, before Post                                    | every composer                            | absent                     | product | Stable    | absent shows none                   |

## Behavioral and layout contract

Draft requirements identify their basis so observed code is not mistaken for an
intentional decision. A `current` contract contains no unresolved rows.

| ID  | Candidate invariant                                                                                                                                                                                                                                                                                          | Basis                               | Draft review state |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------- | ------------------ |
| FR1 | Standalone, the composer MUST be controlled by `value`, `onChange` and `onSubmit`; inside a provider it MUST write new comments, and inside a thread the thread's replies.                                                                                                                                   | composition ruling, pending record  | verify             |
| FR2 | `useCommentComposer().insertText` MUST insert at the caret the viewer left before a picker took focus, and inside an emoji button's popover close it.                                                                                                                                                        | composition ruling, pending record  | verify             |
| FR3 | The composer MUST show an emoji button only when one is composed, and MUST import no emoji picker.                                                                                                                                                                                                           | composition ruling, pending record  | human decision     |
| FR4 | While a post is in flight, Post MUST stay focusable and refuse a second press, and the composer MUST report busy.                                                                                                                                                                                            | `spec:AST-085`                      | verify             |
| FR5 | Each part MUST combine `xstyle`, `className` and `style` on its root and forward its ref; the composer reflects on `comment-composer` and the footer on `comment-composer-footer`.                                                                                                                           | `architecture:public-component-api` | verify             |
| FR6 | The composer MUST show the element it receives as `controls` after its footer and before Post.                                                                                                                                                                                                               | composition ruling, pending record  | verify             |
| FR7 | The composer MUST turn live announcements off for its own content, so a surrounding log never reads the viewer's typing aloud, and its error Banner MUST announce itself once through the shared channel.                                                                                                    | `spec:AST-086` FR1 and FR2          | verify             |
| FR8 | Inside a provider or thread, each of `placeholder`, `triggers`, `agentCommands`, `highlightColor`, `onUploadImages`, `isSubmitting` and `onSubmit` that the composer gets MUST win over the surrounding provider's or thread's value for this composer, and each one it does not get MUST be read from them. | `spec:AST-145` FR4 and DEC-10       | verify             |

### Allowed variation

- **AV1 — Footer.** Products place their own pieces in the footer and one short control as `controls`.

### Representative states

| State | Required invariant                             | Allowed variation |
| ----- | ---------------------------------------------- | ----------------- |
| Empty | Post disabled                                  | placeholder       |
| Busy  | Post focusable and refusing presses; aria-busy | which action      |
| Error | an error Banner with Retry above the input     | product message   |

### Transformation and precedence order

- **ORD1 — Draft owner, then the other props.** The draft is the `value` prop when passed, else the surrounding thread's reply draft, else the provider's new-comment draft; with no provider or thread and no `value`, it is empty. Each other behavior prop is the composer's own when passed, else the provider's, else its default (FR8).

### Performance and resources

- **PR1 — Unused pieces.** The composer imports no picker; a page without an emoji button loads none.

Current measurements belong in the audit record; this subsection owns only
durable constraints and their verification target.

## Accessibility contract

- **AR1 — Name.** The input is named by its placeholder.
- **AR2 — Busy.** Post stays focusable while busy (`spec:AST-085`).
- **AR3 — Typing stays quiet.** Inside a list's or a thread's log, the composer's content is not live, so the text a person types is never announced as new content (FR7).

## Design relationships

| Anatomy or state | Design requirement                                                    | Representation authority | Hierarchy role | Component contract |
| ---------------- | --------------------------------------------------------------------- | ------------------------ | -------------- | ------------------ |
| Footer           | Attach, then the footer's pieces and `controls`, with Post at the end | current implementation   | supporting     | FR3, FR6           |

The composer paints the `comment-composer` target; the footer paints
`comment-composer-footer`.

## Family and system relationships

- `component:CommentLayout` docks the composer it receives as `composer`; `component:CommentThread` renders one for replies; a product can place one in a `component:CommentList`.
- `spec:AST-086` owns the upload and error announcements.

## Verification map

| Contract                | Verification                                                      | Representative states                                                    | Mutation or failure expectation                                                                               | Audit section                    |
| ----------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| FR1, FR2, FR4, AR1, AR2 | `CommentComposer.test.tsx`                                        | standalone, new comment, reply, busy, error                              | a lost caret or a disabled Post during a post fails                                                           | `audit:CommentComposer/behavior` |
| FR3                     | `CommentComposer.test.tsx` and Lab `commentsComposition.test.tsx` | with and without an emoji button                                         | an emoji button without a composed one fails                                                                  | `audit:CommentComposer/api`      |
| FR5                     | `hostDataAttributes.test.tsx` and the probe theme check           | root passthrough                                                         | a dropped input fails                                                                                         | `audit:CommentComposer/api`      |
| FR6                     | `Comment.test.tsx`                                                | a product control                                                        | a control missing or after Post fails                                                                         | `audit:CommentComposer/api`      |
| FR7, AR3                | `CommentList.test.tsx` and `CommentList.a11y.chromium.spec.ts`    | a composer as a list's first child                                       | typing that a log reads aloud, or a failure announced twice or never, fails                                   | `audit:CommentComposer/behavior` |
| FR8                     | `CommentsProvider.test.tsx`                                       | a composer with no props, and one with its own `onSubmit`, in a provider | a provider value that wins over the composer's own prop, or an omitted prop not read from the provider, fails | `audit:CommentComposer/api`      |

## Decision log

### DEC-1 — A product composes the emoji button

**Reference:** `component:CommentComposer/DEC-1`
**Decider:** pending engineering-owner approval

The composer shows an emoji button only when the product composes a
`CommentComposerEmojiButton` with its picker; the picker inserts at the caret
through `useCommentComposer`.
Rejected: a built-in picker switched on by a flag, which puts a picker in every page that
uses the composer.

## Open questions

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
