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
| Behavior                | An uncontrolled Lexical editor inside Field: a labelled multi-line `textbox` that edits headings, quotes, lists, task lists, links, code blocks, tables and thematic breaks, takes Markdown shortcuts as it is typed, uses Tab to indent list items and code with Escape then Tab to leave, and has distinct read-only and disabled states that follow prop changes.                                                                                                                                                                                                                                                        |
| End-user impact         | People write formatted text with the keyboard alone, Markdown shortcuts included, and leave the editor by Escape then Tab; screen-reader users hear the field's label, description, state and the way out.                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Builder impact          | The caller persists `editorState.toJSON()` from `onChange`, seeds `defaultValue` once, and adds a toolbar, nodes and plugins through their slots.                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Compatibility/readiness | Records shipped behavior; no API, default, or DOM change. Authority: `draft`. AR1 gap: a disabled editor leaves the tab order. The record states only behavior a test or a Chromium check confirms; evidence gaps are listed in the Verification map.                                                                                                                                                                                                                                                                                                                                                                       |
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

| ID   | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Basis                                                   |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------- |
| FR1  | The editor renders inside Field with its label, description, optional or required marker, status and the other Field props. The field container carries the `rich-text-editor` target and the visual props its theme reflects, and shares TextArea's input visuals. A `toolbar` renders flush at the top of the field, before the editing surface.                                                                                                                                                                                                                                                                       | Current source and tests                                |
| FR2  | `defaultValue` seeds the editor from serialized editor state. `onChange` fires with the `EditorState` and the `LexicalEditor` when the content changes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Current source and tests                                |
| FR3  | The editor registers headings, quotes, lists, task lists, links, auto links, code blocks, tables and thematic breaks by default, and `nodes` adds more. A task item draws a checkbox that takes no tab stop of its own. `plugins` render inside the editor's composer.                                                                                                                                                                                                                                                                                                                                                   | Current source and tests                                |
| FR4  | `isReadOnly` makes the content non-editable at full opacity, a tab stop, and announced read-only. `isDisabled` makes it non-editable, dimmed, out of the tab order, and announced disabled, and its links neither navigate nor take a tab stop. With both, disabled wins. Each prop takes effect when it changes after mount; with neither set, a plugin that turns editing off keeps Lexical's own read-only announcement.                                                                                                                                                                                              | Current source and tests                                |
| FR5  | With `hasMarkdownShortcuts` (on by default), typed Markdown markers become blocks and marks through `transformers`, which default to `DEFAULT_TRANSFORMERS`; an empty array leaves the markers as typed. A block marker typed at the start of a list item re-marks the item when the transformers make that block from it: a list marker switches the item's list, and a heading or quote marker takes a top-level item out of its list. Each re-mark is one undo step back to the marker as typed.                                                                                                                      | Current source and tests                                |
| FR6  | In a list item, Tab indents and keeps focus in the editor. In a code block, Tab indents and Shift+Tab outdents every line the selection touches, keeping the selection on the same characters, one undo step per press; a line the selection only reaches the start of is left alone. After Escape, the next Tab or Shift+Tab moves focus out of the editor instead of indenting; another key press ends that, and a lone Shift does not. A read-only editor lets Tab leave without Escape.                                                                                                                              | WCAG 2.2 2.1.2; current source and tests                |
| FR7  | Backspace at the very start of a code block turns it into a paragraph of its lines, without its empty last line, and never merges the code into the block above. Pasting rich content into a code block inserts the clipboard's plain text, or one line per pasted block when it carries none; dropping rich content into a code block inserts one line per dropped block or table cell.                                                                                                                                                                                                                                 | Current source and tests                                |
| FR8  | Pasting a table into a table fills the cells from the cell holding the caret, adding rows and columns as the paste needs, or fills the selected cells. A cell the paste does not fill keeps its text, and a table pasted with other content goes into the cell as text.                                                                                                                                                                                                                                                                                                                                                  | Current source and tests                                |
| FR9  | While the editor is editable, Cmd+A, or Ctrl+A on other platforms, in a code block or a table cell selects the code or the cell first, and the next press selects the whole document; elsewhere it selects the whole document at once. In a read-only editor the browser's own select all applies, which selects the page.                                                                                                                                                                                                                                                                                               | Current source and tests                                |
| FR10 | With `maxLength`, a counter showing the plain-text length and the limit renders below the editor, describes the editable surface, and takes error styling over the limit, where a polite live region reads how far over it is; the limit is not enforced.                                                                                                                                                                                                                                                                                                                                                                | Current source and tests; `component:TextArea` FR5, FR6 |
| FR11 | `placeholder` shows while the editor is empty, as the editable surface's `aria-placeholder`. `minHeight` (default `4.5rem`) sets the editing surface's minimum height, not the field box's.                                                                                                                                                                                                                                                                                                                                                                                                                              | Current source and tests                                |
| FR12 | The `ref` handle exposes `focus()`, `clear()` (one empty paragraph, firing `onChange`), `getEditorState()`, `getMarkdown()` through the editor's `transformers` (`spec:AST-062`), `getHTML()`, and `getEditor()`, after mount. `focus()` and `clear()` do nothing while the editor is read-only or disabled. A Markdown link whose destination the import refuses (`javascript:`, `vbscript:`, `data:`) imports as its literal source text, with no link. A stored link destination that Lexical's link sanitizer rejects is drawn, and written by `getHTML()`, as `href="about:blank"`, so a click on it opens nothing. | Current source and tests; `spec:AST-062`                |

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
  optional, and `aria-invalid` for an error status. AR1 gap: a disabled editor
  leaves the tab order, against `spec:AST-085` FR1, which keeps a disabled
  control's focus order.
