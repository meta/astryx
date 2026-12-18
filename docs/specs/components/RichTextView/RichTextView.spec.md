---
schema_version: 3
template_version: 7
kind: component
id: component:RichTextView
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, accessibility]
verified_by:
  [
    packages/richtext/src/RichTextView.ref.test.tsx,
    packages/richtext/src/internal/TableScrollRegionPlugin.test.tsx,
    packages/richtext/src/__tests__/RichTextView.a11y.chromium.spec.ts,
    packages/richtext/src/__tests__/RichTextViewAudit.a11y.chromium.spec.ts,
  ]
modules: []
families: []
design_specs: []
architecture: []
contributing: []
system_specs: [spec:AST-061, spec:AST-064, spec:AST-106]
---

# RichTextView component contract

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/richtext/src/RichTextView.tsx",
    "packages/richtext/src/internal/TableScrollRegionPlugin.tsx"
  ]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                           |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public contract         | `RichTextView` (`RichTextViewProps`) from `@astryxdesign/richtext`, with `value`, `nodes`, `markdownExtensions`, `codeLanguages`, `plugins`, `namespace`, `onParseError`, `errorFallback`, `ref`, and base props. No theme target of its own.                      |
| Behavior                | Renders serialized RichTextEditor state read-only as document content, with the editor's nodes, tables, code blocks, task lists and Markdown plugin nodes; follows `value` as it changes; renders `errorFallback` instead of throwing when `value` cannot be read. |
| End-user impact         | Readers see stored content drawn as it was edited; screen-reader users meet headings, lists and links in their own roles, not a form field; a wide table scrolls inside its own region, reachable by keyboard.                                                     |
| Builder impact          | The caller passes the stringified `editorState.toJSON()` as `value`, with the same `nodes` and `markdownExtensions` the content was written with.                                                                                                                  |
| Compatibility/readiness | Records shipped behavior; no API, default, or DOM change. Authority: `draft`. Evidence gaps are listed in the Verification map.                                                                                                                                    |
| Review checks           | Reject a view that exposes a `textbox` or other widget role, that throws on unreadable `value`, that reports one parse failure twice or during render, or that freezes at its first `value`.                                                                       |
| Governing rules         | `spec:AST-061` FR2, FR5, FR6, FR8, FR12; `spec:AST-064` FR8; `spec:AST-106` FR5.                                                                                                                                                                                   |

This table is a review projection; the body below is authoritative.

## Intent

RichTextView renders content written in RichTextEditor, read-only. It is
document content, not a field: it takes no label, and a labelled read-only
field is `RichTextEditor` with `isReadOnly`. Parity with `Markdown` and with
the editor follows `spec:AST-061`; Markdown plugin nodes render under
`spec:AST-064`; document affordances render under `spec:AST-106` FR5.

Consumer syntax and examples belong in `RichTextView.doc.mjs`.

## Compatibility and migration

- Released default preserved: `yes`. The record describes current `main`.
- Compatibility class: records shipped behavior; no public prop, default,
  export, or DOM change.
- Controlled/uncontrolled behavior: controlled by `value`.
- Migration decision: none.

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- Rendering serialized state read-only, and following `value`.
- What renders when `value` cannot be read, and the failure report.
- The view's document semantics, and the scroll region around a wide table.

**Does not own / non-goals**

- Typography, spacing, structure, direction and code block frame parity —
  owned by `spec:AST-061`.
- Markdown plugin node rendering — owned by `spec:AST-064`.
- Rendering Markdown source — owned by core `Markdown`.

## Public concepts

