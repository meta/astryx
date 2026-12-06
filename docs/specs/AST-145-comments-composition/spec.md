---
schema_version: 4
template_version: 2
kind: system-spec
id: spec:AST-145
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
phase: proposed
owners: [cixzhang]
affects_architecture:
  [
    architecture:public-component-api,
    architecture:react-component-runtime,
    architecture:component-import-boundaries,
  ]
affects_families: []
affects_contributing: [contributing:api-conventions]
affects_consumer_docs: [packages/lab/src/Comments]
---

# Comments are composed from parts system spec

## Intent

People discuss a document, a code change or a video in comments. A product shows
one comment, one thread, or a list of threads with a composer, and adds what its
own surface needs: its emoji picker, its typing line, its own actions. The
family is a set of parts a product arranges, named for what each part renders,
so that a product meets its own need by composing the parts and Comments keeps a
prop only for behavior it owns (`architecture:public-component-api/INV33`).

## Non-goals

- The look of a comment, a thread or a composer: rows, spacing, avatars,
  reactions and focus stay as they are today.
- Moving the family from Lab to Core (`spec:AST-017`), which this shape makes
  possible but does not decide.
- Equivalent internal implementations remain valid when they satisfy this
  contract.

## Requirements

- **FR1 — Parts are named for what they render.** The family exports `Comment`
  (one comment), `CommentThread` (a first comment and its replies), a list part
  (threads and activity in time order, in a labelled log region; its name is
  OQ1, and this record calls it the list part) and `CommentComposer` (a draft
  input that posts). It also exports the provider `CommentsProvider` and the
  parts a product composes into: `CommentActions` (a comment's actions),
  `CommentQuote` (a quoted passage), `CommentEvent` (an activity row),
  `CommentHistoryVersion` (one edit-history version), `CommentAvatarColumn`,
  `CommentComposerFooter` and `CommentComposerEmojiButton`. Each part's props
  type is `<Part>Props`, and each hook is `use<Name>`, as in Core's `Chat*`
  family (`ChatMessage`, `ChatMessageList`, `ChatComposer`)
  (`architecture:public-component-api` INV2; DEC-1).
- **FR2 — One comment stands on its own.** `Comment` renders one comment
  (author, avatar, time, edited, unread and resolved state, body, reactions and
  actions) outside any list or thread. With no surrounding list part or
  `CommentThread`, it shows the comment and offers only the actions whose
  callbacks it receives (DEC-2).
- **FR3 — Larger parts compose smaller ones.** Comments is a pattern built from
  parts (`architecture:public-component-api/INV33`): its owned
  behavior lives in one place, the provider (FR4), and its body extends through
  Markdown plugins; everything else a product adds is composed. `CommentThread` renders its
  comments as `Comment` parts, and the list part renders `CommentThread` parts.
  A product that needs a different arrangement builds it from the same parts
  and hooks, and gets the same focus, announcement and keyboard behavior.
- **FR4 — Behavior lives in hooks the parts share.** One provider,
  `CommentsProvider`, holds the
  family's owned behavior: the viewer, the mode, the actions (post, edit,
  delete, react, retry, resolve, reopen), drafts, selection, edit history
  loading and failures. `useCommentThread` gives a thread's open state, replies
  and the people typing in it (each once, without the viewer);
  `useCommentComposer` gives the draft, the inserting of text at the caret,
  and posting; `useCommentHistory` opens a comment's history from the product's
  versions.
- **FR5 — A product piece is a child, not a prop.** A product adds its own
  piece by placing it as a child of the part it belongs to:
  - an emoji picker inside the composer's emoji button
    (`CommentComposerEmojiButton`), which inserts what the picker returns
    through `useCommentComposer`;
  - a typing line inside `CommentThread`, which reads the typing people from
    `useCommentThread`;
  - an action inside a comment's actions;
  - a body it draws itself as the child of `Comment`.

  No part takes a prop that hands a product's piece through (a replacement
  slot, a render override, or a layout number such as a column width)
  (`architecture:public-component-api/INV33`), and no part takes a flag that
  switches a built-in piece on, such as `hasEmojiPicker` (DEC-7).

- **FR6 — Placement lines up by composition.** A child placed in a thread's
  content column lines up with the comment text, and a child placed in its
  avatar column (`CommentAvatarColumn`) lines up with the avatars, without a
  width the product passes.
