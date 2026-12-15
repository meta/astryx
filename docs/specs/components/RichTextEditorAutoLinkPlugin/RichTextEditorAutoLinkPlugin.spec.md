---
schema_version: 3
template_version: 7
kind: component
id: component:RichTextEditorAutoLinkPlugin
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang]
review_triggers: [public-api, behavior, accessibility]
verified_by:
  [
    packages/richtext/src/RichTextEditorAutoLinkPlugin.test.tsx,
    packages/richtext/src/__tests__/RichTextEditorAutoLinkPluginAudit.a11y.chromium.spec.ts,
  ]
modules: []
families: []
design_specs: []
architecture: []
contributing: []
system_specs: [spec:AST-062]
---

# RichTextEditorAutoLinkPlugin component contract

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/richtext/src/RichTextEditorAutoLinkPlugin.tsx",
    "packages/richtext/src/linkUtils.ts"
  ]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                   |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `RichTextEditorAutoLinkPlugin` (`RichTextEditorAutoLinkPluginProps`: `matchers`, `onChange`), `DEFAULT_LINK_MATCHERS`, and `NEW_TAB_LINK_ATTRIBUTES` from `@astryxdesign/richtext`. It renders no element. |
| Behavior                | In RichTextEditor's `plugins` slot, typed and pasted URLs and email addresses become auto links that open in a new tab, outside code blocks; `matchers` replaces the defaults.                             |
| End-user impact         | People who type or paste a web address or an email get a working link without opening the link form; code they type or paste stays code.                                                                   |
| Builder impact          | The caller renders it in the `plugins` slot, and spreads `DEFAULT_LINK_MATCHERS` into `matchers` to keep URL and email links beside its own.                                                               |
| Compatibility/readiness | Records shipped behavior; no API, default, or DOM change. Authority: `draft`. Evidence gaps are listed in the Verification map.                                                                            |
| Review checks           | Reject a default link without `target="_blank"` and `rel="noopener noreferrer"`, a link with an unsafe scheme from a default matcher, or a link made inside a code block.                                  |
| Governing rules         | `spec:AST-062` FR6; `component:RichTextEditor` FR3.                                                                                                                                                        |

This table is a review projection; the body below is authoritative.

## Intent

RichTextEditorAutoLinkPlugin turns typed and pasted URLs and email addresses
into links in RichTextEditor. It is a thin layer over Lexical's
`AutoLinkPlugin`, with Astryx's matchers and the code block exclusion.

Consumer syntax and examples belong in `RichTextEditorAutoLinkPlugin.doc.mjs`.

## Compatibility and migration

- Released default preserved: `yes`. The record describes current `main`.
- Compatibility class: records shipped behavior; no public prop, default,
  export, or DOM change.
- Controlled/uncontrolled behavior: not applicable.
- Migration decision: none.

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- Which text becomes an auto link, the link's URL and attributes, and the
  code block exclusion.
- The `onChange` report of created, updated and removed links.

**Does not own / non-goals**

- The link node and its rendering — owned by Lexical's `AutoLinkNode`, which
  `component:RichTextEditor` registers by default (FR3 there).
- Links added through the toolbar — owned by `component:RichTextEditorToolbar`.
- How an auto link exports to Markdown — owned by `spec:AST-062` FR6.

## Public concepts

| Concept  | Closed values or states                   | Meaning                                                               | Availability by variant/orientation/state | Default                 | Owner                                    | Stability | Invalid-value behavior |
| -------- | ----------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------- | ----------------------- | ---------------------------------------- | --------- | ---------------------- |
| Matchers | `DEFAULT_LINK_MATCHERS`, a caller's array | The patterns that make links; a caller's array replaces the defaults. | Inside RichTextEditor's composer          | `DEFAULT_LINK_MATCHERS` | `component:RichTextEditorAutoLinkPlugin` | stable    | —                      |

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                       | Basis                    |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| FR1 | By default, text that starts with `http://`, `https://` or `www.` becomes a link to the URL, sanitized so only `http`, `https`, `mailto` and `tel` are written and a `www.` host takes `https://`; an email address becomes a `mailto:` link. Each default link carries `target="_blank"` and `rel="noopener noreferrer"` (`NEW_TAB_LINK_ATTRIBUTES`). The link forms as text is typed or pasted, and an edit that breaks the match removes it. | Current source and tests |
| FR2 | Text inside a code block is never linked: typed, pasted, or imported with the document.                                                                                                                                                                                                                                                                                                                                                         | Current source and tests |
| FR3 | `matchers` replaces the default matchers; an array that spreads `DEFAULT_LINK_MATCHERS` keeps URL and email links beside its own. A link from a caller's matcher opens in the same tab unless the matcher returns its own attributes. The plugin writes a caller matcher's URL as the matcher returns it; `sanitizeUrl` applies to the default URL matcher only.                                                                                | Current source and tests |
| FR4 | `onChange(url, prevUrl)` runs when auto-linking creates, updates or removes a link, with the new URL, `null` on removal, and the previous URL.                                                                                                                                                                                                                                                                                                  | Current source and tests |
| FR5 | The plugin runs only inside RichTextEditor's Lexical composer, which it reaches through the `plugins` slot.                                                                                                                                                                                                                                                                                                                                     | Current source           |

## Accessibility contract

- **AR1 — An auto link is a link.** An auto link renders as a native link with
  its URL, in the editor's tab order and reading order like any link in the
  text.

## Design relationships

No visual representation is owned by this plugin. Links draw in the editor's
link style.

## Family and system relationships

- `component:RichTextEditor` registers `AutoLinkNode` and hosts the plugin in
  its `plugins` slot.
- `spec:AST-062` FR6 includes autolinks in the round-trip conformance corpus.

## Verification map

| Contract | Verification                                                                                                                                                                                   | Representative states                                                              | Mutation or failure expectation                                              | Audit section |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------- |
| FR1      | `RichTextEditorAutoLinkPlugin.test.tsx` www-scheme and new-tab cases; `RichTextEditor.test.tsx` default-matcher and typed-URL cases; `RichTextEditorAutoLinkPluginAudit.a11y.chromium.spec.ts` | URL, scheme-less `www.` host, email, an edit that breaks it                        | A link without the new-tab attributes, or with an unsafe scheme, fails.      | —             |
| FR2      | `RichTextEditorAutoLinkPlugin.test.tsx` code block cases                                                                                                                                       | imported fence, rich paste into a code block, typed in a code block, ordinary text | A link inside a code block, or none in ordinary text, fails.                 | —             |
| FR3      | `RichTextEditorAutoLinkPlugin.test.tsx` matchers cases                                                                                                                                         | a replacing array, a spreading array                                               | Defaults kept under a replacing array, or lost under a spreading one, fails. | —             |
| FR4      | `RichTextEditorAutoLinkPlugin.test.tsx` onChange case                                                                                                                                          | created, removed                                                                   | A missing report, or a wrong previous URL, fails.                            | —             |
| AR1      | `RichTextEditorAutoLinkPluginAudit.a11y.chromium.spec.ts`                                                                                                                                      | light and dark, both directions, narrow viewport, Tab                              | —                                                                            | —             |
| FR5      | Evidence gap: no test covers the plugin outside a composer                                                                                                                                     | —                                                                                  | —                                                                            | —             |

## Decision log

None.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
