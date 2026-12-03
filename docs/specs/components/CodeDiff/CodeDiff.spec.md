---
schema_version: 3
template_version: 7
kind: component
id: component:CodeDiff
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang]
review_triggers:
  [public-api, behavior, layout, theming, accessibility, interaction, testing]
verified_by: [scripts/check-knowledge.mjs]
modules: []
families: []
design_specs: []
architecture:
  [
    architecture:public-component-api,
    architecture:component-theming-surface,
    architecture:component-test-sufficiency,
    architecture:theme-tokens,
    architecture:internationalization,
  ]
contributing: []
system_specs: [spec:AST-020, spec:AST-025, spec:AST-094]
---

# CodeDiff component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `CodeDiff`, `CodeDiffProps`, `createCodeDiffFile`, `CreateCodeDiffFileOptions`, and the model types `CodeDiffFile`, `CodeDiffFileStatus`, `CodeDiffHunk`, `CodeDiffLine`, `CodeDiffLineKind`, `CodeDiffLineRef`, and `CodeDiffSide`, and the value types `CodeDiffViewMode`, `CodeDiffChangeIndicator`, and `CodeDiffInlineHighlight`, from `@astryxdesign/core/CodeDiff` and `@astryxdesign/core` (FR17). Props: `file`, `viewMode`, `language`, `codeLanguages`, `hasLineNumbers`, `isWrapped`, `changeIndicator`, `inlineHighlight`, `hasChangeBackground`, `collapsible`, `endContent`, `renderLineAnnotation`, `onLineNumberClick`, `maxHeight`, `syntaxTheme`, a root `ref`, and BaseProps. |
| Behavior                | One read-only, syntax-highlighted file diff in unified or split view, with a file header, a non-colour change cue on every changed line, inline change marks, caller annotation rows, optional line-number buttons, and folds for changes too large to show line by line. Code tokens, row tints, gutters, hunk headers, and inline change marks paint only from CodeBlock's syntax-theme slots (FR4).                                                                                                                                                                                                                                                                                            |
| End-user impact         | Readers on a mouse, keyboard, or screen reader scan what changed, hear each change named, open and close a file, and reach every line-number button; changes stay visible under forced colours; a diff reads in the same syntax colours as the code blocks beside it in every shipped syntax theme. Touch readers get no enlarged hit area, and Gothic readers get low-contrast line counts (the gaps below).                                                                                                                                                                                                                                                                                     |
| Builder impact          | Build a `CodeDiffFile` (with `createCodeDiffFile` from two texts) and render one `CodeDiff` per file. A syntax theme that styles CodeBlock styles CodeDiff with no extra setup.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Compatibility/readiness | Additive Core component; Stable lifecycle. No other package exports it under any name (DEC-2). `spec:AST-094` FR42 gap, AR5 gap (Gothic line counts), and density gap (no `size`) below. OQ1 (a patch parser) is open.                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Review checks           | Reject a colour in the hunk area that comes from anywhere but a syntax-theme slot, a changed line whose change reads only through colour, a second disclosure vocabulary beside `collapsible`, a line-number button off its anchor side, a fold that hides an annotated line, a hunk area that follows the page direction, a new public or private `data-*` attribute, or a CodeDiff export from any package other than Core.                                                                                                                                                                                                                                                                     |
| Governing rules         | `component:CodeBlock` FR9, FR12, FR13, DEC-1 (tokenizer, languages, syntax-theme slots); `architecture:theme-tokens` (syntax slot defaults); `architecture:public-component-api` INV2, INV19, INV21, INV23, DEC-2; `architecture:component-theming-surface`; `spec:AST-020` FR1, FR2; `spec:AST-025`; `spec:AST-094` FR42; WCAG 2.2 SC 1.4.1, 1.4.3, 2.5.8, 4.1.2.                                                                                                                                                                                                                                                                                                                                |

This table is a review projection; the body below is authoritative.

## Intent

CodeDiff shows the change to one file for code review surfaces. It belongs to
Core's code components beside `Code` (inline code in prose) and `CodeBlock`
(a read-only snippet), and reads as one of them: it reuses CodeBlock's
tokenizer, language values, and syntax theme, so code reads the same in a
snippet, a diff, and the editor. CodeDiff owns the file header, the unified and
split layouts, change marking, inline change marks, folds, and the slots a
review page fills. Consumer usage lives in `CodeDiff.doc.mjs`.