- **AR2 — State.** A read-only editor carries `aria-readonly="true"` and a tab
  stop; a disabled editor carries `aria-disabled="true"` and no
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

| Contract | Verification                                                                                                                                                                                              | Representative states                                                                   | Mutation or failure expectation                                                                                      | Audit section |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------- |
| FR1      | `RichTextEditor.test.tsx` visual-props, TextArea-visuals, minHeight and flush-toolbar cases; `RichTextEditor.focusTiming.test.tsx`                                                                        | default, `lg` with status, with toolbar                                                 | A missing target or visual prop, or a toolbar inside the padded surface, fails.                                      | —             |
| FR2      | `RichTextEditor.test.tsx` defaultValue and onChange cases                                                                                                                                                 | seeded, typed into                                                                      | A missing seed or a missing change report fails.                                                                     | —             |
| FR3      | `RichTextEditor.test.tsx` plugins case; `markdownTaskList.test.tsx` checkbox case; `internal/*Plugin.test.tsx`; `Playground.a11y.chromium.spec.ts`                                                        | every block type, a task item, a custom plugin                                          | A default node or plugin missing, a checkbox tab stop, or a plugin outside the composer, fails.                      | —             |
| FR4, AR2 | `RichTextEditor.test.tsx` read-only, disabled, combined, editable-follows-props and disabled-link cases; `RichTextDisabledLinks.a11y.chromium.spec.ts`                                                    | each state, each changed after mount                                                    | A read-only editor out of the tab order, a disabled editor announced read-only, or a navigating link, fails.         | —             |
| FR5      | `RichTextEditor.test.tsx` transformer cases; `internal/ListItemShortcutsPlugin.test.tsx`                                                                                                                  | default and empty transformers; list item markers; transformers that make no such block | A shortcut that does not fire, a re-mark the transformers do not make, or a change that is not one undo step, fails. | —             |
| FR6, AR3 | `RichTextEditor.test.tsx` Tab-escape and read-only traversal cases; `internal/CodeTabPlugin.test.tsx`                                                                                                     | list item, code block, read-only, Shift+Tab                                             | Tab trapped after Escape, an escape a lone Shift disarms, or a lost code selection, fails.                           | —             |
| FR7      | `internal/CodeBackspacePlugin.test.tsx`, including its empty-last-line case; `internal/CodePastePlugin.test.tsx`. The rich drop is checked in Chromium; no automated test covers it                       | code start, rich paste, rich drop                                                       | Code merged into the block above, or rich content kept as rich inside a code block, fails.                           | —             |
| FR8      | `internal/TablePastePlugin.test.tsx`                                                                                                                                                                      | caret in a cell, selected cells, a larger table, a table among other content            | A paste that drops cell text or does not grow the table fails.                                                       | —             |
| FR9      | `internal/SelectAllScopePlugin.test.tsx`, whose editable cases press Ctrl+A. Evidence gap: its read-only case dispatches the select-all command, so the read-only key press is checked in Chromium only   | code block, table cell, paragraph, read-only                                            | A first press that selects the whole document inside a code block or cell fails.                                     | —             |
| FR10     | `RichTextEditor.test.tsx` counter cases                                                                                                                                                                   | none, under, and over the limit                                                         | A counter not describing the surface, no over-limit styling, or no over-limit announcement, fails.                   | —             |
| FR11     | `RichTextEditor.test.tsx` placeholder and minHeight cases                                                                                                                                                 | empty                                                                                   | A placeholder missing from `aria-placeholder`, or a minimum height on the field box, fails.                          | —             |
| FR12     | `RichTextEditor.test.tsx` ref cases and ref-across-toggles case; `markdownRefusedLinks.test.tsx`. The `about:blank` drawing and `getHTML()` output are checked in Chromium; no automated test covers them | editable, read-only, disabled, toggled, a refused destination                           | A handle that mutates a read-only or disabled editor, or a refused destination imported as a link, fails.            | —             |
| AR1      | `RichTextEditor.test.tsx` label, hidden label, required, invalid, status-variant, Tab-hint and translation cases                                                                                          | hidden label, each status variant, hint overridden or omitted                           | A missing name, description reference, or state attribute fails.                                                     | —             |

## Decision log

None.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
