---
schema_version: 3
template_version: 7
kind: component
id: component:RichTextEditorToolbar
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-11-06
owners: [cixzhang]
review_triggers: [behavior, layout, theming, accessibility]
verified_by:
  [
    packages/richtext/src/RichTextEditorToolbarLink.test.tsx,
    packages/richtext/src/__tests__/RichTextEditorToolbar.a11y.chromium.spec.ts,
  ]
modules: []
families: []
design_specs: []
architecture: [architecture:icon-resolution-and-component-slots]
contributing: []
system_specs: [spec:AST-061, spec:AST-061/DEC-8, spec:AST-087/FR11]
---

# RichTextEditorToolbar component contract

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/richtext/src/internal/ToolbarLinkPopover.tsx",
    "packages/richtext/src/internal/linkSelectionHighlight.ts",
    "packages/richtext/src/linkForm.tsx"
  ]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | None beyond `spec:AST-061`; this record owns the link control's interaction.                                                                                                                                                                                                                |
| Behavior                | The Link button, or Cmd/Ctrl+K in the editor, opens a non-modal popover attached to the Link button that holds one URL field and Apply, Remove (in a link) and Cancel. With `RichTextEditorLinkPopoverPlugin` on and the caret in a link, Cmd/Ctrl+K opens that plugin's link form instead. |
| End-user impact         | People add or edit a link without a modal dialog over the text they are linking, and keep their place: focus and the selection return to the editor when the popover closes.                                                                                                                |
| Builder impact          | None. `promptForUrl` still replaces the built-in popover.                                                                                                                                                                                                                                   |
| Compatibility/readiness | The link UI is a non-modal popover, not a modal dialog; no prop changes.                                                                                                                                                                                                                    |
| Review checks           | Reject a modal link surface, a closed popover that leaves focus or the selection outside the editor, a new `richtext:*` icon key for the form's buttons, or a popover off its button.                                                                                                       |
| Governing rules         | `spec:AST-061`; `spec:AST-087` FR11; `architecture:icon-resolution-and-component-slots` INV10.                                                                                                                                                                                              |

This table is a review projection; the body below is authoritative.

## Intent

RichTextEditorToolbar is the formatting toolbar for RichTextEditor. This record
owns its link control: how a person adds, edits and removes a link from the
toolbar. The rest of the toolbar follows `spec:AST-061`.

Consumer syntax and examples belong in `RichTextEditor.doc.mjs`.

## Compatibility and migration

- Released default preserved: `no` — the link control opens a popover instead
  of a dialog.
- Compatibility class: interaction change with no prop, default or API change.
- Controlled/uncontrolled behavior: unchanged.
- Migration decision: DEC-1.

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The link popover: when it opens, its placement, its form, and where focus
  and the selection go when it closes.

**Does not own / non-goals**

- The toolbar's props — owned by `spec:AST-061`.
- Link URL sanitizing — owned by `sanitizeUrl` in `@astryxdesign/richtext`.
- Anchoring at a text selection — the Core Popover anchors only to a button.

## Public concepts

| Concept      | Closed values or states | Meaning                                                                     | Availability by variant/orientation/state | Default | Owner                             | Stability | Invalid-value behavior                           |
| ------------ | ----------------------- | --------------------------------------------------------------------------- | ----------------------------------------- | ------- | --------------------------------- | --------- | ------------------------------------------------ |
| Link popover | closed, adding, editing | Whether the link form shows, and for a new link or one the selection is in. | Editable editor with the Link button      | closed  | `component:RichTextEditorToolbar` | stable    | A refused URL keeps the form open with an error. |

### Contract block

This record's contract, in the vocabulary of `architecture:component-contracts`. `pnpm check:contracts` validates it.