## Compatibility and migration

- Released default preserved: not yet released
- Compatibility class: additive Core export
- Controlled/uncontrolled behavior: the file disclosure is uncontrolled by
  default and controlled through `collapsible={{isOpen, onOpenChange}}` (FR9)
- Migration decision: none; CodeDiff is a new component, and no package keeps
  an alias for an earlier diff component (DEC-2)

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The file header: path, status token, line counts, `endContent`, and the
  disclosure (FR1, FR9).
- The unified and split layouts, their scrolling, and their direction (FR2,
  FR7, FR8).
- Change marking, inline change marks, and folds (FR5, FR6, FR12).
- The annotation rows and line-number buttons it places for the caller (FR10,
  FR11).
- `createCodeDiffFile` and the `CodeDiff*` model types (FR15).
- The internal modules that serve them, all under `packages/core/src/CodeDiff/`
  and none exported: the inline-range computation (word and character runs),
  the line diff behind `createCodeDiffFile`, and the file-name language
  inference table (FR3, FR6, FR15).

**Does not own / non-goals**

- Tokenizing, the built-in languages, language values, and the syntax-theme
  slots and their defaults — owned by `component:CodeBlock` (FR9, FR12, FR13,
  DEC-1) and `architecture:theme-tokens`.
- Scroll measurement, scroll focus, and the scroll area's keyboard access —
  owned by `spec:AST-025`.
- The disclosure state machine — the shared `useCollapsible` state that
  `component:Collapsible` also uses.
- Parsing a patch into files — not owned; OQ1.
- Annotation content, header actions, and the action a line-number press
  starts — product callsite.
- Editing, staging, or merging changes, and windowing very large files —
  product callsite.

## Public concepts

| Concept          | Closed values or states                                                                    | Meaning                                                                                                                                        | Availability by variant/orientation/state                   | Default               | Owner                | Stability | Invalid-value behavior           |
| ---------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | --------------------- | -------------------- | --------- | -------------------------------- |
| File model       | `CodeDiffFile`: `oldPath`, `newPath`, `status`, `isBinary`, `hunks`                        | One file's change. A hunk (`CodeDiffHunk`) holds its `@@` header, its ranges, its lines, and an optional `isReplacedBlock`.                    | Every render.                                               | required              | product callsite     | Stable    | TypeScript rejects other shapes. |
| Line kind        | `CodeDiffLineKind`: `added`, `removed`, `context`                                          | What one line does. A `CodeDiffLine` holds its kind, its text without the diff glyph, and its old and new line numbers.                        | Every line.                                                 | from the model        | product callsite     | Stable    | TypeScript rejects other values. |
| File status      | `CodeDiffFileStatus`: `modified`, `added`, `deleted`, `renamed`                            | The kind of change the file model reports.                                                                                                     | Every file.                                                 | from the model        | product callsite     | Stable    | TypeScript rejects other values. |
| Side and anchor  | `CodeDiffSide`: `old`, `new`; `CodeDiffLineRef`: `side`, `lineNumber`, `line`, `hunkIndex` | The one stable anchor of a line, the same in unified and split view: an added line is `new`, a removed line is `old`, a context line is `new`. | Every line; passed to annotation and line-number callbacks. | derived               | `component:CodeDiff` | Stable    | —                                |
| View mode        | `CodeDiffViewMode`: `unified`, `split`                                                     | One column, or the old file beside the new file.                                                                                               | Every file with hunks.                                      | `unified`             | `component:CodeDiff` | Stable    | TypeScript rejects other values. |
| Change indicator | `CodeDiffChangeIndicator`: `classic`, `bars`, `none`                                       | How a changed line is marked beside its code.                                                                                                  | Every changed line.                                         | `classic`             | `component:CodeDiff` | Stable    | TypeScript rejects other values. |
| Inline highlight | `CodeDiffInlineHighlight`: `word`, `char`, `none`                                          | How finely the change inside a paired line is marked.                                                                                          | Paired removed and added lines outside replaced blocks.     | `word`                | `component:CodeDiff` | Stable    | TypeScript rejects other values. |
| Disclosure       | `true`, `false`, or `CollapsibleConfig` (`defaultIsOpen`, `isOpen`, `onOpenChange`)        | Whether the file header hides and shows the hunks, and who owns the open state.                                                                | A file with a path.                                         | `true`, starting open | `component:CodeDiff` | Stable    | TypeScript rejects other values. |

