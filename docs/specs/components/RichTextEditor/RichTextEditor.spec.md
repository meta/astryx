---
schema_version: 3
template_version: 7
kind: component
id: component:RichTextEditor
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    packages/richtext/src/RichTextEditor.test.tsx,
    packages/richtext/src/RichTextEditor.focusTiming.test.tsx,
    packages/richtext/src/RichTextEditor.portalHost.test.tsx,
    packages/richtext/src/__tests__/Playground.a11y.chromium.spec.ts,
    packages/richtext/src/__tests__/RichTextDisabledLinks.a11y.chromium.spec.ts,
  ]
modules: []
families: []
design_specs: []
architecture: []
contributing: []
system_specs:
  [spec:AST-061, spec:AST-062, spec:AST-064, spec:AST-085, spec:AST-106]
---

# RichTextEditor component contract

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/richtext/src/RichTextEditor.tsx",
    "packages/richtext/src/internal/ListItemShortcutsPlugin.tsx",
    "packages/richtext/src/internal/CodeTabPlugin.tsx",
    "packages/richtext/src/internal/CodeBackspacePlugin.tsx",
    "packages/richtext/src/internal/CodePastePlugin.tsx",
    "packages/richtext/src/internal/TablePastePlugin.tsx",
    "packages/richtext/src/internal/SelectAllScopePlugin.tsx",
    "packages/richtext/src/internal/DisabledLinkGuardPlugin.tsx"
  ]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `RichTextEditor` (`RichTextEditorProps`, `RichTextEditorRef`, `RichTextEditorStatus`, `RichTextEditorStatusType`, `RichTextEditorSize`) from `@astryxdesign/richtext`, with `label`, `isLabelHidden`, `description`, `isOptional`, `isRequired`, `labelTooltip`, `defaultValue`, `onChange`, `placeholder`, `isReadOnly`, `isDisabled`, `status`, `statusVariant`, `size`, `width`, `minHeight`, `nodes`, `toolbar`, `plugins`, `hasMarkdownShortcuts`, `transformers`, `markdownExtensions`, `codeLanguages`, `hasAutoFocus`, `tabEscapeHint`, `maxLength`, `namespace`, `ref`, and base props; target `rich-text-editor`. |
