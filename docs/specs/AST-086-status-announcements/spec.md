---
schema_version: 4
template_version: 2
kind: system-spec
id: spec:AST-086
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-24
phase: accepted
owners: [cixzhang]
affects_architecture: [architecture:react-component-runtime]
affects_families: [family:input-fields]
affects_contributing: []
affects_consumer_docs:
  [
    useAnnounce,
    Toast,
    ChatSystemMessage,
    ChatTypingIndicator,
    Comments,
    FieldStatus,
    Banner,
  ]
---

# Status announcement delivery system spec

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/core/src/hooks/useAnnounceRenderedText.ts",
    "packages/core/src/hooks/useBusyAnnouncement.ts",
    "packages/core/src/CommandPalette/busyStartSettle.ts",
    "packages/core/src/EmptyState/EmptyState.tsx"
  ]
}
```

<!-- review-applicability:v1 -->

```json
{
  "scope": "global",
  "concerns": {
    "announcements": {
      "names": [
        "useAnnounce",
        "useAnnounceRenderedText",
        "useBusyAnnouncement"
      ],
      "patterns": ["aria-live", "role=[\"'{](?:status|alert|log)\\b"],
      "claims": ["FR1", "FR2", "FR3", "FR12"]
    }
  }
}
```

## Intent

A screen-reader user hears each status change once, when it happens, at the
right urgency. A message is never lost because its live region appeared
together with its text, and never heard twice because two parts of the page
both claim it.

Builders get one rule for every component that reports status: name the one
owner of the message, and deliver transient messages through the shared
announcement channel.

## Non-goals

- Which events a component reports. Component and family records decide what
  is a status message; this record decides how it is delivered.
- Exact wording. Text comes from `architecture:internationalization`.
- Focus movement. A status message never moves focus; focus rules stay with
  `architecture:interaction-modality` and component records.
- Modal alerts that take focus, such as AlertDialog. They are not status
  messages.
- Spoken output on a specific screen reader. `spec:AST-009` owns that evidence.
- Where the channel is hosted while a native modal makes the rest of the page
  inert. `spec:AST-003` (FR15, FR18, FR20) owns hosting.
- Equivalent internal implementations remain valid when they satisfy this
  contract.

## Requirements

- **FR1 — One owner per message.** Every status message Astryx announces has
  exactly one announcement owner. No other element that shows the same words
  carries a live role (`status`, `alert`, `log`) or `aria-live`.
- **FR2 — Transient messages use the shared channel.** When the element that
  shows a message mounts, unmounts, or is replaced together with its text, the
  owner announces through the shared announcement channel, except as FR3 (an
  urgent Banner's `role="alert"` message), FR4, FR10, FR11, and FR14 provide.
  The new element
  MUST NOT carry a live role or `aria-live`, except an urgent Banner's
  `role="alert"` message (FR3).
- **FR3 — Live roles only on persistent containers.** A component MAY own a
  live role only on an element that stays mounted while its content changes.
  It MUST NOT mount that element already holding the text to announce, except
  an urgent Banner's `role="alert"` message, delivered at FR5's assertive
  urgency.
- **FR4 — A live container owns content added inside it.** Content added inside
  a mounted live container is delivered by that container, at its urgency. An
  element added with that content MUST NOT carry its own live role or announce
  the same content through the channel. A persistent component region that FR3
  allows, such as Button's loading region or an input's invalid-entry region,
  keeps its own role and delivers its own content at its own urgency.
- **FR5 — Urgency.** Outside a live container, errors and time-critical
  failures use the assertive channel. All other status messages use the polite
  channel. Inside a mounted live container, FR4 applies. Inside an open native
  modal, FR14's containers carry the same two urgencies.
- **FR6 — Once per occasion.** An occasion is one state transition or one user
  action. The owner announces once per occasion. Rerender, StrictMode replay,
  and an update to the same value do not repeat it. A new occasion with the
  same words announces again.
- **FR7 — Shown words stay readable.** Delivering through the channel does not
  hide the visible message from assistive technology. The visible element stays
  available for browse mode and `aria-describedby`. The announced words match
  the shown words.
- **FR8 — Indicators inside an owner are silent.** A visual indicator composed
  inside a component that owns the task, such as a Spinner in a busy control,
  announces nothing and carries no live role. The owning component announces its busy state once per busy start (FR6), through the channel or through a persistent region that FR3 allows. A busy start is not announced after the same operation's outcome has been announced; when the outcome announces first, the pending busy announcement is dropped.
  A standalone indicator is its own owner and follows FR2.
- **FR9 — One shared channel per document.** The channel is one polite and one
  assertive region per document. They are created empty, stay mounted for the
  document's lifetime, and clear their text shortly after each announcement so
  stale text does not linger. Messages written to a region before the previous
  one is exposed are joined in order into one announcement; none is dropped,
  except a message a `hasReplace` instance withdraws. A `useAnnounce` instance
  created with `hasReplace` states one current state of its owner, such as a
  search's result count: each message it writes withdraws that instance's
  previous message while it is not yet exposed, whatever their urgencies, and is
  spoken in the region of its own urgency; a message already exposed has been
  heard and stays. Messages from other instances, and from instances without
  `hasReplace`, still join. `useAnnounce` takes an optional options object with
  one field, `hasReplace` (default `false`), offered to every caller, Astryx's
  components and apps alike (`spec:AST-075` DEC-2):
  `useAnnounce({hasReplace: true})`; the `announce(message, politeness)` it
  returns is unchanged. FR13 says when an own-content message comes from such an
  instance. An identical message repeated within the same frame is one message
  (FR6). An empty message clears the region, including messages joined but not
  yet exposed.
  `useAnnounce` is the public way to reach it. When an open native modal encloses the
  caller, it follows FR14 instead.
- **FR10 — Rehosted owners speak through the modal they are in.** While the
  shared channel is not admitted to modal hosting, a globally hosted owner that
  `spec:AST-003` rehosts above native modals (FR16, FR18) announces through the
  containers of the modal its host sits in (FR14), otherwise through the shared
  channel. It adds no live container of its own.
- **FR11 — A message announces when it appears after the page loads.** Page
  load covers everything committed until the document finishes loading,
  including the page's first render from the server or the client. A message
  present during page load is not announced. A message inserted after the
  document finishes loading, or whose text changes after that, is announced
  once. That includes a message brought in by a client-rendered route change and
  a server-rendered message inserted by client navigation. A picker's
  empty-panel message (`spec:AST-056` FR3), which its popup also shows as
  content, announces even during page load.
  FR4 applies inside a mounted live container, and FR6 governs repeats. FR11
  covers components that announce their own rendered content;
  `component:FieldStatus`, a grouped field's status message (as in TimeInput
  inside an input group), `component:Banner`, and `component:Toast` (once per
  showing: a text change while a toast shows is not announced again) keep their
  own announcement rules.
- **FR12 — Own-content announcements behave the same everywhere.** Every
  component FR11 covers announces the element's
  rendered text, or its accessible name when it renders no text, leaving out
  `aria-hidden` content. It stays silent for text present during page load
  (except as FR11 provides for a picker's empty-panel message), announces once per later appearance or text change, and re-arms when
  the element is hidden. An appearance its owner does not re-render for is
  announced on the owner's next render (FR13). During a server render it announces nothing and adds no
  live role, and a server-renderable adopter stays server-renderable and passes
  the server-safe component boundary check. Any mechanism that satisfies this is
  valid; `architecture:react-component-runtime` INV10 places it.
- **FR13 — Own-content announcements are well behaved.** Announcing a
  component's own rendered content (FR11) happens once per occasion under
  rerender, dependency change, and StrictMode replay, does no work while the
  element is hidden, and leaves nothing behind after unmount. Action
  announcements, such as a result count from a query handler or FR8 busy
  starts, keep their own owner. A picker's own empty-panel message (FR11) comes
  from its search's `hasReplace` instance (FR9), so it replaces the search's
  result count not yet exposed, and the search's next count replaces it while it
  is not yet exposed. Content revealed
  without a re-render of its
  owner, such as when an ancestor's `hidden` attribute is removed outside
  React, is announced on the owner's next render, and nothing watches for the
  reveal while the content is hidden (`architecture:react-component-runtime`
  INV5, INV10). `architecture:react-component-runtime` INV10 owns where this
  work lives.
- **FR14 — Owners inside an open modal deliver inside it.** While the
  shared channel is not exposed inside native modals (Platform support), a
  message its owner would otherwise send through the shared channel — an FR2
  message or an action announcement such as a result count, a selection
  change, or a busy start — follows the nearest open native modal that
  encloses its owner. When Astryx renders that modal (such as a Dialog, a
  modal BottomSheet, a modal Drawer, a Lightbox, or CommandPalette), the
  message is delivered through a persistent polite container and a persistent
  assertive container inside it. When an app renders that modal without
  Astryx, the last sentence of FR14 applies. When no open native modal
  encloses the owner, the message uses the shared channel. The public `useAnnounce` takes this route: a message sent with it
  from inside such a modal, by a component or by app code, is delivered
  through that modal's containers, with no separate path. The route follows
  where the owner is when it announces, so one owner that is sometimes inside
  a modal and sometimes not needs no second announcement path. An Astryx component that
  renders an Astryx modal and announces about that modal's content, such as
  CommandPalette's result counts or Lightbox's position, is inside that modal
  for this route while it is open. App code reaches a modal's containers by
  calling `useAnnounce` from a component rendered inside that modal; a call
  made outside the modal, even by the component that renders it, takes the
  route of where that call is. When a modal closes while a message in its
  containers is not yet exposed, that message is delivered through the channel
  exposed after the close — the containers of the native modal then on top
  when Astryx renders it, or the shared channel when no native modal is open
  — so a message sent just before its modal closes, such as "Saved" followed
  by closing a Dialog, is not lost. When the modal then on top is one an app
  renders without Astryx, delivery of that message is outside this record. FR14 adds one
  container of each urgency per modal for these messages; an owner's own
  persistent FR3 region — Button's loading region, an input's invalid-entry
  region — keeps its role and urgency inside the modal as FR4 says, and an
  owner that `spec:AST-003` rehosts above the modal writes to these containers
  (FR10). FR14's containers are direct children of the modal's dialog
  element, created empty on first use (FR3), carry `status` and `alert`
  respectively (FR5), and clear shortly after each announcement; messages
  written to one before the previous is exposed are joined in order, except that
  a message from a `hasReplace` instance withdraws that instance's previous
  message not yet exposed, in either container, as FR9 says. An identical
  message repeated within the same frame is one message, and an empty message
  clears it, including messages joined but not yet exposed, as FR9 says of the
  shared channel. FR6 applies to each owner's
  messages. A busy owner's FR8 region inside a modal is
  FR14's polite container. When a later modal opens above the owner's modal
  (`spec:AST-003` FR17), the owner's containers are inert with its modal, and
  a message it announces while covered is not heard — the container clears it
  before the modal is on top again — as the owner itself is not operable
  until then. When the nearest open native modal enclosing a busy owner is
  one an app renders without Astryx, the owner announces its busy start
  through a persistent region inside that modal (FR3, FR8), including when
  that modal is itself inside an open Astryx modal; other delivery from an
  owner inside such a modal is outside this record.

### Platform support

- Supported feature/engine floor: the package's supported browsers.
- Unsupported behavior: without a document (server render), announcing is a
  no-op and renders nothing.
- While a native modal dialog is open, the shared channel on the page body is
  not exposed to assistive technology until `spec:AST-003` admits it to modal
  hosting. Owners rehosted above the modal use that modal's containers (FR10),
  and an owner rendered inside the modal — a busy control (FR8), a picker's
  selection and result messages, a sheet's search outcome — announces through
  the persistent containers inside that modal (FR14). Delivery from an owner
  that is neither inside the modal nor rehosted above it is outside this
  record. Inside a native modal that Astryx does not render, a busy owner
  announces its busy start through a persistent region inside that modal
  (FR3, FR8), and other delivery is outside this record.
- Browser evidence: DOM and accessibility-tree checks prove routing (FR1–FR5,
  FR7–FR10, FR14). Spoken timing, order, and repetition on real AT are
  recommended `spec:AST-009` follow-up, not a merge or release requirement.

### Live region module block

The shared announcement channel these requirements describe, as the module Toast and ChatMessageList compose, in the vocabulary of `architecture:component-contracts`.

```astryx
module: live-region
ports:
  politeness:
    type: enum[polite,assertive]
    doc: The politeness the component binds.