## Behavioral and layout contract

Draft requirements identify their basis so observed code is not mistaken for an
intentional decision. A `current` contract contains no unresolved rows.

| ID   | Candidate invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Basis                                                                                      | Draft review state |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------------ |
| FR1  | CodeDiff renders one `CodeDiffFile`. Its file header shows the path (`newPath`, else `oldPath`; a renamed file shows the translated `{oldPath} → {newPath}`), a `Token` for an added, deleted, or renamed file, and the added and removed line counts when any line was added or removed. `endContent` follows them when it is renderable. The header renders when the file has a path or `endContent` is renderable. The path reads left to right in every page direction.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | documented promise of the diff surface; current source and tests                           | verify             |
| FR2  | `viewMode="unified"` renders one table: each hunk's header row, then its lines, removed lines above the added lines that replace them. `viewMode="split"` renders two side-by-side panes, each a table in a group named for its side, and pairs each removed line with the added line that replaced it. The panes share one grid's row tracks, so a row is as tall as its taller side, and a hunk header takes the same width on both sides.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | documented promise; current source and tests                                               | verify             |
| FR3  | CodeDiff tokenizes code with CodeBlock's tokenizer and language values (`component:CodeBlock` FR12, FR13) and never with a tokenizer of its own. The language is `language` when set: a built-in identifier or a language value. Otherwise the file's name or extension infers it: a listed `codeLanguages` value first, where a later entry wins, then a built-in, else plain text. A language module that is not passed or listed is never inferred. Highlighting never changes the code text.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | `component:CodeBlock` FR12, FR13, DEC-4                                                    | verify             |
| FR4  | **Syntax-theme compatibility.** Every colour in the hunk area comes from CodeBlock's syntax-theme slots: code tokens from the token slots; the code surface from `--color-syntax-background`; added and removed rows from `--color-syntax-added` and `--color-syntax-removed`; their line numbers, glyphs, and bars from `--color-syntax-added-marker` and `--color-syntax-removed-marker`; hunk headers from `--color-syntax-diff-header` with `--color-syntax-punctuation` text; and inline change marks from the row slot of their line (DEC-7), laid a second time over the row tint so a mark reads stronger than its row with or without `hasChangeBackground`. A syntax theme that leaves a diff slot unset gets the slot's default (`architecture:theme-tokens`). `syntaxTheme` applies a per-instance syntax theme; without it the nearest `SyntaxTheme`, else the page theme's syntax colours, apply. A change of syntax theme repaints every row through CSS custom properties, with no re-tokenizing and no remount. So every shipped syntax theme — the Astryx default and every entry of `allSyntaxPresets` — styles a CodeDiff and a CodeBlock diff alike. | DEC-3; `component:CodeBlock` FR9, DEC-1                                                    | verify             |
| FR5  | Every added or removed line carries a visually hidden, translated "Added" or "Removed" label in every `changeIndicator` mode. `classic` shows a `+` or `-` glyph, `bars` shows a solid bar for an added line and a dashed bar for a removed line, and `none` shows neither. `hasChangeBackground` (default `true`) tints changed rows. Under forced colours each bar paints as a `CanvasText` border of its own width, and a change that only the tint marks shows the same bar.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | WCAG 2.2 SC 1.4.1; current source; Chromium forced-colours evidence                        | verify             |
| FR6  | `inlineHighlight="word"` (the default) or `"char"` marks what changed inside each removed line and the added line paired with it, paired run by run as split view pairs them. Changed words that only whitespace separates join into one mark. A pair that shares nothing but whitespace, a line inside an expanded replaced block, and `inlineHighlight="none"` get no inline mark. A mark keeps the syntax colours of the tokens under it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | documented promise; current source and tests                                               | verify             |
| FR7  | `hasLineNumbers` (default `true`) shows the old and new line-number gutters. Unwrapped, line numbers and change indicators stay pinned while the code scrolls sideways; in split view each pane scrolls sideways on its own at half the width, both panes take the widest line of either side, and they scroll sideways in lockstep. `isWrapped` wraps long lines at spaces first and inside a word only when the word cannot fit. While code overflows sideways, sideways overscroll is off. `maxHeight` caps the hunk area, which then scrolls.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | documented promise; current source and tests                                               | verify             |
| FR8  | The hunk area reads left to right in every page direction, as code does in CodeBlock (`component:CodeBlock` FR16). The file header and annotation content follow the page direction, and annotation rows scroll with the code.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `component:CodeBlock` FR16; current source                                                 | verify             |
| FR9  | When the file has a path, `collapsible` (default `true`) makes the file header a disclosure: a native button around the chevron and the path, with `aria-expanded` and `aria-controls` naming the hunk region. It takes the shared `CollapsibleConfig`: `true` starts open, `{defaultIsOpen: false}` starts collapsed, and `{isOpen, onOpenChange}` is controlled, where a press only calls `onOpenChange`. Uncontrolled, a press updates the open state and also calls `onOpenChange`. With `false`, or for a file without a path, there is no disclosure and the hunks always show; with `false` the path is plain text. Collapsed hunks are not rendered.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `architecture:public-component-api` INV19, INV21; WAI-ARIA APG disclosure pattern          | verify             |
| FR10 | CodeDiff calls `renderLineAnnotation` once for each line with its `CodeDiffLineRef`, and renders a full-width annotation row under the line only when the result is renderable. In split view the row sits under the line's own side.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | documented promise; current source and tests                                               | verify             |
| FR11 | With `onLineNumberClick`, only the number on each line's anchor side is a native button: the original number of a removed line, and the changed-file number of an added or context line. The button is named "Original line N" or "Changed line N" and calls `onLineNumberClick` with the line's `CodeDiffLineRef` and the event. Every button is its own Tab stop, with no arrow-key movement. Each button takes presses across at least 24 px of width, and its press area stays in its own row.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | WCAG 2.2 SC 2.5.8; current source; Chromium hit-test evidence                              | verify             |
| FR12 | A hunk marked `isReplacedBlock`, and a file with more than 2,000 changed lines outside replaced blocks, start folded behind a "Large change: N lines" row, where N counts removed plus added lines, with a Show full diff and Hide full diff button. Split view shows one control across both sides. A fold opens by itself when a line it hides has a renderable annotation. The reader's toggles start over for a new `file`. A file with 2,000 such lines shows no fold.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | documented promise; current source and tests                                               | verify             |
| FR13 | A binary file shows "Binary file not shown" in place of hunks, and a file with no hunks shows "No content changes". Every visible and assistive-technology string is a translated catalog key.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | current source; `architecture:internationalization`                                        | verify             |
| FR14 | `ref`, `xstyle`, `className`, `style`, and other DOM props reach the root element, and styling inputs compose.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `architecture:public-component-api` INV5, INV6, INV8                                       | verify             |
| FR15 | `createCodeDiffFile(options)` returns one `CodeDiffFile` built from two versions of a text. `CreateCodeDiffFileOptions` holds `oldValue` and `newValue` (required); `path` for both sides; `oldPath` and `newPath`, which win over `path`, where `oldPath: null` marks the file added and `newPath: null` marks it deleted, and two different paths mark it renamed; and `contextLines` (default 3, unchanged lines kept around each change; `NaN` takes the default, and changes closer than twice this share one hunk). A change too large to compare line by line within a bounded amount of work becomes one `isReplacedBlock` hunk that lists every old line as removed and every new line as added.                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | current source and tests                                                                   | verify             |
| FR16 | The root carries the `code-diff` theme target and reflects `viewMode`; the file header carries `code-diff-header`; the path carries `code-diff-path`. Rows, gutters, hunk headers, and inline marks have no CodeDiff target: a syntax theme styles them (FR4). CodeDiff writes no other `data-*` attribute, public or private: line kinds and panes are styled through StyleX conditions.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `architecture:component-theming-surface`; `architecture:public-component-api` DEC-2, INV23 | verify             |
| FR17 | `@astryxdesign/core/CodeDiff` is the component's package entry, and `@astryxdesign/core` re-exports the same names. Only Core exports CodeDiff, its props, `createCodeDiffFile`, or the `CodeDiff*` model and value types; no other package exports them or an alias for them.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | DEC-1, DEC-2                                                                               | verify             |