```astryx
component: RichTextEditorToolbar
cites: [FR1, FR5]
outcome:
  role: toolbar
  name: visible-label
  reachable: when-enabled
  sequential: confirm
parts:
  root: {}
props:
  label:
    type: string
    default: '''Text formatting'' (translated)'
    doc: Accessible label for the toolbar element.
  headingLevels:
    type: list[enum[h1,h2,h3]]
    default: '[''h1'', ''h2'', ''h3'']'
    doc: Which heading levels the block-format selector offers, in order.
  size:
    type: enum[sm,md,lg]
    default: sm
    doc: Size of the toolbar's controls; it also sets the toolbar's padding.
  hasLink: {type: boolean, default: true, doc: Whether to show the link button.}
  promptForUrl:
    type: function(string->string)
    doc: A synchronous URL prompt that replaces the built-in link popover when the link button is pressed on a selection that is not a link.
  hasNewTabLinks:
    type: boolean
    default: true
    doc: Whether links made with the toolbar open in a new tab.
  endContent:
    type: content
    doc: Extra items at the end of the toolbar, after a divider, such as mention or AI controls.
offers:
  activation: [direct-press, focus-activate, spoken-name]
  press-feedback:
    - hover-overlay+press-overlay
    - press-overlay
    - press-invert
    - activate-flash
    - earcon
  focus-indication: [focus-ring-on-keys, focus-invert, no-focus-indication]
```

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Basis                                                                         |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| FR1 | The toolbar's link control opens an anchored, non-modal popover attached to its Link button instead of a dialog; it holds the URL field and Apply/Cancel, and focus and the selection return to the editor at the link on Enter, Escape or Cancel. The popover holds Remove while the selection is in a link.                                                                                                                                                                                                                                                                                                                                     | Owner decision, Nov 6 2026 (Cindy) (DEC-1)                                    |
| FR2 | The popover opens above the toolbar and flips below it only when there is no room above, so it does not cover the editor's first lines.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Design decision (Ernest, design owner) (DD1)                                  |
| FR3 | Cmd/Ctrl+K in the editor opens the same popover. It first brings the Link button into view, in the page and in the toolbar's row, so the popover opens beside it. With `RichTextEditorLinkPopoverPlugin` on and the caret in a link, Cmd/Ctrl+K opens that plugin's link form instead (`component:RichTextEditorLinkPopoverPlugin` FR3).                                                                                                                                                                                                                                                                                                          | Current behavior                                                              |
| FR4 | Apply and Cancel draw the shared `check` and `close` icons, so a theme restyles them through `icons`. Remove draws fixed component artwork. The form adds no `richtext:*` icon key.                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `spec:AST-087` FR11; `architecture:icon-resolution-and-component-slots` INV10 |
| FR5 | The popover is at most 320 px wide and never wider than the viewport's gutters, so at phone width the field and its buttons stay on one row inside the screen.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Current behavior                                                              |
| FR6 | The URL field starts empty with the `example.com` placeholder, asks touch screens for a URL keyboard, marks no spelling, and takes focus as the popover opens. A URL that cannot be linked shows an error under the field and keeps focus there.                                                                                                                                                                                                                                                                                                                                                                                                  | Current behavior                                                              |
| FR7 | While the popover is open, the editor marks the text the address will reach, in the system selection colors, drawn under the text as the browser draws its own selection, so the words keep their contrast and no element covers them. The mark is the selection the popover links, so a press that moves the page's selection elsewhere changes neither, and a selection that reaches into a link marks that whole link, as a caret in one does, because Apply re-addresses every link it touches. It stays on its text through a scroll and a reflow, and it closes with the popover. A caret outside a link reaches no text, and gets no mark. | New behavior; `spec:AST-020` FR1 for the text's contrast                      |

## Accessibility contract

- **AR1 — The Link button names its popup.** It carries `aria-haspopup="dialog"`
  and `aria-expanded`, and controls the popover, which is a labelled
  non-modal dialog ("Insert link" or "Edit link") outside the toolbar's roving
  tab stop, so Tab moves through the form.

## Design relationships

### Design decisions

<!-- design-decisions:v1 -->

| ID  | Decision                                  | Intent or reason                                                        | Applies to   | Allowed variation                        |
| --- | ----------------------------------------- | ----------------------------------------------------------------------- | ------------ | ---------------------------------------- |
| DD1 | The link popover opens above the toolbar. | The linked words are often on the editor's first lines, right below it. | Link popover | Flips below when there is no room above. |

## Family and system relationships

- `spec:AST-061` owns the toolbar's props; this record owns the link control's
  interaction.

## Verification map

| Contract | Verification                                                                                                                                                                                                               | Representative states                                                                           | Mutation or failure expectation                                                                                                   | Audit section |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| FR1, AR1 | `RichTextEditorToolbarLink.test.tsx` popover, Enter, Escape, Cancel, edit and Remove cases; `RichTextEditorToolbar.a11y.chromium.spec.ts`                                                                                  | adding, editing, refused URL                                                                    | A modal surface, or focus or the selection left outside the editor, fails.                                                        | —             |
| FR3      | `RichTextEditorToolbarLink.test.tsx` Cmd/Ctrl+K case; `RichTextEditorLinkPopoverPlugin.test.tsx` Cmd/Ctrl+K case                                                                                                           | button in view, button scrolled away, caret in a link with the link popover plugin on           | Opening without bringing the button into view, or opening the toolbar's popover over the plugin's form, fails.                    | —             |
| FR4      | `RichTextEditorToolbarLink.test.tsx` shared-icon case                                                                                                                                                                      | default icons, registered `check`/`close`                                                       | A new `richtext:*` key, or Apply and Cancel ignoring the shared icons, fails.                                                     | —             |
| FR6      | `RichTextEditorToolbarLink.test.tsx` field and refused-URL cases                                                                                                                                                           | empty, refused                                                                                  | Missing native hints, or focus leaving the field on a refused URL, fails.                                                         | —             |
| FR2, FR5 | Evidence gap: no automated test asserts placement or width; real-browser screenshots at desktop and 390 px support them.                                                                                                   | desktop, phone width                                                                            | —                                                                                                                                 | —             |
| FR7      | `RichTextEditorToolbarLink.test.tsx` selection-mark, noted-selection, caret-in-link, part-of-a-link and caret cases; `RichTextEditorToolbar.a11y.chromium.spec.ts` mark case, in a real browser over a scroll and a reflow | a selection, a selection the editor no longer holds, a caret in a link, part of a link, a caret | A mark on less text than Apply reaches, one an element covers, one left where the lines were, or one left behind on close, fails. | —             |

## Decision log

### DEC-1 — The link control opens a popover on its Link button

**Reference:** `component:RichTextEditorToolbar/DEC-1`
**Decider:** `cixzhang`, `2026-11-06`

A person adding a link keeps the text they are linking in view: the link form
is a small non-modal popover attached to the Link button instead of a modal
dialog.

Rejected: a popover on fine pointers with a dialog or bottom sheet on phones.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