- **FR7 — Unused pieces cost nothing.** A page that composes no emoji picker,
  typing line or edit history loads none of their code
  (`architecture:component-import-boundaries` INV10).
- **FR8 — Every current product case keeps working.** Each prop that hands a
  piece through today has a composition that renders the same result (the
  migration table below), and a codemod or a documented edit moves each
  current caller.
- **FR9 — One comment is an article.** Every `Comment` renders as an `article`
  named by its author and its creation time, in the viewer's locale and to the
  minute, never the live relative label ("2 min ago"): on its own, inside a
  `CommentThread`, and inside the list part. A screen reader lists and
  announces each comment as one item, and two comments by one author in one
  thread, created in different minutes, have different names.
- **FR10 — A composed typing line is announced once.** Inside the list part,
  the list's log region owns a typing line the product composes into a thread:
  the log delivers it, once per change in who is typing, and the composed child
  carries no live role and announces nothing (`spec:AST-086` FR1, FR4, FR6). A
  standalone `CommentThread`, which has no log, announces it once per change
  through the shared announcement channel (`spec:AST-086` FR2, FR6).

### Platform support

- Supported feature/engine floor: the repository's browser support matrix.
- Unsupported behavior: none added; the parts render what the family renders
  today.
- Browser evidence: real-browser keyboard, focus and screen-reader-announcement
  runs of each part alone and composed (FR2, FR3), and first-load size reports
  (FR7).

## Current-state impact

The family today is three components (`Comments`, `CommentThread`,
`CommentComposer`) with 12 props that hand a product's piece through, and one
data field, `typingUsers`, that draws a built-in piece. Each moves as follows:

| Today                                 | Composed                                                                       |
| ------------------------------------- | ------------------------------------------------------------------------------ |
| `Comments`                            | the list part (FR1; its name is OQ1)                                           |
| `hasEmojiPicker`                      | the product's picker as the child of the composer's emoji button (FR5)         |
| `renderBody`                          | the product's body as the child of `Comment`                                   |
| `renderVersionBody`                   | the product's body as the child of `CommentHistoryVersion`                     |
| `renderAnchor`                        | the product's quote, or `CommentQuote`, placed above the comment               |
| `renderAdditionalActions`             | the product's action as a child of `CommentActions`                            |
| `renderComposer`                      | the product's input with `useCommentComposer`                                  |
| `composerControls`, `controls`        | the product's control as a child of `CommentComposerFooter`                    |
| `composerPosition`                    | the product places `CommentComposer` as the list part's first or last child    |
| `emptyState`                          | the product's empty content as the list part's child when there are no threads |
| `renderEvent`                         | the product's row, or `CommentEvent`, as the list part's child                 |
| `container` (`section`/`card`)        | derived from the surrounding surface: inside a Card, threads are Sections      |
| `typingUsers` drawing Lab's indicator | the product's typing line in `CommentThread`, from `useCommentThread`          |

Props for owned behavior and data stay: the viewer, the mode, the actions,
drafts, selection, loading, errors, pagination, density, the list part's
`layout` (with `pane` the list scrolls its threads and docks a
`CommentComposer` the product places as its first or last child; with
`embedded` the composer stays where it is placed), the
highlight color,
reaction options, typeahead sources, uploads and `loadVersions`. So do
`markdownPlugins` and `markdownInlinePlugins`: the comment body extends through
Markdown plugins, which `architecture:public-component-api/INV33`
keeps as a prop.

## Verification