### Allowed variation

- **AV1 — Syntax paint.** A syntax theme may restyle tokens, row tints, markers,
  hunk headers, and inline marks through the slots FR4 names.
- **AV2 — Caller content.** `endContent` and annotation content vary; CodeDiff
  places them and never inspects them.

### Representative states

| State                        | Required invariant                                                                           | Allowed variation             |
| ---------------------------- | -------------------------------------------------------------------------------------------- | ----------------------------- |
| Unified, open                | Header, hunk headers, numbered lines, glyphs, and tints; disclosure `aria-expanded="true"`.  | Language, syntax theme.       |
| Split                        | Two named side tables with paired rows of equal height that scroll sideways together.        | Wrapped or unwrapped.         |
| Collapsed                    | Header only; `aria-expanded="false"`; no hunk rows rendered.                                 | Controlled or uncontrolled.   |
| Annotated, with line buttons | Annotation rows under their lines; anchor-side numbers are named buttons in the Tab order.   | Annotation content.           |
| Folded                       | "Large change" row with its button; an annotated line opens its fold.                        | Replaced block or large file. |
| Binary or no hunks           | The matching message in place of hunks.                                                      | —                             |
| Syntax theme switched        | Rows, markers, headers, and inline marks repaint from the new theme's slots with no remount. | Any shipped syntax theme.     |
| Right-to-left page           | Header and annotation content follow the page; the hunk area stays left to right.            | —                             |
| Forced colours               | Every changed line keeps a visible marker.                                                   | Glyphs or bars.               |