| Behavior                | An uncontrolled Lexical editor inside Field: a labelled multi-line `textbox` that edits headings, quotes, lists, task lists, links, code blocks, tables and thematic breaks, takes Markdown shortcuts as it is typed, keeps Tab for indentation (over a block selection, at a block's start, or in a code block) with Escape then Tab to leave, and lets Tab leave at once from a selected node or table cells, and has distinct read-only and disabled states that follow prop changes. A named `plugins` entry replaces a built-in plugin by key (`spec:AST-061` DEC-8).                                                  |
| End-user impact         | People write formatted text with the keyboard alone, Markdown shortcuts included, and leave the editor by Escape then Tab; screen-reader users hear the field's label, description, state and the way out.                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Builder impact          | The caller persists `editorState.toJSON()` from `onChange`, seeds `defaultValue` once, and adds a toolbar, nodes and plugins through their slots.                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Compatibility/readiness | Records shipped behavior; no API, default, or DOM change. Authority: `draft`. FR10 gap: the counter counts code units and announces on every edit near the limit. Evidence gaps are listed in the Verification map.                                                                                                                                                                                                                                                                                                                                                                                                         |
| Review checks           | Reject an editor without a label-derived name, a read-only editor that leaves the tab order, a disabled editor announced read-only, a Tab that traps focus with no Escape path, a disabled editor whose links navigate, or Markdown export that rewrites unchanged blocks (`spec:AST-062`).                                                                                                                                                                                                                                                                                                                                 |
| Governing rules         | `spec:AST-061`; `spec:AST-062`; `spec:AST-064`; `spec:AST-085` FR1, FR2; `spec:AST-106`; WCAG 2.2 2.1.2.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

This table is a review projection; the body below is authoritative.

## Intent

RichTextEditor is the labelled rich-text field of `@astryxdesign/richtext`,
built on Lexical. It owns the field: its label, description, status, size,
counter, read-only and disabled states, keyboard model, and the editing
behavior it installs by default. Markdown import and export follow
`spec:AST-062`, Markdown plugin nodes follow `spec:AST-064`, parity with
`Markdown` and `RichTextView` follows `spec:AST-061`, and document affordances
follow `spec:AST-106`.

Consumer syntax and examples belong in `RichTextEditor.doc.mjs`.

## Compatibility and migration

- Released default preserved: `yes`. The record describes current `main`.
- Compatibility class: records shipped behavior; no public prop, default,
  export, or DOM change.
- Controlled/uncontrolled behavior: uncontrolled. `defaultValue` seeds the
  editor once on mount; `onChange` reports each content change.
- Migration decision: none.

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The field around the editor: label, description, status, size, width,
  minimum height, placeholder, counter, and the theme target.
- The editable surface's role, name, description, and state attributes.
- Read-only and disabled behavior, and their changes after mount.
- The keyboard model: Tab indentation, the Escape then Tab exit, and the
  scoped select-all.
- The default editing behavior it installs: lists, task lists, links, tables,
  code blocks, thematic breaks, Markdown shortcuts, and the paste rules for
  code blocks and tables.
- The imperative `RichTextEditorRef` handle.

**Does not own / non-goals**

- The formatting toolbar and its link popover — owned by
  `component:RichTextEditorToolbar` and `spec:AST-061`.
- Markdown import and export — owned by `spec:AST-062`.
- Markdown plugin nodes — owned by `spec:AST-064`.
- Reading parity with `Markdown` and `RichTextView` — owned by `spec:AST-061`.
- Document affordances — owned by `spec:AST-106`.
- Auto-linking — owned by `component:RichTextEditorAutoLinkPlugin`.

## Public concepts

| Concept        | Closed values or states             | Meaning                                                                                     | Availability by variant/orientation/state | Default                              | Owner                      | Stability | Invalid-value behavior                                        |
| -------------- | ----------------------------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------- | ------------------------------------ | -------------------------- | --------- | ------------------------------------------------------------- |
| Editable state | editable, read-only, disabled       | Whether the content can change, and how the field is reached and announced.                 | Every editor                              | editable                             | `component:RichTextEditor` | stable    | With both `isReadOnly` and `isDisabled`, disabled wins (FR4). |
| Status         | `warning`, `error`, `success`; none | A colored border and status icon, with an optional message placed by `statusVariant`.       | Every editor                              | none                                 | `component:RichTextEditor` | stable    | —                                                             |
| Status variant | `attached`, `detached`, `tooltip`   | Where the status message shows: below the editor, below with its own icon, or in a tooltip. | With `status`                             | `attached`                           | `component:RichTextEditor` | stable    | —                                                             |
| Size           | `sm`, `md`, `lg`                    | The editing surface's inner padding; only `lg` adds block padding.                          | Every editor                              | `md`, or the nearest size provider's | `component:RichTextEditor` | stable    | —                                                             |
| Tab escape     | armed, not armed                    | After Escape, the next Tab or Shift+Tab moves focus out of the editor instead of indenting. | Editable editor                           | not armed                            | `component:RichTextEditor` | stable    | —                                                             |

## Behavioral and layout contract

| ID   | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Basis                                               |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| FR1  | The editor renders inside Field with its label, description, optional or required marker, label tooltip, status, and `width`. The field container carries the `rich-text-editor` target with `data-size`, and `data-status` while a status is set, and shares TextArea's input visuals: resting border, hover ring, focus-within ring, disabled dimming, and status border colors. A `toolbar` renders edge to edge at the top of the field, before the padded editing surface, with a border between them.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Current source and tests                            |
| FR2  | `defaultValue` seeds the editor once on mount from serialized editor state; a later `defaultValue` changes nothing. `onChange` fires with the `EditorState` and the `LexicalEditor` on each content change, not on a selection change or a history merge.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Current source and tests                            |
| FR3  | The editor registers headings, quotes, lists, task lists, links, auto links, code blocks, tables and thematic breaks by default, and `nodes` adds more. It installs history (undo and redo), lists, task checkboxes (in an editable editor, toggling one, or Mod+Enter in the item, checks or unchecks it; in a read-only or disabled editor they are read-only; they take no tab stop of their own), links, tables (GFM, keeping merged cells by default (`spec:AST-062` FR3), with no cell colors; a wide table scrolls in its own wrapper; arrow keys move between cells), code block headers and syntax painting from `codeLanguages`, block direction from each block's text (`spec:AST-061` FR6), and the `markdownExtensions` nodes (`spec:AST-064`). `plugins` render inside the editor's composer; a named entry under `history`, `list`, `link` or `table` replaces that built-in plugin, and one that renders nothing turns it off (`spec:AST-061` DEC-8).                                                                                                                                                                                                                                                                                                                                                                                                | Current source and tests                            |
| FR4  | `isReadOnly` makes the content non-editable at full opacity, a tab stop, and announced read-only. `isDisabled` makes it non-editable, dimmed, a tab stop (`spec:AST-085` FR1), and announced disabled, and its links neither navigate nor take a tab stop. With both, disabled wins. Each prop takes effect when it changes after mount; with neither set, a plugin that turns editing off keeps Lexical's own read-only announcement.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Current source and tests                            |
| FR5  | Unless `hasMarkdownShortcuts` is `false` (deprecated by `spec:AST-061` DEC-8) or a named `plugins` entry under `markdownShortcuts` replaces them, typed Markdown markers become blocks and marks through `transformers`, which default to thematic breaks, GFM task items, `~~~` code fences, the standard Lexical transformers, hard line breaks, and GFM tables; a custom array replaces the default. Under the same condition, at the start of a list item, a marker that the editor's `transformers` make a block from re-marks the item: `- `, `1. ` or `[ ] ` switches its list between bullets, numbers and tasks, and `# ` or `> ` takes a top-level item out of its list as a heading or a quote, the rest of the list continuing after it. Each change is one undo step back to the marker as typed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Current source and tests                            |
| FR6  | Outside a code block, with a text selection, Tab and Shift+Tab indent and outdent only when the selection reaches into another block or starts at a block's start; otherwise either key inserts a tab character, replacing a selection inside one block. With a selected node, such as a horizontal rule, or a selection of table cells, Tab and Shift+Tab move focus out of the editor without Escape. With the selection inside one code block, Tab indents the lines it touches by the block's own indent: a tab when any line starts with one; otherwise the fewest leading spaces of an indented line, kept between 2 and 8; otherwise 2 spaces. A selection from a code block into the next block leaves the code unchanged. Shift+Tab removes from each line a leading tab, or up to that indent in spaces (2 in a tab-indented block). Both keep the selection on the same characters, one undo step per press. After Escape, the next Tab or Shift+Tab moves focus out of the editor instead; any other key except a lone Shift, Control, Alt or Meta, or leaving the editor, ends that. A read-only editor lets Tab leave without Escape. A named `plugins` entry under `tabIndentation` replaces the indentation outside a code block (`spec:AST-061` DEC-8); code-block indentation and the Escape exit stay. | WCAG 2.2 2.1.2; current source and tests            |
| FR7  | Backspace at the very start of a code block turns it into a paragraph holding its lines, without its trailing empty lines, with the caret at its start; it never merges the code into the block above. Pasting rich content into a code block inserts the clipboard's plain text, or one line per pasted block when it carries none. FR7 gap: a paste that carries only plain text, at the end of a code block, ends the block at its first pair of blank lines and puts the rest in paragraphs below it. Dropping rich content into a code block inserts one line per dropped block or table cell, not the plain text. A paste or a drop never brings headings, lists, tables or formatting into a code block.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Current source and tests                            |
| FR8  | Pasting a table with the caret in a table cell, outside a code block, fills cells from that cell, adding rows and columns as the paste needs; pasting it over selected cells fills them, clipped to the selection. Each filled cell takes the pasted content; a cell the paste does not fill, including one under a pasted cell that spans it, keeps its text. A table pasted with other content goes into the cell as text, one paragraph per row with a tab between its cells. With the caret in a code block inside a cell, a pasted table goes into the code as plain text (FR7).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Current source and tests                            |
| FR9  | While the editor is editable, Cmd+A, or Ctrl+A on other platforms, in a code block or a table cell selects the innermost code block or cell it does not yet cover, one scope per press from the innermost out (a code block in a cell: the code, then the cell), then the whole document; anywhere else it selects the whole document at once. A read-only or disabled editor does not handle Cmd/Ctrl+A, so the browser's own select all applies; in a read-only editor it selects the whole page.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Current source and tests                            |
| FR10 | With `maxLength`, a counter showing the plain-text length and the limit renders below the editor, describes the editable surface, and takes error styling over the limit; the limit is not enforced. From 80% of the limit a polite live region reads the characters remaining, or over the limit. FR10 gap: the count is the text's UTF-16 length, so an emoji or a combined character counts more than once, and the live region updates on every edit in that range, unlike `component:TextArea` FR5, which counts user-perceived characters.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Current source and tests                            |
| FR11 | `placeholder` shows in the editor's body type and inset while it is empty, as `aria-placeholder` and as part of the surface's description. `minHeight` (default `4.5rem`) sets the editing surface's minimum height, and the content grows past it. On a coarse pointer in iOS WebKit, the body text is at least `1rem`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Current source and tests                            |
| FR12 | The `ref` handle exposes `focus()`, `clear()` (one empty paragraph, firing `onChange`), `getEditorState()`, `getMarkdown()` through the editor's `transformers` (`spec:AST-062`), `getHTML()`, and `getEditor()`, after mount. `focus()` and `clear()` do nothing while the editor is read-only or disabled. `hasAutoFocus` focuses the editor on mount. A link whose destination Markdown refuses (`javascript:`, `vbscript:`, `data:`) becomes text, with no link, whether it arrives through Markdown import, `defaultValue`, a paste, or the typed link shortcut. A link the editor state holds keeps its destination as authored in `getMarkdown()` and the editor state, including a scheme that Lexical's link sanitizer rejects (`spec:AST-062` FR1, DEC-1); the editor draws each link's `href`, and `getHTML()` writes it, through that sanitizer, which turns a rejected destination into `about:blank`, so a click never opens the rejected destination.                                                                                                                                                                                                                                                                                                                                                      | Current source and tests; `spec:AST-062` FR1, DEC-1 |

### Representative states

- Empty with a placeholder; seeded from `defaultValue`.
- Editable, read-only, disabled, and both flags set; each changed after mount.
- Each status type in each `statusVariant`; with a `toolbar`; with `maxLength`
  under, near and over the limit.
- In a list, a code block, and a table cell, for Tab, Escape then Tab, Cmd/Ctrl+A,
  Backspace, and paste.

### Transformation and precedence order

- **ORD1 — Disabled over read-only.** `isDisabled` wins over `isReadOnly` for
  editing, tab order, announcement, and the ref handle (FR4, FR12).
- **ORD2 — Escape before Tab.** An armed escape takes the next Tab before code
  block and list indentation do (FR6).

## Accessibility contract

- **AR1 — Name and description.** The editable surface is `role="textbox"`
  with `aria-multiline="true"`, named by the Field label through
  `aria-labelledby`, or by `aria-label` from `label` when `isLabelHidden`. It
  is described by the description, the status message (outside `tooltip`),
  the status tooltip, the placeholder, the counter, and the visually hidden Tab
  escape hint (`tabEscapeHint`, translated by default; `""` omits it), each
  only while it applies. It carries `aria-required` when required and not
  optional, and `aria-invalid` for an error status.
- **AR2 — State.** A read-only editor carries `aria-readonly="true"` and a tab
  stop; a disabled editor carries `aria-disabled="true"`, a tab stop and no
  `aria-readonly` (FR4).
- **AR3 — No keyboard trap.** Escape, then Tab or Shift+Tab, leaves an editable
  editor (FR6; WCAG 2.2 2.1.2).

## Design relationships

No component-local design decision is recorded. The field shares TextArea's
input visuals (FR1), and reading parity follows `spec:AST-061`.

## Family and system relationships

- `family:input-fields` records RichTextEditor as outside the family until a
  family adoption is recorded.
- `spec:AST-061`, `spec:AST-062`, `spec:AST-064`, and `spec:AST-106` own the
  shared document rules this editor follows; this record links them instead of
  restating them.
- `component:RichTextEditorToolbar` renders in the `toolbar` slot, and
  `component:RichTextEditorAutoLinkPlugin` in the `plugins` slot.

## Verification map

| Contract | Verification                                                                                                                                                                                                                                                                                                                                                           | Representative states                                                        | Mutation or failure expectation                                                                              | Audit section |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------- |
| FR1      | `RichTextEditor.test.tsx` visual-props, TextArea-visuals, minHeight and flush-toolbar cases; `RichTextEditor.focusTiming.test.tsx`. Evidence gap: no test asserts `width` or `labelTooltip`                                                                                                                                                                            | default, `lg` with status, with toolbar                                      | A missing target, `data-size` or `data-status`, or a toolbar inside the padded surface, fails.               | —             |
| FR2      | `RichTextEditor.test.tsx` defaultValue and onChange cases                                                                                                                                                                                                                                                                                                              | seeded, typed into                                                           | A missing seed or a missing change report fails.                                                             | —             |
| FR3      | `RichTextEditor.test.tsx` plugins case; `internal/*Plugin.test.tsx`; `Playground.a11y.chromium.spec.ts`; `TableCellSelection.a11y.chromium.spec.ts`; `BlockDirection.a11y.chromium.spec.ts`                                                                                                                                                                            | every block type, a wide table, a right-to-left page                         | A default node or plugin missing, or a plugin outside the composer, fails.                                   | —             |
| FR4, AR2 | `RichTextEditor.test.tsx` read-only, disabled, combined, editable-follows-props and disabled-link cases; `RichTextDisabledLinks.a11y.chromium.spec.ts`                                                                                                                                                                                                                 | each state, each changed after mount                                         | A read-only editor out of the tab order, a disabled editor announced read-only, or a navigating link, fails. | —             |
| FR5      | `RichTextEditor.test.tsx` transformer cases; `internal/ListItemShortcutsPlugin.test.tsx`; `Playground.a11y.chromium.spec.ts` shortcut case; `BlockDirection.a11y.chromium.spec.ts` undo cases                                                                                                                                                                          | default, empty and custom transformers; list item markers                    | A shortcut that does not fire, or a change that is not one undo step, fails.                                 | —             |
| FR6, AR3 | `RichTextEditor.test.tsx` Tab-escape and read-only traversal cases; `internal/CodeTabPlugin.test.tsx`. Evidence gap: no test covers a mid-line Tab or Shift+Tab, or a selection inside one block, inserting a tab character; or Tab leaving from a selected node or table cells; or a lone Control, Alt or Meta keeping the escape armed                               | list item, code block, read-only, Shift+Tab                                  | Tab trapped after Escape, an escape a lone Shift disarms, or a lost code selection, fails.                   | —             |
| FR7      | `internal/CodeBackspacePlugin.test.tsx`, including its empty-last-line case; `internal/CodePastePlugin.test.tsx`. Evidence gap: no test covers a drop, or a paste that carries only plain text                                                                                                                                                                         | code start, rich paste, plain paste, rich drop                               | Code merged into the block above, or rich content inside a code block, fails.                                | —             |
| FR8      | `internal/TablePastePlugin.test.tsx`                                                                                                                                                                                                                                                                                                                                   | caret in a cell, selected cells, a larger table, a table among other content | A paste that drops cell text or does not grow the table fails.                                               | —             |
| FR9      | `internal/SelectAllScopePlugin.test.tsx`, whose editable cases press Ctrl+A. Evidence gap: its read-only case dispatches the select-all command instead of pressing the keys, and no test covers a code block inside a table cell                                                                                                                                      | code block, table cell, paragraph; a code block inside a table cell          | A first press that selects the whole document inside a code block or cell fails.                             | —             |
| FR10     | `RichTextEditor.test.tsx` counter cases. Evidence gap: no test covers the remaining-characters live-region text, the over-limit styling, a multi-code-unit character, or a zero limit                                                                                                                                                                                  | under, at, and over the limit                                                | A counter not describing the surface fails.                                                                  | —             |
| FR11     | `RichTextEditor.test.tsx` placeholder and minHeight cases. Evidence gap: no test covers the placeholder in the surface's description                                                                                                                                                                                                                                   | empty, filled                                                                | A minimum height on the field box fails.                                                                     | —             |
| FR12     | `RichTextEditor.test.tsx` ref cases and ref-across-toggles case. `markdownRefusedLinks.test.tsx`, `loadedRefusedLinks.test.tsx`, `pastedRefusedLinks.test.tsx` and `markdownLinkShortcut.test.tsx` for refused destinations. Evidence gap: no test asserts `hasAutoFocus`, or that a kept destination a sanitizer rejects stays as authored and draws as `about:blank` | editable, read-only, disabled, toggled                                       | A handle that mutates a read-only or disabled editor fails.                                                  | —             |
| AR1      | `RichTextEditor.test.tsx` label, hidden label, required, invalid, status-variant, Tab-hint and translation cases. Evidence gap: no test fails on a missing description or status-message reference                                                                                                                                                                     | hidden label, each status variant, hint overridden or omitted                | A missing name or state attribute fails.                                                                     | —             |

## Decision log

None.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