| Contract | Verification                                                                                             | Representative states                                                                                      | Mutation or failure expectation                                                                                                                                                                        |
| -------- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FR1      | Public-API report and export tests                                                                       | every part and hook                                                                                        | a part named for a mechanism, or a missing export, fails                                                                                                                                               |
| FR2      | `Comment` alone: render, keyboard and announcement tests                                                 | read-only, with actions, with a custom body                                                                | a `Comment` that needs a list or thread to render fails                                                                                                                                                |
| FR3      | The default `CommentThread` and list part compared with the same parts arranged by hand                  | panel, standalone thread, embedded                                                                         | a composed arrangement that loses focus return or announcements fails                                                                                                                                  |
| FR4      | Hook tests for `useCommentThread`, `useCommentComposer` and `useCommentHistory` under `CommentsProvider` | typing people with the viewer and duplicates, an insert at the caret, a history that answers at once       | a typing list that repeats a person or includes the viewer, or an insert that loses the caret, fails                                                                                                   |
| FR5      | The public-API report                                                                                    | every part                                                                                                 | a new render, replacement, layout-number or piece-switching flag prop fails                                                                                                                            |
| FR6      | Real-browser layout checks of a child in each column                                                     | a typing line, an action row                                                                               | a child that needs a width to line up fails                                                                                                                                                            |
| FR7      | First-load size reports                                                                                  | with and without each optional piece                                                                       | an unused picker, typing line or history in the eager graph fails                                                                                                                                      |
| FR8      | The migration table's cases as tests                                                                     | each row                                                                                                   | a current product case that cannot be rebuilt fails                                                                                                                                                    |
| FR9      | `Comment` role and accessible-name tests, alone, in a `CommentThread` and in the list part               | a comment by a person, by an agent, edited; two comments by one author in one thread, in different minutes | a comment without an article role, a name without author and absolute creation time, a name that uses the relative label, or two comments by one author in different minutes with the same name, fails |
| FR10     | Announcement-routing tests with a composed typing child                                                  | inside the list part's log and in a standalone thread; one person, two people, the viewer typing           | a typing change announced twice, or not at all, fails                                                                                                                                                  |

## Decision log

### DEC-1 — The parts are named for what they render, every new part included

**Reference:** `spec:AST-145/DEC-1`
**Decider:** proposed; Cindy Zhang's card decides

FR1. Raised by Cindy Zhang's question, 2026-12-06 07:51 PT: "Whys it is
comments and not like comment list?" The list part's name is OQ1; every new
part name in FR1 is part of this decision.

### DEC-2 — One comment stands on its own

**Reference:** `spec:AST-145/DEC-2`
**Decider:** proposed; Cindy Zhang's card decides

FR2. Raised by Cindy Zhang's question, 2026-12-06 07:52 PT: "ehat about a
single individual comment? This component feels monolihic snd perhaps we
should write specs on our api principles".

### DEC-3 — Comments is built from parts, and a product piece is a child of its part

**Reference:** `spec:AST-145/DEC-3`
**Decider:** Cindy Zhang, 2026-12-06 07:57 PT, through
`architecture:public-component-api/INV33`

FR3, FR4 and FR5: the pattern is built from parts, its owned behavior lives in
one provider, and its body keeps its Markdown plugin extension, as INV33 rules.

### DEC-4 — A child lines up without a width

**Reference:** `spec:AST-145/DEC-4`
**Decider:** Cindy Zhang, 2026-12-06 07:57 PT, through
`architecture:public-component-api/INV33`

FR6 follows INV33, which bars a layout number such as a column width. The name
of the part that lines a child up, `CommentAvatarColumn`, is DEC-1's.

### DEC-5 — Every comment is an article named by its author and time

**Reference:** `spec:AST-145/DEC-5`
**Decider:** proposed; Cindy Zhang's card decides

FR9. It follows `component:ChatMessage` FR6 and AR1, where every
message is an `article` named by its sender. A comment's name adds its time
because one thread often holds several comments by the same author, and
comments made in different minutes then get different names.

### DEC-6 — A composed typing line is announced once

**Reference:** `spec:AST-145/DEC-6`
**Decider:** proposed; Cindy Zhang's card decides

FR10. The single announcement and its owner follow `spec:AST-086`
FR1, FR4 and FR6; which owner a composed typing line has, inside the list part
and in a standalone thread, is this record's.

### DEC-7 — A flag that switches a built-in piece on is also a pass-through

**Reference:** `spec:AST-145/DEC-7`
**Decider:** proposed; Cindy Zhang's card decides

FR5's flag clause. `architecture:public-component-api/INV33` names slots, render
overrides and layout numbers; a flag such as `hasEmojiPicker` is this record's
addition, so the product composes the piece instead of turning it on.

## Open questions

- **OQ1 — The list part's name: `CommentList` or `Comments`.** (`human-api`)
  `CommentList` names what it renders and matches `ChatMessageList`; `Comments`
  keeps today's import for Lab callers.
- **OQ2 — Whether a named element prop counts as a pass-through under
  `architecture:public-component-api/INV33`.** (`human-api`)
  `architecture:public-component-api` owns the answer.