### Transformation and precedence order

- **ORD1 — Language.** `language`, then a listed `codeLanguages` value (a later
  entry wins), then a built-in inferred from the file name or extension, then
  plain text.
- **ORD2 — Syntax theme.** `syntaxTheme`, then the nearest `SyntaxTheme`, then
  the page theme's syntax colours; a slot the chosen theme leaves unset takes
  its default.
- **ORD3 — Open state.** A controlled `isOpen`, then the internal state seeded
  by `defaultIsOpen`, which defaults to open.
- **ORD4 — Fold.** A reader's toggle for the current file, then an annotated
  hidden line (open), then folded.

### Performance and resources

- **PR1 — No windowing.** Every row renders as plain DOM. A file with more than
  2,000 changed lines outside replaced blocks renders its folded lines only
  when the reader opens the fold (FR12).
- **PR2 — No resource of its own.** CodeDiff adds no document listener, timer,
  or observer beyond the scroll areas `spec:AST-025` measures and the shared
  highlight styles CodeBlock injects once.
- **PR3 — Tokenizer cost is shared.** CodeDiff adds no grammar to a bundle; a
  bundle that holds CodeBlock's tokenizer pays nothing more for code colour in
  CodeDiff, and a language module reaches the bundle only when the product
  imports it (`component:CodeBlock` PR4).

Current measurements belong in the audit record; this subsection owns only
durable constraints and their verification target.

## Accessibility contract

CodeDiff conforms to WCAG 2.2 A and AA and adopts the APG disclosure pattern
for its file header (`spec:AST-020` FR1, FR2).

- **AR1 — The diff is a named table.** Unified view is one table and each split
  side is a table in a group named "Original code" or "Changed code". Every
  column has a screen-reader header: "Original line number", "Changed line
  number", "Change", and "Code", "Original code", or "Changed code". The hunk
  area is a scroll area named by the path, else "Diff", that takes keyboard
  focus while it overflows and keeps native arrow and page scrolling
  (`spec:AST-025`).
- **AR2 — A change never reads through colour alone.** Every changed line
  carries a hidden "Added" or "Removed" label, and a visible marker stays under
  forced colours (FR5). The line counts are hidden from assistive technology,
  which hears one sentence such as "12 lines added, 3 lines removed".
- **AR3 — Keyboard.** Tab reaches, in reading order, the disclosure button, the
  caller's `endContent`, the hunk area while it overflows, each fold button,
  and each line-number button. Enter and Space press the disclosure, fold, and
  line-number buttons; no CodeDiff control uses arrow keys. Focus never moves
  when the disclosure opens or closes or a fold opens.
- **AR4 — Line-number buttons are named, reachable targets.** Each is a native
  button in the Tab order, named for its side and line, with a press width of
  at least 24 px (FR11).
