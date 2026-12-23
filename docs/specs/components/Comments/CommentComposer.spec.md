---
schema_version: 3
template_version: 7
kind: component
id: component:CommentComposer
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-12-22
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility, testing]
verified_by:
  [
    packages/core/src/Comments/CommentComposer.test.tsx,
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
    architecture:theme-tokens,
    architecture:react-component-runtime,
    architecture:component-test-sufficiency,
    architecture:knowledge-contracts,
  ]
contributing: []
system_specs: [spec:AST-020, spec:AST-029]
---

# CommentComposer component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public contract         | `value`, `onChange`, `onSubmit`, `placeholder`, `label`, `submitLabel`, `isDisabled`, `footerActions`, `density` (`compact`                                  | `balanced`, ChatComposer's). |
| Behavior                | `component:ChatComposer` with comment wording: a labelled text box and a submit button whose words the product sets, at the container radius with no shadow. |
| End-user impact         | People write a comment, a reply or an edit in one familiar box, and the button says what will happen: Post, Reply or Save.                                   |
| Builder impact          | New component. One composer for new comments, replies and edits.                                                                                             |
| Compatibility/readiness | New Core component; no change to Lab Comments.                                                                                                               |
| Review checks           | Reject a second composer, an emoji or insert part, data props, or state and Effects beyond `ChatComposer`'s own.                                             |
| Governing rules         | `component:ChatComposer`; `architecture:public-component-api`.                                                                                               |

This table is a review projection; the body below is authoritative.

## Intent

CommentComposer is the one box for writing a comment, a reply or an edit. It
reuses `component:ChatComposer` and passes its own submit button through
ChatComposer's `sendButton` slot, so the button can say "Post", "Reply" or
"Save".

## Compatibility and migration

- Released default preserved: `yes` (new component)
- Compatibility class: new public component
- Controlled/uncontrolled behavior: `value` and `onChange` make it
  controlled; without them ChatComposer keeps the text.
- Migration decision: none.

## Ownership boundary

**Owns**

- The box's accessible name (`label`), the placeholder, and the submit
  button's words (`submitLabel`).
- The container radius and no shadow.

**Does not own / non-goals**

- Text entry, Enter to submit, and `canSend`: `component:ChatComposer`.
- What posting, replying or saving does: the product's `onSubmit`.
- Emoji, mentions and inserts.

## Public concepts

| Concept             | Closed values or states    | Meaning                             | Availability by variant/orientation/state | Default                                                 | Owner            | Stability | Invalid-value behavior |
| ------------------- | -------------------------- | ----------------------------------- | ----------------------------------------- | ------------------------------------------------------- | ---------------- | --------- | ---------------------- |
| `value`, `onChange` | string and setter; omitted | Controlled text                     | every composer                            | omitted                                                 | caller           | stable    | omitted: uncontrolled  |
| `onSubmit`          | function                   | Called with the text                | every composer                            | required                                                | caller           | stable    | n/a                    |
| `placeholder`       | string                     | Hint text                           | every composer                            | `@astryx.commentComposer.placeholder` ("Add a comment") | caller/component | stable    | n/a                    |
| `label`             | string                     | The box's accessible name           | every composer                            | `@astryx.commentComposer.label` ("Comment")             | caller/component | stable    | n/a                    |
| `submitLabel`       | string                     | The button's words                  | every composer                            | `@astryx.commentComposer.submit` ("Post")               | caller/component | stable    | n/a                    |
| `isDisabled`        | boolean                    | Disables the box and the button     | every composer                            | `false`                                                 | caller           | stable    | n/a                    |
| `footerActions`     | `ReactNode`                | The product's buttons in the footer | every composer                            | omitted                                                 | caller           | stable    | n/a                    |

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                      | Basis                                                               |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| FR1 | CommentComposer MUST render through `component:ChatComposer`, with `label` passed to `ChatComposerInput` and a primary Button labelled `submitLabel` in the `sendButton` slot. | owner decision, 2026-12-22 (one composer; the parts gallery)        |
| FR2 | The submit button MUST be disabled while ChatComposer's `canSend` is false or the composer is disabled, and MUST submit the current text.                                      | owner decision, 2026-12-22                                          |
| FR3 | The composer MUST take the container radius and no shadow; the submit button's radius MUST be the composer's radius less its padding.                                          | owner decision, 2026-12-22 (the container radius)                   |
| FR4 | CommentComposer MUST add no state and no Effect of its own.                                                                                                                    | `architecture:react-component-runtime`; owner direction, 2026-12-22 |

FR3 limit: ChatComposerInput adds its own 4 px inset, so the text starts 12 px in while the button sits 8 px in, and published `ChatComposer` has no prop to change it. At `balanced` density the padding equals the radius, so the button's corners are square.

### Representative states

| State             | Required invariant                                | Allowed variation |
| ----------------- | ------------------------------------------------- | ----------------- |
| New comment       | "Comment" box, "Post" button                      | —                 |
| Reply in a thread | The product passes "Reply"                        | —                 |
| Edit in place     | The product passes `value`, `onChange` and "Save" | —                 |
| Empty text        | Button disabled                                   | —                 |
| Disabled          | Box and button disabled                           | —                 |

### Performance and resources

- **PR1 — Reuse.** Its state is `ChatComposer`'s.

## Accessibility contract

- **AR1 — Names.** The box is named by `label`; the button by `submitLabel`.
  A screen reader user hears "Comment" and "Post", not chat wording.
- **AR2 — Inherited.** Keyboard entry and Enter to submit follow
  `component:ChatComposer`.
- **AR3 — Focus after posting.** Where focus goes after a post, a reply or a
  save is the product's; the docs show moving it to the new comment or back to
  the box.

## Design relationships

| Anatomy or state | Design requirement          | Representation authority   | Hierarchy role | Component contract |
| ---------------- | --------------------------- | -------------------------- | -------------- | ------------------ |
| Frame            | Container radius, no shadow | owner decision, 2026-12-22 | structure      | FR3                |
| Submit button    | Primary, concentric radius  | owner decision, 2026-12-22 | action         | FR1, FR3           |

### Theming reachability

| Anatomy part  | Disposition                                               |
| ------------- | --------------------------------------------------------- |
| Composer root | `delegatesTo` `chat-composer` (`component:ChatComposer`). |
| Submit button | `delegatesTo` `component:Button`.                         |

## Family and system relationships

- `component:ChatComposer` owns entry, submit and `canSend`.
- `component:CommentLayout` docks it; `component:CommentThread` places a reply
  box; `component:Comment` holds an edit box in its body.

## Verification map

| Contract     | Verification                                                                                             | Representative states                 | Mutation or failure expectation                              | Audit section                    |
| ------------ | -------------------------------------------------------------------------------------------------------- | ------------------------------------- | ------------------------------------------------------------ | -------------------------------- |
| FR1–FR2, AR1 | `CommentComposer.test.tsx`                                                                               | default; reply; edit; empty; disabled | Chat wording, a wrong name, or an enabled empty submit fails | `audit:CommentComposer/behavior` |
| FR3          | `CommentParts.stories.tsx` (Core/Comments › Composers). Evidence gap: no test reads the radius or shadow | compact and balanced                  | —                                                            | `audit:CommentComposer/visual`   |
| FR4          | source review                                                                                            | —                                     | State or an Effect fails                                     | `audit:CommentComposer/behavior` |

## Decision log

- **DEC-1 — One composer.** (`cixzhang`, 2026-12-22) New comments, replies and
  edits use one composer with product wording. Rejected: separate reply and
  edit composers, and an emoji or insert part.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables or examples, audit scores,
or shared-system rules.
