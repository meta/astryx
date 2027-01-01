---
schema_version: 3
template_version: 8
kind: component
id: component:RichTextEditorTablePlugin
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang]
review_triggers: [public-api, behavior, interaction, accessibility]
verified_by:
  [
    packages/richtext/src/RichTextEditorTablePlugin.test.tsx,
    packages/richtext/src/RichTextEditor.namedPlugins.test.tsx,
    packages/richtext/src/markdownTable.test.tsx,
    packages/richtext/src/publicSurface.test.ts,
    packages/richtext/src/__tests__/RichTextEditorTablePluginAudit.a11y.chromium.spec.ts,
  ]
modules: []
families: []
design_specs: [design:bidirectionality]
architecture: []
contributing: []
system_specs: [spec:AST-061/DEC-8, spec:AST-062]
---

# RichTextEditorTablePlugin component contract

<!-- path-applicability:v1 -->

```json
{
  "paths": ["packages/richtext/src/RichTextEditorTablePlugin.tsx"]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public contract         | `RichTextEditorTablePlugin` and `RichTextEditorTablePluginProps` from `@astryxdesign/richtext`, with one prop, `hasCellMerge` (default `true`), and no base props or `ref`; used as the `table` entry. |
| Behavior                | The built-in table plugin of RichTextEditor and RichTextView. A table keeps its merged cells when a document opens and when a table is pasted; `hasCellMerge={false}` splits them into single cells.   |
| End-user impact         | People read and edit tables with merged cells as they were made, and move between cells with the arrow keys.                                                                                           |
| Builder impact          | None by default. A product that wants single cells passes `plugins={{table: <RichTextEditorTablePlugin hasCellMerge={false} />}}`.                                                                     |
| Compatibility/readiness | Released export. Draft observational record of shipped behavior. FR4 gap: an arrow key at a cell's edge follows reading order, so it can move to the cell on the opposite side.                        |
| Review checks           | Reject a plugin that renders an element, a table that splits merged cells by default, or `hasCellMerge={false}` that keeps them in RichTextView.                                                       |
| Governing rules         | `spec:AST-061/DEC-8`; `spec:AST-062` FR3; `design:bidirectionality` DR6, DR11.                                                                                                                         |

This table is a review projection; the body below is authoritative.

## Intent

RichTextEditorTablePlugin is the table plugin RichTextEditor and RichTextView
render by default (`spec:AST-061/DEC-8`). A product passes it as the `table`
entry of named `plugins` to change a table setting and keep RichText's table
behavior.

Consumer syntax and examples belong in `RichTextEditorTablePlugin.doc.mjs`.

## Compatibility and migration

- Released default preserved: `yes` — the editor and the view render it with
  its defaults.
- Compatibility class: released export; no change.
- Controlled/uncontrolled behavior: not applicable.
- Migration decision: none.

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- Whether a table keeps merged cells, and the table settings it gives Lexical's
  table plugin: cell colors, Tab handling, and the scroll wrapper.
- Arrow-key movement between cells.

**Does not own / non-goals**

- The named-plugin slot and which keys replace a built-in — owned by
  `spec:AST-061/DEC-8`.
- Pasting into table cells and minimum column widths — owned by
  `component:RichTextEditor`, whichever table plugin it renders.
- The table wrapper's group name and tab stop in RichTextView — owned by
  RichTextView, which has no component record.
- Table, cell and wrapper styles — owned by the editor theme.
- Tab indentation and the Escape then Tab exit — owned by
  `component:RichTextEditor`.
- Markdown export of merged cells — owned by `spec:AST-062` FR3.

## Public concepts

### Props

| Prop           | Type      | Default | The caller decides                                    | Needs | Basis                                                                           |
| -------------- | --------- | ------- | ----------------------------------------------------- | ----- | ------------------------------------------------------------------------------- |
| `hasCellMerge` | `boolean` | `true`  | Whether tables keep merged cells or split them (FR2). | none  | convention: `spec:AST-062` FR3 names the prop, its default and where it applies |

### Concepts

| Concept      | Closed values or states | Meaning                                                         | Availability by variant/orientation/state | Default | Owner                                 | Stability | Invalid-value behavior |
| ------------ | ----------------------- | --------------------------------------------------------------- | ----------------------------------------- | ------- | ------------------------------------- | --------- | ---------------------- |
| Merged cells | kept, split             | Whether a cell that spans rows or columns keeps its span (FR2). | Every table                               | kept    | `component:RichTextEditorTablePlugin` | stable    | Not applicable.        |

## Behavioral and layout contract

Draft requirements identify their basis so observed code is not mistaken for an
intentional decision. A `current` contract contains no unresolved rows.

| ID  | Candidate invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Basis                               | Draft review state |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | ------------------ |
| FR1 | RichTextEditor and RichTextView render this plugin as their built-in table plugin. A named `table` entry replaces it; an element that renders nothing turns tables off.                                                                                                                                                                                                                                                                                                                         | `spec:AST-061/DEC-8`                | settled            |
| FR2 | A table keeps its merged cells when a document opens and when a table is pasted. With `hasCellMerge={false}`, merged cells split into single cells at the same moments, in RichTextEditor and RichTextView alike.                                                                                                                                                                                                                                                                               | `spec:AST-062` FR3                  | settled            |
| FR3 | The plugin renders no element of its own, so it takes no base props and no `ref`.                                                                                                                                                                                                                                                                                                                                                                                                               | `spec:AST-061/DEC-8`                | settled            |
| FR4 | Where an arrow key moves the caret out of a cell into the next one, it moves to the cell on that key's side: ArrowLeft to the cell on the left, ArrowRight to the cell on the right, in both page directions. FR4 gap: at a cell's edge an arrow key moves to the next or previous cell in reading order, so where the visual side differs (a right-to-left word in any table, or a left-to-right word at the edge of a right-to-left table's cell), it moves to the cell on the opposite side. | `design:bidirectionality` DR6, DR11 | settled            |

### Structure

The plugin renders no part of its own. Lexical's table plugin wraps each table
in a scroll wrapper; the editor theme styles the table, its cells and the
wrapper.

### Web platform

| Props | Part they reach | Basis or exception                                                                    |
| ----- | --------------- | ------------------------------------------------------------------------------------- |
| none  | none            | `spec:AST-061/DEC-8`: a plugin that renders no element of its own takes no base props |

### Representative states

| State                                   | Required invariant                                              | Allowed variation |
| --------------------------------------- | --------------------------------------------------------------- | ----------------- |
| Opened document with merged cells       | Spans kept by default; split with `hasCellMerge={false}` (FR2). | none              |
| Pasted table with merged cells          | Spans kept by default; split with `hasCellMerge={false}` (FR2). | none              |
| Right-to-left page, right-to-left words | Each arrow key moves toward its own side (FR4).                 | none              |
| Right-to-left page, left-to-right words | Each arrow key moves toward its own side (FR4).                 | none              |

## Accessibility contract

- **AR1 — Keyboard reach.** Every cell of a table, including the columns of a
  wide table past the editor's edge, is reachable from the keyboard (WCAG 2.2
  2.1.1).
- **AR2 — No keyboard trap.** From a table cell, focus can leave the editor by
  keyboard (WCAG 2.2 2.1.2).

## Observed today, not decided

These describe shipped behavior that the receipts below verify. No record decides them;
they promise nothing and may change (`spec:AST-029` FR4).

| Observation                                                                                                                                                                                    | Receipt                                                                                 |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Tab in a cell keeps its editor meaning: it does not move to the next cell. A mid-line Tab inserts a tab character, and the caret stays in the cell.                                            | unit Tab case; audit spec cells-ltr case                                                |
| Cells take no background color: a pasted cell's background color is dropped, so cells keep the editor theme's paint.                                                                           | unit background case                                                                    |
| A wide table scrolls inside its own wrapper, not the page. The caret scrolls the wrapper to the cell it enters. The first column starts at the wrapper's inline start in both page directions. | audit spec wide-ltr and wide-rtl cases; `RichTextWideTable.interaction.browser.spec.ts` |
| ArrowDown at a cell's edge moves to the cell below.                                                                                                                                            | audit spec cells-ltr and cells-rtl cases                                                |
| At a cell's edge, an arrow key moves the caret into the neighbouring cell.                                                                                                                     | audit spec cells-ltr case                                                               |
| From a table cell, Escape then Tab moves focus out of the editor.                                                                                                                              | audit spec cells-ltr case                                                               |

## Design relationships

No component-local design decision.

## Family and system relationships

- `spec:AST-061/DEC-8` owns the named-plugin slot; this record states the
  built-in table plugin that fills the `table` key.
- `spec:AST-062` FR3 owns merged-cell export and the `hasCellMerge` default.
- `design:bidirectionality` owns horizontal keyboard direction.

## Verification map

| Contract | Verification                                                                                                                           | Representative states                                        | Mutation or failure expectation                                             | Audit section |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------- | ------------- |
| FR1      | `RichTextEditor.namedPlugins.test.tsx` named-entry and view cases                                                                      | built-in, replaced, turned off                               | A built-in that stays after a `table` entry fails.                          | —             |
| FR2      | `markdownTable.test.tsx` merged-cell cases (opened document, editor and view); `RichTextEditorTablePlugin.test.tsx` pasted-table cases | opened, pasted; default and `hasCellMerge={false}`           | Ignoring `hasCellMerge` fails the split cases.                              | —             |
| FR3      | `publicSurface.test.ts`                                                                                                                | exports                                                      | A changed export list fails.                                                | —             |
| FR4      | audit spec cells-ltr case; cells-rtl case records the gap for a left-to-right word                                                     | left to right; a left-to-right word in a right-to-left table | A left-to-right arrow that moves the wrong way fails cells-ltr.             | —             |
| AR1      | audit spec wide-ltr case                                                                                                               | 390 px touch screen                                          | A caret that cannot reach the last column, or an unscrolled wrapper, fails. | —             |
| AR2      | audit spec cells-ltr case                                                                                                              | caret in a cell                                              | Focus kept in the editor after Escape then Tab fails.                       | —             |

## Decision log

None.

## Open questions

None.

## Content boundary

This file does not duplicate consumer usage or examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