- **AR5 — Contrast.** Every visible text run and change bar meets 4.5:1 (text)
  and 3:1 (bars) against its painted backdrop in the default theme and every
  shipped app theme, and in each shipped syntax theme for the colours FR4
  takes from it, except where `component:CodeBlock` FR9 records a preset's
  known diff-tint shortfall.
  AR5 gap: in the Gothic theme the header's line counts take Gothic's
  `--color-text-green` and `--color-text-red` on its header surface and
  measure 1.6:1 (`+N`) and 1.4:1 (`−N`).
- `spec:AST-094` FR42 gap: under a coarse pointer, the disclosure and
  line-number buttons keep their own box, with no hit area toward 44 px; the
  fold button is a Core Button and has Button's.

## Design relationships

| Anatomy or state  | Design requirement                                                             | Representation authority | Hierarchy role | Component contract |
| ----------------- | ------------------------------------------------------------------------------ | ------------------------ | -------------- | ------------------ |
| File header       | Path, status, and counts on one row above the hunks.                           | observed representation  | supporting     | FR1, FR9           |
| Hunk area         | Code rows coloured only by the syntax theme, in the same colours as CodeBlock. | `component:CodeBlock`    | prominent      | FR2–FR8            |
| Large-change fold | A labelled row with one button in place of folded lines.                       | observed representation  | supporting     | FR12               |

Density: CodeDiff has one density (DEC-6). Code text takes the theme's code
type scale (`--text-code-size`, `--text-code-leading`), as CodeBlock's default
`md` size does, and the header, gutters, hunk headers, and fold take the
supporting type scale, so a theme that changes those scales changes CodeDiff's
density with them.

Density gap: CodeBlock takes a `size` (`sm`, `md`) and CodeDiff takes none, so
beside a `size="sm"` CodeBlock, CodeDiff's code reads one type step larger.

## Family and system relationships

- `component:CodeBlock` owns the tokenizer, the languages and language values
  (FR12, FR13), and the syntax-theme slots and their meaning (FR9, DEC-1);
  CodeDiff reuses them and adds no syntax slot of its own.
- `component:Code` owns inline code in prose; CodeDiff and CodeBlock share no
  API with it beyond the code type scale.
- No family record groups the code components; CodeDiff joins `Code`,
  `CodeBlock`, and Lab's `CodeEditor` by name and by its reuse of CodeBlock's
  tokenizer and syntax theme.
- `architecture:theme-tokens` owns the default values of the syntax slots FR4
  reads.
- `spec:AST-025` owns scroll measurement, scroll focus, and the scroll area's
  name and keyboard access; CodeDiff owns its viewport and pane structure.
- `architecture:public-component-api` INV19 and INV21 own the named feature
  prop and its one shared config (FR9); INV23 and DEC-2 own the data-attribute
  rule FR16 follows.
- `architecture:internationalization` owns the catalog; every CodeDiff string
  is a translated key (FR13).
- `spec:AST-094` FR42 owns coarse-pointer touch targets.

## Verification map