```

## Current-state impact

- `component:FieldStatus` AR1 and `component:Banner` FR8 defer to FR4 inside a
  mounted live container; elsewhere they already match FR2, FR5, and FR7.
- `architecture:react-component-runtime` INV5 gains the authority it requires
  for the document-owned channel (FR9). INV2 and INV3 already require FR6.
- Switch: busy is announced through the channel, and the thumb Spinner also
  mounts with `role="status"`. Under FR8 the thumb Spinner is silent. Under FR6
  StrictMode replay does not repeat the busy announcement.
- Spinner (standalone): mounts with `role="status"` and its name. Under FR2 and
  FR11 it announces its label through the channel when it appears after page
  load, and stays silent when present at page load. The role and name it
  exposes without a live role are outside this record.
- `family:input-fields` members and other busy controls (TextInput, TextArea,
  Selector, MultiSelector, ComplexSelector, Typeahead, Tokenizer, the date and
  time inputs, FileInput, CheckboxInput, CommandPaletteInput,
  DropdownMenuSubMenu, Thumbnail, and the lab EmojiPicker, Schedule, and
  Comments history loaders): each composes a Spinner with
  `role="status"` inside the busy control. Under FR8 that Spinner is silent and
  each control announces its own busy state through the channel. Switch
  already does. CommandPalette opens as a native modal, so it announces each busy
  start, including its load on opening or clearing the query, through a
  persistent region inside its dialog (FR3); under FR14 that region is the
  dialog's polite container.
- Owners inside Astryx modals (FR14): `useAnnounce` writes only to the
  page-body channel. Under FR14 it follows the nearest open native modal
  enclosing the caller, delivering into that modal's containers when Astryx
  renders it, so owners and app code rendered inside a modal need no separate
  path. Channel messages that are not exposed inside a modal and become
  audible, including app messages sent with `useAnnounce`: a Selector, MultiSelector, Typeahead, Tokenizer, date or time
  input, or any other channel caller rendered inside a Dialog, a modal
  BottomSheet, a modal Drawer, or a Lightbox. A busy owner inside a modal
  already announces its busy start inside the dialog; its region is FR14's
  polite container, so busy starts written to it before the previous is
  exposed are joined instead of the last one replacing the others, and a busy
  owner in a non-modal sheet or drawer nested inside an open modal announces
  in that modal rather than on the page body. CommandPalette's result counts
  and empty results (its busy starts already use its in-dialog region) and
  Lightbox's position and zoom messages are sent from above the modal each
  renders, so routing by where the caller is does not reach the modal; under
  FR14 each delivers them into its own open modal, a change in each component
  beside `useAnnounce`. A message pending when its modal closes is
  written inside the dialog or on the inert page body; under FR14 it moves to
  the channel exposed after the close.
- ChatMessageList: its top loading Spinner is a `role="status"` child of the
  log. Under FR4 and FR8 it is silent, and ChatMessageList announces its loading
  through the channel.
- EmptyState: its root mounts a live role together with its text. Under FR2,
  FR11, and FR12 it carries no live role and announces when it appears
  after page load. EmptyState stays server-renderable.
- The ChatComposer status bar carries no live role and announces the caller's
  status message from its own Effect. That is own content, so under
  `architecture:react-component-runtime` INV10 it moves onto the shared module.
- The chat trigger menu's loading row carries no live role. Its "Searching…"
  announcement is the menu's busy start under FR8 and keeps its own owner.
- Button: its persistent loading region fits FR3, except when a Button first
  renders loading and the region mounts holding its text. Inside a live
  container it keeps its role and urgency (FR4).
- DateInput, DateTimeInput, TimeInput, and NumberInput: their persistent
  assertive invalid-entry regions fit FR3 and, inside a live container, keep
  their role and urgency (FR4).
- ChatSystemMessage: forces `role="status"` inside the `role="log"` list. Under
  FR4 the log delivers it; dividers and dates are ordinary log content.
- ChatTypingIndicator (lab): announces its label from its own Effect. Inside a
  live log it follows FR4; otherwise it follows FR11 through FR13. It keeps its
  own Effect because the core module is not published to lab (INV10).
- Comments (lab): its error banners and progress label mount live roles
  together with their text. Inside a live log they follow FR4; otherwise FR2.
- Selector and MultiSelector show their empty-panel message as the content of
  the empty popup, a group named as its listbox is, and also announce it,
  even at page load (FR11, `spec:AST-056` FR3). Typeahead and CommandPalette announce their empty state after page load and are otherwise unchanged.
- `component:FieldStatus` AR1 is unchanged: a field message announces on first
  mount, because it reports the field's state when the field appears.
- `component:Banner` FR8: the caller announces an async outcome from its
  transition handler, because only the caller knows whether a Banner is a new
  outcome or persistent content; an urgent message may instead carry
  `role="alert"`, which Banner places on its message element (FR2, FR3). FR11 and FR12 cover components that
  announce their own content.
- `useAnnounce`: messages written in the same frame are joined instead of the
  last one replacing the others, except from a `hasReplace` instance (FR9).
- `useAnnounce` collapses an identical message repeated in the same frame into
  one (FR9), and busy owners drop a pending busy announcement once the same
  operation's outcome has announced (FR8).
- Selector, MultiSelector, Typeahead, Tokenizer's sheet, CommandPalette, and
  PowerSearch announce a result count on each query change, and MultiSelector
  also its create row. Written within one frame, as a barcode scanner,
  dictation, or automation types, one owner's superseded counts are joined
  (`1 result Create "Urg" Create "Urge" …`), and a count followed by the empty
  panel's message says both. Under FR9, FR13, and FR14 each sends its result
  count, and MultiSelector its create row, through a separate
  `useAnnounce({hasReplace: true})` instance, so only the current one is spoken,
  and selection messages keep their own plain instance. `useAnnounce` gains that
  optional option; Astryx's own result counts use it, including the comboboxes
  `spec:AST-075` DEC-2 composes (its FR7) and Tokenizer's sheet. Instances
  without it keep joining.
- `spec:AST-037` FR9 (Timer adds no unsolicited live region) already conforms.
- Consumer tests that query these elements by `status` or `alert` role change.
  Release notes name each affected component.

## Verification

| Contract      | Verification                                                              | Representative states                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1, FR4      | Shared test: one live owner per announced message                         | Toast shown; busy Switch; system notice, FieldStatus error, and failure Banner inside a chat log; busy Button and invalid DateInput inside a chat log (pass)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | A live role on a second element, or a channel announcement of content added inside a live container, fails                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| FR2, FR3      | Shared test: no live element mounts holding its text                      | Conditional status, toast card, standalone Spinner                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Mounting `role="status"` with text fails                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| FR5           | Channel routing tests                                                     | Error, warning, success, loading                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Routing an error to polite, or a success to assertive, fails                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| FR6           | StrictMode and rerender tests on the channel spy                          | Busy start, repeated rerender, same-value update, new occasion                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Two announcements for one occasion, or none for a new one, fails                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| FR7           | Accessibility-tree check of the visible message                           | FieldStatus attached/detached, toast card                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Hiding the visible text or a word mismatch fails                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| FR8           | Shared test: no live role inside a busy owner; channel spy on the owner   | Busy TextInput, Selector, Switch thumb, ChatMessageList loader, busy CommandPalette (region inside its dialog), operation that settles before its busy announcement is exposed                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | A composed indicator with a live role or its own announcement, or a busy owner that announces nothing, fails, or a busy start announced after its outcome, fails                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| FR9           | `useAnnounce` tests                                                       | First use, many components, region removed, server render, two messages in one frame, clear after a joined message, the same message twice in one frame, a `hasReplace` instance's messages written in one frame, two pickers' result counts in one frame, a result count followed by its picker's empty-panel message and the reverse, a `hasReplace` message already exposed when the next is written, messages from instances without `hasReplace` in one frame, one picker's result count and selection message in one frame (separate instances), a polite message followed by an assertive one from one `hasReplace` instance                                                                                                                                                                                                                                                                                                                                       | A second document-level region pair, stale text after the clear delay, a dropped same-frame message from another instance or from an instance without `hasReplace`, a `hasReplace` instance's superseded message spoken with its next one, its polite message still spoken after its assertive one, the newer spoken at the older's urgency, an exposed message taken back, or a joined message surviving a clear fails, or an identical same-frame repeat announced twice, fails                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| FR10          | Accessibility-tree check with a Dialog open                               | Info and error toast shown over an open Dialog                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | A toast that reaches only the body-level channel, no exposed live container, or a live container the viewport adds of its own, fails                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| FR14          | Hook tests and an accessibility-tree check with an Astryx modal open      | Owner outside any modal, inside an open non-modal dialog, inside an open modal (polite and assertive, repeat of the same words, empty message), busy start inside a modal, busy start inside a native modal an app renders without Astryx, alone and opened inside an Astryx Dialog; a modal sheet's row toggle in a real engine, app code calling `useAnnounce` inside a Dialog, CommandPalette result count and Lightbox position message while each is open, a message followed by closing its Dialog before it is exposed (inside another open modal and on the page), a message pending when a CommandPalette opened over a Dialog closes, app code calling `useAnnounce` outside the Dialog it renders (body-level channel); a search's result counts written in one frame inside a modal sheet; a polite then an assertive message from one `hasReplace` instance inside a modal; a result count followed by its picker's empty-panel message inside a modal sheet | A channel message from inside an open modal that reaches only the body-level channel, an FR14 container mounted holding its text, a second FR14 container of one urgency in one dialog, an FR14 container the engine's accessibility tree omits, a dropped message of two from different instances written before the first is exposed, a `hasReplace` instance's superseded message spoken from an FR14 container, its polite message still spoken from the modal's polite container after its assertive one, or a count spoken with its picker's empty-panel message from an FR14 container, an empty message that leaves text in the modal's FR14 container, an app `useAnnounce` message from inside an Astryx modal that reaches only the body-level channel, a CommandPalette or Lightbox message about its open modal that reaches only the body-level channel, a message lost when its modal closes before it is exposed, or a pending message handed to a channel still inert after the close, a busy start inside an app-rendered native modal that reaches only the body-level channel, or one inside an app-rendered native modal nested in an Astryx Dialog that is delivered to the Dialog's FR14 container fails |
| FR11, FR12    | Helper and component tests                                                | EmptyState present at page load, server-rendered, inserted later, text changed, hidden and shown again, brought in by a client-rendered route change, inside a chat log, empty Selector panel open at page load, server-rendered message inserted by client navigation, message inserted after first render but before the document finishes loading (silent)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Announcing at page load or during a server render (other than a picker's empty-panel message, FR11), missing a later insertion or a server-rendered message inserted by client navigation, a client-rendered route change, or an empty Selector panel at page load, repeating one occasion, or also using the channel inside a live container fails                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| FR12 (server) | Server-safe component boundary check plus a server render of each adopter | EmptyState rendered on the server and hydrated                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | An adopter that fails the boundary check, or emits an announcement or live role from a server render, fails                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| FR13          | Helper StrictMode, hide/show, and unmount tests on each adopter           | EmptyState, Spinner, ChatComposer status bar, ChatTypingIndicator; an ancestor's `hidden` attribute removed outside React                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | A duplicate announcement under StrictMode, work while hidden, or a resource left after unmount fails; revealed content not announced on the owner's next render, or an observer, listener, or timer running while the content is hidden, fails                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| FR6 (AT)      | Recommended `spec:AST-009` real-AT follow-up                              | Toast, busy Switch, chat notice                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Missing, repeated, or out-of-order speech fails                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

## Decision log

### DEC-1 — One owner per message, delivered through the shared channel

**Reference:** `spec:AST-086/DEC-1`
**Decider:** cixzhang, 2026-10-15

Several components show status while also claiming it in a second place, or
mount a live region already holding its text. Screen-reader users then hear a
message twice or not at all. One owner and one shared, always-mounted channel
removes both failures with a single rule, and matches the delivery
`component:FieldStatus` already uses.
Owners that `spec:AST-003` rehosts above native modals write to the
containers of the modal they sit in (FR10, FR14), so no page carries a second
set of empty live containers.

Rejected: delivering transient messages through each component's own live
region — the page gains many competing regions and two-owner duplicates recur.

### DEC-2 — A message announces when it appears after the page loads

**Reference:** `spec:AST-086/DEC-2`
**Decider:** cixzhang, 2026-10-22

A message that is on the page when it loads is read with the page. Announcing it
interrupts people with something they are about to read. A message that appears
later is news and is announced once. Page load is the boundary because it is the
one every app shares without extra code.
Every self-announcing component behaves the same way (FR12).

Rejected: announcing on every mount — page loads would speak every empty state
and spinner on screen.

### DEC-3 — An owner inside an Astryx modal announces inside it

**Reference:** `spec:AST-086/DEC-3`
**Decider:** cixzhang, 2026-10-23

A control rendered inside an open Astryx modal — a modal sheet's checkbox rows,
its search, a busy control — is heard only through containers inside that
dialog, because the page-body channel is outside the modal's exposed subtree.
Busy starts already took that route (FR8); FR14 gives every status message
from such an owner the same route, chosen per announcement by where the owner
is, so a component that is sometimes modal-hosted and sometimes inline keeps
one announcement path. One FR14 container per urgency per dialog keeps FR1's
single owner and FR9's joining and clearing inside the modal, beside the
owners' own FR3 regions, which FR4 already lets stand. The public
`useAnnounce` follows the same route, so a message an app sends from inside a
modal is heard as well as one a component sends.

Rejected: an internal route that each component adopts while the public
`useAnnounce` keeps writing to the page body — app messages from inside a modal
stay silent; admitting the shared channel to modal hosting — `spec:AST-003` owns
hosting and has not admitted it; a per-component region for each message —
competing regions and two-owner duplicates inside one dialog.

### DEC-4 — A `hasReplace` instance replaces its own pending message

**Reference:** `spec:AST-086/DEC-4`
**Decider:** pending (the approving engineering owner)

FR9 joins messages written before the previous one is exposed, so two components
speaking in the same frame are both heard. Messages that state one current state
differ: each supersedes the one before, so joining them speaks states that no
longer apply, and a search typed into faster than a frame says every count in
between. An instance created with `hasReplace` withdraws its own pending
message, which keeps every owner heard and speaks only what is true now, in the
shared channel and in FR14's containers alike. The reasons are those of
`architecture:interaction-modality` INV8, under which superseded work does not
change the current status or announcement, and of FR8, which drops a busy start
its outcome overtakes. The instance is the unit, so a component gives each state
it reports its own instance, and `useAnnounce` offers the option to every
caller, because Astryx's comboboxes compose the same hook products do
(`spec:AST-075` DEC-2); an instance without it keeps joining.

Rejected: each owner debouncing its own messages — every announcement waits,
and every owner repeats the rule.

## Open questions

None.
