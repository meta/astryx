---
schema_version: 4
template_version: 2
kind: system-spec
id: spec:AST-145
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-12-21
phase: accepted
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
  (one comment), `CommentThread` (a first comment and its replies),
  `CommentList` (threads and activity in time order; inside `CommentLayout` in
  a labelled log region, as `ChatMessageList` is for messages, and on its own,
  as an embedded list, with no live log), `CommentLayout` (the shell that holds a
  `CommentList`, a docked composer and an empty state, slot for slot as
  `ChatLayout`) and `CommentComposer` (a draft input that posts). It also
  exports the optional provider `CommentsProvider` (FR4) and the
  parts a product composes into: `CommentActions` (a comment's actions),
  `CommentQuote` (a quoted passage), `CommentEvent` (an activity row),
  `CommentHistoryVersion` (one edit-history version), `CommentAvatarColumn`
  and `CommentComposerEmojiButton`. Each part's props
  type is `<Part>Props`, and each hook is `use<Name>`, as in Core's `Chat*`
  family (`ChatMessage`, `ChatMessageList`, `ChatComposer`, `ChatLayout`)
  (`architecture:public-component-api` INV2; DEC-1, DEC-9).
- **FR2 — One comment stands on its own.** `Comment` renders one comment
  (author, avatar, time, edited, unread and resolved state, body, reactions and
  actions) outside any list or thread. With no surrounding `CommentList` or
  `CommentThread`, it shows the comment and offers only the actions whose
  callbacks it receives (DEC-2).
- **FR3 — Larger parts compose smaller ones.** Comments is a pattern built from
  parts (`architecture:public-component-api/INV33`): its owned
  behavior lives in one place for each scope (FR4), and its body extends through
  Markdown plugins; everything else a product adds is composed. `CommentThread`
  renders its comments as `Comment` parts, `CommentList` renders
  `CommentThread` parts, and `CommentLayout` holds a `CommentList`, its
  composer and its empty state.
  A product that needs a different arrangement builds it from the same parts
  and hooks, and gets the same focus, announcement and keyboard behavior.
- **FR4 — Behavior lives in hooks the parts share.** The family's owned
  behavior is the viewer, the mode, the actions (post, edit, delete, react,
  retry, resolve, reopen), drafts, selection, edit history loading and
  failures. Every behavior prop on every part is optional. Inside a
  `CommentsProvider`, a part reads each behavior it does not get as a prop
  from the provider. With no provider around it, a part works on its own from
  the props it gets: it shows its content, and it offers only the behavior
  whose props it gets, so a standalone `Comment` or `CommentThread` needs no
  provider. A prop passed to a part wins over the provider's value for that
  part, except for the state the provider shares across its parts: inside a
  provider, the provider alone owns selection and drafts, so a part ignores
  its own selection props and its own draft props (`CommentComposer`'s `value`
  and `onChange`, and `onComposerDraftChange`) there and warns in development. `CommentsProvider` stays optional: it holds one scope for parts that a
  product places apart and that share one viewer, set of actions, drafts and
  selection, such as threads in a document's margin beside a side list, or
  many markers on
  one video (DEC-10). `useCommentThread` gives a thread's open state, replies
  and the people typing in it (each once, without the viewer);
  `useCommentComposer` gives the draft, the inserting of text at the caret,
  and posting; `useCommentHistory` opens a comment's history from the product's
  versions.
- **FR5 — A product piece is a child, not a prop.** A product adds its own
  piece by placing it as a child of the part it belongs to:
  - an emoji picker inside the composer's emoji button
    (`CommentComposerEmojiButton`), which the product places in
    `CommentComposer`'s `footerActions` and which inserts what the picker
    returns through `useCommentComposer`;
  - a typing line inside `CommentThread`, which reads the typing people from
    `useCommentThread`;
  - an action inside a comment's actions;
  - a body it draws itself as the child of `Comment`.

  A part may also take a product's element through a named element prop, such
  as `CommentLayout`'s `composer` and `emptyState`, or `CommentComposer`'s `footerActions`; a named element prop is not a pass-through
  (DEC-8). `footerActions` places the product's actions in the composer's
  footer, beside its send button, as `ChatComposer`'s `footerActions` does. No part takes
  a render function, a render override, or a layout number such as a column
  width (`architecture:public-component-api/INV33`), and no part takes a flag
  that switches a built-in piece on, such as `hasEmojiPicker` (DEC-7).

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
  `CommentThread`, and inside `CommentList`. A screen reader lists and
  announces each comment as one item, and two comments by one author in one
  thread, created in different minutes, have different names.
- **FR10 — A composed typing line is announced once.** Inside a
  `CommentList` in `CommentLayout`, the list's log region owns a typing line
  the product composes into a thread: the log delivers it, once per change in
  who is typing, and the composed child carries no live role and announces
  nothing (`spec:AST-086` FR1, FR4, FR6). A thread with no log around it, a
  standalone `CommentThread` or one in an embedded `CommentList`, announces it
  once per change through the shared announcement channel (`spec:AST-086` FR2,
  FR6).

### Platform support

- Supported feature/engine floor: the repository's browser support matrix.
- Unsupported behavior: none added; the parts render what the family renders
  today.
- Browser evidence: real-browser keyboard, focus and screen-reader-announcement
  runs of each part alone and composed (FR2, FR3), and first-load size reports
  (FR7).

## Current-state impact

The family today is three components (`Comments`, `CommentThread`,
`CommentComposer`) with 13 props that place a product's piece or arrange the
list, and one data field, `typingUsers`, that draws a built-in piece. Each moves
or stays as follows:

| Today                                 | Composed                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Comments`                            | `CommentLayout` holding a `CommentList` (FR1)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `hasEmojiPicker`                      | the product's picker as the child of `CommentComposerEmojiButton`, placed in `CommentComposer`'s `footerActions` (FR5)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `renderBody`                          | the product's body as the child of `Comment`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `renderVersionBody`                   | the product's body as the child of `CommentHistoryVersion`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `renderAnchor`                        | the product's quote, or `CommentQuote`, placed above the comment                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `renderAdditionalActions`             | the product's action as a child of `CommentActions`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `renderComposer`                      | the product's input with `useCommentComposer`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `composerControls`, `controls`        | `CommentComposer`'s `footerActions`: `composerControls` moves there from `Comments`, and the composer's `controls` is renamed to it (DEC-8)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `layout` (`pane`/`embedded`)          | removed: a pane is a `CommentList` inside `CommentLayout`, which scrolls the log and docks the composer; an embedded list is a `CommentList` alone, which has no live log, as today, with `CommentComposer` where the product places it (FR1, DEC-9)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `composerPosition`                    | removed: `CommentLayout`'s `composer` docks after the log; for a composer before it, the product places `CommentComposer` before `CommentLayout` (or before an embedded `CommentList`), outside the list's log, as today (DEC-9)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `emptyState`                          | stays as a named element prop, on `CommentLayout` and on `CommentList` (DEC-8, DEC-9); a list's own `emptyState` wins over the layout's, as a part's own prop does (FR4), and with none of its own a list inside a layout takes the layout's. `CommentList` decides it is empty when it holds no comment and no activity row, is not loading, has no load error and has no older comments to load, as today's pane does, and then renders that empty element in its own place, else the family's default, so a pane that always renders its list still shows it, and an embedded list shows the product's own empty element. The default invites the first comment only when the viewer can post and a composer is shown with the list: `CommentLayout`'s `composer`. For a composer the product places outside the layout or beside an embedded list, the default says there are no comments yet, and a product that wants the invitation passes it as `emptyState` |
| `renderEvent`                         | the product's row, or `CommentEvent`, as a child of `CommentList`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `container` (`section`/`card`)        | derived from the surrounding surface: inside a Card, threads are Sections                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `typingUsers` drawing Lab's indicator | the product's typing line in `CommentThread`, from `useCommentThread`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |

Props for owned behavior and data stay: the viewer, the mode, the actions,
drafts, selection, loading, errors, pagination, `CommentList`'s `label`,
`CommentLayout`'s `density`, the highlight color,
reaction options, typeahead sources, uploads and `loadVersions`. So do
`markdownPlugins` and `markdownInlinePlugins`: the comment body extends through
Markdown plugins, which `architecture:public-component-api/INV33`
keeps as a prop.

## Verification

| Contract | Verification                                                                                                            | Representative states                                                                                                                                                                                                                                                                                                                                                   | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                              |
| -------- | ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FR1      | Public-API report and export tests                                                                                      | every part and hook                                                                                                                                                                                                                                                                                                                                                     | a part named for a mechanism, or a missing export, fails                                                                                                                                                                                                                                                                                                     |
| FR2      | `Comment` alone: render, keyboard and announcement tests                                                                | read-only, with actions, with a custom body                                                                                                                                                                                                                                                                                                                             | a `Comment` that needs a list or thread to render fails                                                                                                                                                                                                                                                                                                      |
| FR3      | The default `CommentThread`, `CommentList` and `CommentLayout` compared with the same parts arranged by hand            | panel, standalone thread, embedded                                                                                                                                                                                                                                                                                                                                      | a composed arrangement that loses focus return or announcements fails                                                                                                                                                                                                                                                                                        |
| FR4      | Hook tests for `useCommentThread`, `useCommentComposer` and `useCommentHistory`, under `CommentsProvider` and with none | typing people with the viewer and duplicates, an insert at the caret, a history that answers at once; each part alone with only its props; a part's own prop inside a provider; a part's own selection and draft props (`CommentComposer`'s `value` and `onChange`, `onComposerDraftChange`) inside a provider, which the provider overrides with a development warning | a typing list that repeats a person or includes the viewer, an insert that loses the caret, a part that needs a provider to show its content, a provider value that wins over the part's own prop outside selection and drafts, or a part's own selection or draft prop that wins inside a provider or is ignored there without a development warning, fails |
| FR5      | The public-API report                                                                                                   | every part                                                                                                                                                                                                                                                                                                                                                              | a new render-function, render-override (component-replacement), layout-number or piece-switching flag prop fails; a named element prop passes                                                                                                                                                                                                                |
| FR6      | Real-browser layout checks of a child in each column                                                                    | a typing line, an action row                                                                                                                                                                                                                                                                                                                                            | a child that needs a width to line up fails                                                                                                                                                                                                                                                                                                                  |
| FR7      | First-load size reports                                                                                                 | with and without each optional piece                                                                                                                                                                                                                                                                                                                                    | an unused picker, typing line or history in the eager graph fails                                                                                                                                                                                                                                                                                            |
| FR8      | The migration table's cases as tests                                                                                    | each row                                                                                                                                                                                                                                                                                                                                                                | a current product case that cannot be rebuilt fails                                                                                                                                                                                                                                                                                                          |
| FR9      | `Comment` role and accessible-name tests, alone, in a `CommentThread` and in `CommentList`                              | a comment by a person, by an agent, edited; two comments by one author in one thread, in different minutes                                                                                                                                                                                                                                                              | a comment without an article role, a name without author and absolute creation time, a name that uses the relative label, or two comments by one author in different minutes with the same name, fails                                                                                                                                                       |
| FR10     | Announcement-routing tests with a composed typing child                                                                 | inside the log of a `CommentList` in `CommentLayout`, in an embedded `CommentList` and in a standalone thread; one person, two people, the viewer typing                                                                                                                                                                                                                | a typing change announced twice, or not at all, fails                                                                                                                                                                                                                                                                                                        |

## Decision log

### DEC-1 — The parts are named for what they render, every new part included

**Reference:** `spec:AST-145/DEC-1`
**Decider:** Cindy Zhang, 2026-12-10

FR1. Raised by Cindy Zhang's question, 2026-12-06 07:51 PT: "Whys it is
comments and not like comment list?" The log of threads is `CommentList`, as
`ChatMessageList` is for messages, and its shell is `CommentLayout` (DEC-9).
Every new part name in FR1 is part of this decision.

### DEC-2 — One comment stands on its own

**Reference:** `spec:AST-145/DEC-2`
**Decider:** Cindy Zhang, 2026-12-10

FR2. Raised by Cindy Zhang's question, 2026-12-06 07:52 PT: "ehat about a
single individual comment? This component feels monolihic snd perhaps we
should write specs on our api principles".

### DEC-3 — Comments is built from parts, and a product piece is a child of its part

**Reference:** `spec:AST-145/DEC-3`
**Decider:** Cindy Zhang, 2026-12-06 07:57 PT, through
`architecture:public-component-api/INV33`

FR3 and FR5: the pattern is built from parts, and its body keeps its Markdown
plugin extension, as INV33 rules. FR4: its owned behavior lives in hooks the
parts share. The provider is optional (DEC-10): every behavior prop is
optional, and a part's own prop wins outside selection and drafts.

### DEC-4 — A child lines up without a width

**Reference:** `spec:AST-145/DEC-4`
**Decider:** Cindy Zhang, 2026-12-06 07:57 PT, through
`architecture:public-component-api/INV33`

FR6 follows INV33, which bars a layout number such as a column width. The name
of the part that lines a child up, `CommentAvatarColumn`, is DEC-1's.

### DEC-5 — Every comment is an article named by its author and time

**Reference:** `spec:AST-145/DEC-5`
**Decider:** Cindy Zhang, 2026-12-10

FR9. It follows `component:ChatMessage` FR6 and AR1, where every
message is an `article` named by its sender. A comment's name adds its time
because one thread often holds several comments by the same author, and
comments made in different minutes then get different names.

### DEC-6 — A composed typing line is announced once

**Reference:** `spec:AST-145/DEC-6`
**Decider:** Cindy Zhang, 2026-12-10

FR10. The single announcement and its owner follow `spec:AST-086`
FR1, FR4 and FR6; which owner a composed typing line has, inside the log of a
`CommentList` in `CommentLayout` and in a thread with no log around it, is this
record's.

### DEC-7 — A flag that switches a built-in piece on is also a pass-through

**Reference:** `spec:AST-145/DEC-7`
**Decider:** Cindy Zhang, 2026-12-10

FR5's flag clause. `architecture:public-component-api/INV33` names slots, render
overrides and layout numbers; a flag such as `hasEmojiPicker` is this record's
addition, so the product composes the piece instead of turning it on.

### DEC-8 — A named element prop is not a pass-through

**Reference:** `spec:AST-145/DEC-8`
**Decider:** Cindy Zhang, 2026-12-10; amended by `cixzhang`, 2026-12-21: a product's footer controls go in `CommentComposer`'s `footerActions`, as `ChatComposer` does.

FR5 and the migration table. A prop that takes the product's element by name,
such as `emptyState` or `footerActions`, places that element where the part says;
it does not replace or render a piece for the part. So `CommentLayout`'s `composer` and `emptyState` and `CommentComposer`'s `footerActions` stay props. Render
functions, render overrides, layout numbers and flags that switch a built-in
piece on stay barred.

### DEC-9 — `CommentLayout` matches `ChatLayout`

**Reference:** `spec:AST-145/DEC-9`
**Decider:** Cindy Zhang, 2026-12-10

FR1 and the migration table. Raised by Cindy Zhang's question, 2026-12-10: "Is
it better to match chat and use commentLayout and have proper slots?"
`CommentLayout` takes the log as `children`, with `composer`, `emptyState` and
`density`, the names `ChatLayout` uses; the list decides it is empty (no
comment or activity row, not loading, no load error, no older comments) and
shows its own `emptyState`, else the layout's, else the family's default, as
today's pane does; a list's own prop wins, as a part's own prop does (FR4).
`CommentList` keeps `label` for its log region. `layout` and `composerPosition` go: the shell is the pane, and a list
without it is embedded. `ChatLayout`'s `scrollButton` and `scrollRef` are not
taken, since no Comments case uses them.

### DEC-10 — The provider is optional, and every part works on its own

**Reference:** `spec:AST-145/DEC-10`
**Decider:** `cixzhang`, 2026-12-11

FR4. Raised by Cindy Zhang's question, 2026-12-10: "Do we need comment provider
or can that be part of comment list?" The owner decided, 2026-12-11: "okay I
think all the actions and viewer and stuff could be optional so if provider is
there it gains it automatically, if not you have to provide it to see the
content", and "we can still ahve a provider but seems like building the
component on it's own should be possible as well". The provider cannot be part
of `CommentList` or `CommentLayout`, because a standalone `Comment` or
`CommentThread` (FR2) still needs the viewer, the actions and drafts, with no
list around it. A prop passed to a part wins over the provider's value, so a
product can change one part without a second provider. Shared state is the
exception: selection and drafts have one owner inside a provider, because a
part that keeps its own selection inside a provider leaves two threads open and
loses a half-written reply when the provider moves selection.

## Open questions

None.