| Contract      | Verification                                                                                                                                                                                                                                                                                                                                                                                                   | Representative states                                                                                                               | Mutation or failure expectation                                                                                                                                                                                                    | Audit section             |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| FR1, FR13     | CodeDiff focused tests: path, counts, status, rename, binary, no-change, and `endContent` cases                                                                                                                                                                                                                                                                                                                | Modified, added, deleted, renamed, binary, and empty files; a file with no path, with and without `endContent`                      | A missing or wrong path, status, count, or message, or a header that renders with nothing to show, fails.                                                                                                                          | `audit:CodeDiff/behavior` |
| FR2, FR7, FR8 | CodeDiff focused tests for unified, split, gutters, lockstep, pane width, and overscroll; real-Chrome evidence on a right-to-left page                                                                                                                                                                                                                                                                         | Unified and split; wrapped and unwrapped; with and without line numbers; LTR and RTL                                                | Rows that do not pair, panes that scroll or size apart, overscroll left on while code overflows, or a hunk area that follows the page direction fails.                                                                             | `audit:CodeDiff/behavior` |
| FR3, PR3      | CodeDiff language tests; a bundle check                                                                                                                                                                                                                                                                                                                                                                        | A built-in identifier; a language value; a listed and a custom language inferred from a path; an unlisted module's extension        | Changed code text, a listed value that loses to a built-in, an unlisted module inferred, or a grammar CodeDiff adds to a bundle fails.                                                                                             | `audit:CodeDiff/behavior` |
| FR4           | One syntax-theme test per shipped syntax theme (the Astryx default and each `allSyntaxPresets` entry): token, row, marker, header, and inline-mark colours each resolve to that theme's slot or its default; a theme-switch test; real-Chrome stills of the same file in the default theme light and dark, a dark preset on a light page, a light preset, and the Gothic and Y2K app themes, unified and split | Every shipped syntax theme; a theme with no diff slots; a per-instance `syntaxTheme`; a `SyntaxTheme` ancestor switched at run time | A hunk-area colour from a page-theme token or a literal, a slot that ignores its theme, a theme switch that leaves stale paint or remounts rows, or a CodeDiff row that differs from a CodeBlock diff row in the same theme fails. | `audit:CodeDiff/theming`  |
| FR5, AR2      | CodeDiff change-label, indicator, tint, and forced-colours bar tests; a Chromium forced-colours spec                                                                                                                                                                                                                                                                                                           | Classic, bars, and none; with and without the tint; forced colours on and off                                                       | A changed line without its hidden label, or without a visible marker under forced colours, fails.                                                                                                                                  | `audit:CodeDiff/a11y`     |
| FR6           | Inline-range tests; CodeDiff word, char, whitespace-join, unrelated-line, and off cases                                                                                                                                                                                                                                                                                                                        | Word, char, and none; unrelated lines; an expanded replaced block                                                                   | A mark on an unrelated pair, a split whitespace run, a mark inside a replaced block, or a mark that drops token colour fails.                                                                                                      | `audit:CodeDiff/behavior` |
| FR9, AR3      | CodeDiff disclosure, default-closed, controlled, and not-collapsible tests; a keyboard Tab-order test                                                                                                                                                                                                                                                                                                          | Uncontrolled open and closed, `defaultIsOpen: false`, controlled, `false`                                                           | A press that ignores controlled state, a missing `aria-expanded` or `aria-controls`, a disclosure with `false`, or focus that moves on toggle fails.                                                                               | `audit:CodeDiff/a11y`     |
| FR10          | CodeDiff annotation tests                                                                                                                                                                                                                                                                                                                                                                                      | Unified and split; a callback that returns a node, `null`, and `false`                                                              | An annotation row for a note that renders nothing, or a split row on the wrong side, fails.                                                                                                                                        | `audit:CodeDiff/behavior` |
| FR11, AR4     | CodeDiff line-number button tests; a Chromium hit-test spec                                                                                                                                                                                                                                                                                                                                                    | Unified and split, LTR and RTL                                                                                                      | A button off its anchor side, an unnamed button, arrow-key movement, or a press width under 24 px fails.                                                                                                                           | `audit:CodeDiff/a11y`     |
| FR12          | CodeDiff replaced-block and large-file tests                                                                                                                                                                                                                                                                                                                                                                   | A replaced block, a file over and at 2,000 changed lines, an annotated hidden line                                                  | A fold that hides an annotated line, one that survives a new file, or a fold at 2,000 lines fails.                                                                                                                                 | `audit:CodeDiff/behavior` |
| FR14          | CodeDiff root-prop test; the host data-attribute fixture                                                                                                                                                                                                                                                                                                                                                       | `ref`, `className`, and a DOM prop                                                                                                  | A ref or prop that misses the root fails.                                                                                                                                                                                          | `audit:CodeDiff/api`      |
| FR15          | `createCodeDiffFile` tests                                                                                                                                                                                                                                                                                                                                                                                     | Two texts; added, deleted, and renamed paths; `contextLines` 0, default, and `NaN`; a too-large change                              | A wrong status, wrong hunk grouping, or a too-large change that is not one replaced block fails.                                                                                                                                   | `audit:CodeDiff/behavior` |
| FR16          | `themingTargets.test.ts`; the probe theme; a test that CodeDiff renders no `data-*` attribute beyond its target reflection                                                                                                                                                                                                                                                                                     | The three targets; `viewMode` reflection                                                                                            | A target that leaves its part, an axis that stops reflecting, or a new data attribute fails.                                                                                                                                       | `audit:CodeDiff/theming`  |
| FR17          | package-export checks; CLI `component CodeDiff --json`                                                                                                                                                                                                                                                                                                                                                         | The `@astryxdesign/core/CodeDiff` entry and the root entry; every other package                                                     | A missing Core export, or a CodeDiff export or alias from another package, fails.                                                                                                                                                  | `audit:CodeDiff/api`      |
| AR5           | real-Chrome contrast measurement on composited colours over every story, in Neutral light and dark, Y2K, and Gothic                                                                                                                                                                                                                                                                                            | Header, hunk headers, gutters, tokens on tinted rows, bars                                                                          | A text pair under 4.5:1 or a bar under 3:1 outside the recorded gaps fails.                                                                                                                                                        | `audit:CodeDiff/a11y`     |

