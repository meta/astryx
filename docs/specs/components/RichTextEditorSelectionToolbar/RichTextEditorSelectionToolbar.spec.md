---
schema_version: 3
template_version: 8
kind: component
id: component:RichTextEditorSelectionToolbar
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang]
review_triggers: [behavior, layout, accessibility]
verified_by:
  [
    packages/richtext/src/RichTextEditorSelectionToolbar.test.tsx,
    packages/richtext/src/publicSurface.test.ts,
    packages/richtext/src/__tests__/RichTextEditorSelectionToolbar.a11y.chromium.spec.ts,
    packages/richtext/src/__tests__/RichTextEditorSelectionToolbarAudit.a11y.chromium.spec.ts,
  ]
modules: []
families: []
design_specs: []
architecture: [architecture:layer-runtime, architecture:react-component-runtime]
contributing: []
system_specs: [spec:AST-106, spec:AST-061/DEC-8]
---

# RichTextEditorSelectionToolbar component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `RichTextEditorSelectionToolbar` and `RichTextEditorSelectionToolbarProps` from `@astryxdesign/richtext`, with one prop, `hasNewTabLinks` (default `true`), plus base props and a `ref` on the toolbar's root, used through `plugins`.                                                                                                                              |
| Behavior                | A selection with visible text in an editable, focused editor shows a bar of format buttons and Link beside it, above a one-line or upward selection and below a downward one, flipping for room. Alt+F10 enters it; Escape returns to the kept selection.                                                                                                           |
| End-user impact         | People format the words they selected where they selected them, by pointer, touch or keyboard, without moving to a toolbar above the text.                                                                                                                                                                                                                          |
| Builder impact          | Opt-in: passing the plugin turns it on; leaving it out turns it off.                                                                                                                                                                                                                                                                                                |
| Compatibility/readiness | Released, additive export. Draft observational record of shipped behavior. FR3 gap: a format button pressed from the keyboard (Enter or Space) applies its format, then moves focus back to the text with the words still selected, so the next Enter or Space replaces those words and the next arrow key collapses the selection instead of moving along the bar. |
| Review checks           | Reject a bar that takes focus when it appears, a bar in a read-only or disabled editor, a bar that moves a block, or Link in a table cell selection.                                                                                                                                                                                                                |
| Governing rules         | `spec:AST-106` (the Selection format bar row and its notes, FR2, FR6, FR7); `spec:AST-061/DEC-8`.                                                                                                                                                                                                                                                                   |

This table is a review projection; the body below is authoritative.

## Intent

RichTextEditorSelectionToolbar is `spec:AST-106`'s selection format bar: a
person formats selected text from a bar beside the selection. A product turns
it on by passing the plugin to `plugins`.

Consumer syntax and examples belong in `RichTextEditorSelectionToolbar.doc.mjs`.

## Compatibility and migration

- Released default preserved: `yes` — the plugin is opt-in.
- Compatibility class: additive export.
- Controlled/uncontrolled behavior: not applicable.
- Migration decision: none.

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- When the bar shows, its side of the selection, its controls, and how focus
  enters and leaves it.

**Does not own / non-goals**

- The format commands, their glyphs and the link form — owned by
  `component:RichTextEditorToolbar` and `spec:AST-061`.
- Roving focus and its keyboard hint inside the bar — owned by the Core
  `Toolbar`.
- Anchoring and flipping — owned by `architecture:layer-runtime`.
- Whether the built-in link plugin is on — owned by `spec:AST-061/DEC-8`.

## Public concepts

### Props

| Prop             | Type      | Default | The caller decides                                                                       | Needs | Basis                                                                                                                                   |
| ---------------- | --------- | ------- | ---------------------------------------------------------------------------------------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `hasNewTabLinks` | `boolean` | `true`  | Whether a link made from the bar gets `target="_blank"` and `rel="noopener noreferrer"`. | none  | precedent: `RichTextEditorToolbar.hasNewTabLinks` and `RichTextEditorLinkPopoverPlugin.hasNewTabLinks`, the same name, type and default |

### Concepts

| Concept        | Closed values or states | Meaning                                                                        | Availability by variant/orientation/state | Default | Owner                                      | Stability | Invalid-value behavior |
| -------------- | ----------------------- | ------------------------------------------------------------------------------ | ----------------------------------------- | ------- | ------------------------------------------ | --------- | ---------------------- |
| Bar            | hidden, shown           | Whether the bar shows beside the selection (FR1).                              | Editable editor with the plugin           | hidden  | `component:RichTextEditorSelectionToolbar` | stable    | Not applicable.        |
| Side           | above, below            | Which side of the selection the bar takes (FR2).                               | Shown bar                                 | above   | `component:RichTextEditorSelectionToolbar` | stable    | Not applicable.        |
| Selection kind | text, table cells       | A range of text, or a selection of table cells; table cells get no Link (FR4). | Shown bar                                 | text    | `component:RichTextEditorSelectionToolbar` | stable    | Not applicable.        |