| Concept        | Closed values or states | Meaning                                                                            | Availability by variant/orientation/state | Default | Owner                    | Stability | Invalid-value behavior                                             |
| -------------- | ----------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------- | ------- | ------------------------ | --------- | ------------------------------------------------------------------ |
| Rendered value | content, fallback       | Whether the view shows `value`, or `errorFallback` because `value` cannot be read. | Every view                                | content | `component:RichTextView` | stable    | Unreadable `value` renders `errorFallback` and reports once (FR2). |

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Basis                                             |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| FR1 | The view renders `value`, the JSON string of serialized editor state, non-editable, with the editor's default nodes plus `nodes`, the same table configuration (a wide table scrolls inside its own wrapper), code block headers and syntax painting from `codeLanguages`, block direction from each block's text, task checkboxes that are read-only, the `markdownExtensions` nodes, and `plugins` inside its composer. When `value` changes after mount, the view renders the new value. | Current source and tests; `spec:AST-061` FR5, FR6 |
| FR2 | When `value` is not valid JSON, or names a node type the view does not register, the view renders `errorFallback` (default `null`) in its root instead of throwing, and calls `onParseError` once per distinct failure, after the render commits, also under StrictMode. A later readable `value` renders again.                                                                                                                                                                            | Current source and tests                          |
| FR3 | The root takes `ref` (`spec:AST-061` FR12), `xstyle`, `className`, `style` and the other base props, in both the content and the fallback state. It sets the body font, size, leading and text color (`spec:AST-061` FR2).                                                                                                                                                                                                                                                                  | Current source and tests                          |
| FR4 | A table wider than the view scrolls inside a `group` named by core `Table`'s translated label ("Table" in English), as core `Table`'s scroll region is; the group takes a tab stop only while the table overflows and follows a table whose content grows. The editor's table wrapper takes none.                                                                                                                                                                                           | Current source and tests                          |
| FR5 | The code block headers' controls follow the content in tab order.                                                                                                                                                                                                                                                                                                                                                                                                                           | Current source                                    |

### Representative states

- A document with every block type; a wide table; a fenced code block with a
  language; task items in left-to-right and right-to-left text and digits only.
- A changed `value`; malformed JSON; a value naming an unregistered node; a
  corrected value after a failure.

## Accessibility contract

- **AR1 — Document content, not a field.** The content element carries no
  `role="textbox"`, `aria-readonly` or `aria-autocomplete`, so headings, lists
  and links keep their own roles and the view needs no accessible name. A
  task checkbox is read-only and owned by its list item.

## Design relationships

No component-local design decision is recorded. Reading parity follows
`spec:AST-061`.

## Family and system relationships

- `component:RichTextEditor` writes the state this view reads; both register
  the same default nodes and take the same `nodes`, `markdownExtensions` and
  `codeLanguages`.
- `spec:AST-061`, `spec:AST-064` and `spec:AST-106` own the shared document
  rules.

## Verification map

| Contract | Verification                                                                                                                                                                       | Representative states                                   | Mutation or failure expectation                                                          | Audit section |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------- |
| FR1      | `RichTextEditor.test.tsx` RichTextView render, list marker, plugins, nodes and value-change cases; `RichTextView.a11y.chromium.spec.ts`; `RichTextViewAudit.a11y.chromium.spec.ts` | every block type, value change                          | A view frozen at its first `value`, or a block in other type than the editor's, fails.   | —             |
| FR2      | `RichTextEditor.test.tsx` RichTextView parse-error, StrictMode, distinct-failure, malformed-JSON, recovery and unregistered-node cases                                             | malformed, unregistered node first and later, recovered | A throw, a report during render, or a repeated report fails.                             | —             |
| FR3      | `RichTextView.ref.test.tsx`; `RichTextEditor.test.tsx` className and xstyle cases, on content and fallback                                                                         | content, fallback                                       | A ref or class missing from the root in either state fails.                              | —             |
| FR4      | `internal/TableScrollRegionPlugin.test.tsx`                                                                                                                                        | fitting table, overflowing table, growing table         | An unnamed region, a tab stop on a fitting table, or one on the editor's wrapper, fails. | —             |
| FR5      | Evidence gap: no test asserts the code block headers' tab order after the content                                                                                                  | —                                                       | —                                                                                        | —             |
| AR1      | `RichTextEditor.test.tsx` document-content case; `RichTextViewAudit.a11y.chromium.spec.ts`                                                                                         | content, keyboard, phone width                          | A widget role or widget ARIA on the content fails.                                       | —             |

## Decision log

None.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