## Decision log

### DEC-1 — The name is CodeDiff

**Reference:** `component:CodeDiff/DEC-1`
**Decider:** agent, from the names `cixzhang` listed, `2026-12-03`

A builder looking for a diff finds it among the code components, and the name
says what it shows: Core names a component by the plain noun of what it
renders (`CodeBlock`, `Table`, `Calendar`), so the diff of code is `CodeDiff`.
Among the candidate names (`CodeDiff`, `CodeDiffViewer`, `CodeDelta`),
`CodeDiff` is the plain noun.

Rejected: `CodeDiffViewer` (Core names no component for the act of viewing).

### DEC-2 — CodeDiff is a new Core component with no alias

**Reference:** `component:CodeDiff/DEC-2`
**Decider:** `cixzhang`, `2026-12-03`

CodeDiff is a new component in Core, at the Stable lifecycle. No package
exports a deprecated alias or a re-export of it under another name, so a
builder meets one name and one import path.

### DEC-3 — Every shipped syntax theme styles CodeDiff

**Reference:** `component:CodeDiff/DEC-3`
**Decider:** `cixzhang`, `2026-12-03`

A product that picks a syntax theme for its code gets the same colours in its
diffs, so CodeDiff takes every hunk-area colour from CodeBlock's syntax-theme
slots and defines none of its own (FR4). A shipped syntax theme that does not
style CodeDiff is a defect in CodeDiff, not in the theme.

### DEC-4 — Touch targets and Gothic contrast are known gaps

**Reference:** `component:CodeDiff/DEC-4`
**Decider:** `cixzhang`, `2026-12-03`

CodeDiff is Stable with two recorded gaps: the coarse-pointer hit area
(`spec:AST-094` FR42 gap) and the Gothic line-count contrast (AR5 gap). Each
gap line is deleted when the system meets its requirement.

### DEC-5 — The value sets of `viewMode`, `changeIndicator`, and `inlineHighlight` are named types

**Reference:** `component:CodeDiff/DEC-5`
**Decider:** agent, `2026-12-03`

A builder who stores or passes one of these values types it with the name Core
uses for it, as `ButtonSize` and `ButtonVariant` name Button's, so the same
concept carries the same name everywhere it is typed
(`architecture:public-component-api` INV2): `CodeDiffViewMode`,
`CodeDiffChangeIndicator`, and `CodeDiffInlineHighlight`.

### DEC-6 — CodeDiff has one density, set by the theme

**Reference:** `component:CodeDiff/DEC-6`
**Decider:** agent, `2026-12-03`

CodeDiff takes no `size` prop. Its density follows the theme's code and
supporting type scales, the smallest surface that keeps a diff readable in
every theme; the density gap above records what a builder cannot match.

### DEC-7 — Inline change marks reuse the row colours

**Reference:** `component:CodeDiff/DEC-7`
**Decider:** agent, `2026-12-03`

An inline change mark takes its line's row slot, laid a second time over the
row tint, so it reads stronger than its row in every syntax theme without a new
slot. CodeDiff stays inside CodeBlock's slot set, and a syntax theme that
styles CodeBlock diff rows styles inline marks with no change.

## Open questions

- **OQ1 — Does Core export a patch parser that returns `CodeDiffFile[]`?**
  (`human-api`) Options: a `parseCodeDiff(patch)` export beside
  `createCodeDiffFile`, which reads git and `diff -u` patches; or no parser,
  so a product builds files from its own patch source or from two texts.

## Content boundary

This file does not duplicate consumer prop tables or examples, CodeBlock's
tokenizer and syntax-slot rules, the syntax slot defaults, or scroll-area
rules. It links to their owners.