## Behavioral and layout contract

Draft requirements identify their basis so observed code is not mistaken for an
intentional decision. A `current` contract contains no unresolved rows.

| ID  | Candidate invariant                                                                                                                                                                | Basis                                                     | Draft review state |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ------------------ |
| FR1 | The bar shows beside a selection with visible text, or a table cell selection, while the editor is editable and focused.                                                           | `spec:AST-106` Selection format bar                       | settled            |
| FR2 | The bar sits above a one-line or upward selection and below a downward one, flipping for room. It moves no block of the document.                                                  | `spec:AST-106` Selection format bar, FR6                  | settled            |
| FR3 | The bar never takes focus when it appears. Alt+F10 (⌥F10) moves focus into it, arrow keys move between its controls, and Escape returns focus to the text with the selection kept. | `spec:AST-106` Selection format bar                       | settled            |
| FR4 | The bar holds the format buttons and Link. A table cell selection gets the format buttons without Link, and Link follows the built-in `link` key.                                  | `spec:AST-106` Selection format bar; `spec:AST-061/DEC-8` | settled            |
| FR5 | Cmd/Ctrl+K opens the bar's link popover when no top toolbar took the key. Links made from the bar follow `hasNewTabLinks` (default `true`), as on the link popover.                | `spec:AST-106` Selection format bar                       | settled            |
| FR6 | A read-only or disabled editor shows no bar, even with focus and a selection in its text.                                                                                          | `spec:AST-106` Selection format bar                       | settled            |
| FR7 | The bar adds no content: the value and its Markdown are the same while it shows.                                                                                                   | `spec:AST-106` FR2, Selection format bar                  | settled            |

FR3 gap: a format button pressed from the keyboard (Enter or Space) applies its format, then moves focus back to the text with the words still selected, so the next Enter or Space replaces those words and the next arrow key collapses the selection instead of moving along the bar.

### Structure

| Part           | Inside       | Present when                             | Layout it controls                                                     |
| -------------- | ------------ | ---------------------------------------- | ---------------------------------------------------------------------- |
| Anchor         | editor frame | the bar shows                            | Places the layer beside the selection; takes no space.                 |
| Surface        | none (layer) | the bar shows                            | Holds the toolbar and the link form; caps the bar's width to the page. |
| Toolbar        | Surface      | the bar shows                            | Lays the controls out in one row.                                      |
| Format buttons | Toolbar      | the bar shows                            | none                                                                   |
| Link button    | Toolbar      | a text selection with the link plugin on | none                                                                   |
| Link form      | Surface      | the link form is open                    | Sits beside the Link button.                                           |

### Web platform

| Props                                  | Part they reach                              | Basis or exception                                                                            |
| -------------------------------------- | -------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `ref`, `className`, `style`, `xstyle`  | Toolbar root                                 | precedent: `RichTextEditorToolbar`, which passes them to the Core `Toolbar` root the same way |
| `data-*`, other `aria-*`, DOM handlers | the `role="toolbar"` element inside the root | precedent: `RichTextEditorToolbar`; the toolbar keeps its own role and name                   |

### Allowed variation

- **AV1 — Side.** The bar may take the other side of the selection when there
  is no room (FR2).

### Representative states

| State                         | Required invariant                                     | Allowed variation         |
| ----------------------------- | ------------------------------------------------------ | ------------------------- |
| One-line or upward selection  | Bar above the selection, focus in the text (FR2, FR3). | Below when no room above. |
| Downward selection over lines | Bar below the selection (FR2).                         | Above when no room below. |
| Table cell selection          | Format buttons, no Link (FR4).                         | none                      |
| Read-only or disabled editor  | No bar (FR6).                                          | none                      |
| Coarse pointer                | Every control takes the 44 px touch target (AR2).      | none                      |

## Accessibility contract

- **AR1 — Named controls.** Every control on the bar is named for assistive
  technology (`spec:AST-106` Selection format bar, FR7).
- **AR2 — Touch targets.** Under a coarse pointer each control takes Button's
  shared 44 px touch target (`spec:AST-106` Selection format bar).
- **AR3 — Keyboard reach.** Every control is reachable by keyboard from the
  selection (FR3, `spec:AST-106` FR7).

## Observed today, not decided

These describe shipped behavior that the receipts below verify. No record decides them;
they promise nothing and may change (`spec:AST-029` FR4).

| Observation                                                                                                                                                                                                                                        | Receipt                                                                                |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Focus in the bar, or an open link form, keeps the bar shown; the bar hides while a pointer drag is in progress.                                                                                                                                    | unit anchored-layer and link cases; audit spec placement and drag cases                |
| The anchor is one pixel wide at the selection's focus and as tall as the selected lines, and the bar centers on it.                                                                                                                                | unit anchored-layer case                                                               |
| Home and End move along the bar. The toolbar carries `aria-keyshortcuts="Alt+F10"`.                                                                                                                                                                | unit Alt+F10 case; browser keyboard receipts                                           |
| Escape from a control reached another way also returns to the kept selection. An Escape that ends an input-method composition, or one the link form claims, is not the bar's. A pointer press on a control keeps the editor's focus and selection. | unit Escape cases                                                                      |
| The controls read Bold, Italic, Underline, Strikethrough, Inline code, Link, from the inline start. Each format button shows as pressed when the selection carries that format, and in a table cell selection formats every selected cell.         | unit control-order, format and table cases; audit spec keyboard-rtl case; rtl:audit D2 |
| Link opens the shared link form beside the Link button and shows as pressed while the selection is in a link or the form is open. Cmd/Ctrl+K does nothing in a table cell selection or while the link plugin is off.                               | unit link, Cmd/Ctrl+K and link-plugin-off cases                                        |
| The toolbar is named "Selected text", and the controls carry the names above, translated for the active locale.                                                                                                                                    | unit control-order case; browser axe pass                                              |
| Tab from the bar moves focus to the next control in the page's order, and the bar hides because focus has left the editor. Shift+Tab from there returns to the text with the selection kept, and the bar shows again.                              | audit spec Tab case                                                                    |
| The bar measures the selection only after an editor update or a resize, not on scroll; CSS anchor positioning keeps it on the anchor through a scroll.                                                                                             | existing browser spec scroll case                                                      |

## Design relationships

No component-local design decision.

## Family and system relationships

- `spec:AST-106` owns the selection format bar; this record states how the
  shipped plugin meets it.
- `component:RichTextEditorToolbar` owns the format commands, glyphs and link
  form the bar shares.

## Verification map

| Contract | Verification                                                                                                                                                                                                                       | Representative states                                      | Mutation or failure expectation                                           | Audit section |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------- | ------------- |
| FR1, FR2 | `RichTextEditorSelectionToolbar.test.tsx` anchored-layer case; `RichTextEditorSelectionToolbar.a11y.chromium.spec.ts` overlay, scroll and phone cases; `RichTextEditorSelectionToolbarAudit.a11y.chromium.spec.ts` placement cases | one line, upward, downward over lines, the page's top edge | A bar on the wrong side, or one that moves a block, fails.                | —             |
| FR3      | unit Alt+F10 and Escape cases; both browser specs' keyboard cases, left to right and right to left                                                                                                                                 | Alt+F10, arrows, Escape                                    | Focus taken on appear, or Escape that loses the selection, fails.         | —             |
| FR4, FR5 | unit control, format, link, table, Cmd/Ctrl+K and link-plugin-off cases                                                                                                                                                            | text, table cells, link plugin off, top toolbar beside     | Link in a table selection, or Cmd/Ctrl+K taken from a top toolbar, fails. | —             |
| FR6      | unit read-only and disabled cases, with focus and the page's selection on the words; audit spec drag cases                                                                                                                         | read-only, disabled                                        | Dropping the editability check fails both unit cases.                     | —             |
| FR7      | unit "adds no content" case                                                                                                                                                                                                        | shown bar                                                  | Content added to the value fails.                                         | —             |
| AR1      | unit control case; browser axe pass on the bar                                                                                                                                                                                     | shown bar                                                  | An unnamed control fails.                                                 | —             |
| AR2      | audit spec touch case: a tap 7 px outside Bold's box presses it                                                                                                                                                                    | 390 px touch screen                                        | A target cut to the control's box fails.                                  | —             |

## Decision log

None.

## Open questions

- **OQ1 — Does the bar's surface take a public theme target?**
  (`human-api`) No current record enrolls a Rich Text plugin surface in the
  public theming surface.

## Content boundary

This file does not duplicate consumer usage or examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
