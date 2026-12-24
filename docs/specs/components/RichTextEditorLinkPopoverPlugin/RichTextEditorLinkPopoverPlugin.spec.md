---
schema_version: 3
template_version: 7
kind: component
id: component:RichTextEditorLinkPopoverPlugin
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang]
review_triggers: [behavior, layout, accessibility]
verified_by:
  [
    packages/richtext/src/RichTextEditorLinkPopoverPlugin.test.tsx,
    packages/richtext/src/publicSurface.test.ts,
    packages/richtext/src/__tests__/RichTextEditorLinkPopoverPlugin.a11y.chromium.spec.ts,
  ]
modules: []
families: [family:overlay-dismissal]
design_specs: []
architecture: [architecture:react-component-runtime]
contributing: []
system_specs: [spec:AST-106, spec:AST-106/DEC-4, spec:AST-061/DEC-8]
---

# RichTextEditorLinkPopoverPlugin component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public contract         | `RichTextEditorLinkPopoverPlugin` and `RichTextEditorLinkPopoverPluginProps` from `@astryxdesign/richtext`, with one prop, `hasNewTabLinks`, plus base props and a `ref` on the popover surface, used through `plugins`. |
| Behavior                | The caret in a link opens a popover under its line: the address, Open in new tab, Edit, Remove. Cmd/Ctrl-click opens a link in a new tab; hover does nothing.                                                            |
| End-user impact         | People see, open, change, or remove the link they are in without leaving the text.                                                                                                                                       |
| Builder impact          | Opt-in: passing the plugin turns it on; without it, an editor's links behave as with no plugin.                                                                                                                          |
| Compatibility/readiness | Additive; no prop of `RichTextEditor`, `RichTextView` or `RichTextEditorToolbar` changes.                                                                                                                                |
| Review checks           | Reject a popover without the plugin, a popover opened by hover, a popover inside the editable text, scroll-path layout reads, or a second copy of the link form.                                                         |
| Governing rules         | `spec:AST-106` FR1, FR6, FR7, FR8, FR10 and DEC-4 (the Link popover row); `family:overlay-dismissal` FR1; `architecture:react-component-runtime` INV1, INV18.                                                            |

This table is a review projection; the body below is authoritative.

## Intent

RichTextEditorLinkPopoverPlugin is `spec:AST-106`'s Link popover: a person
opens, edits or removes the link at the caret where it sits. A product turns
it on by passing the plugin to `plugins`.

Consumer syntax and examples belong in `RichTextEditor.doc.mjs`.

## Compatibility and migration

- Released default preserved: `yes` — the plugin is opt-in.
- Compatibility class: additive export.
- Controlled/uncontrolled behavior: not applicable.
- Migration decision: none.

## Ownership boundary

**Owns**

- When the popover shows and closes, what it shows, its placement, and
  Cmd/Ctrl-click on a link while the plugin is on.

**Does not own / non-goals**

- The link form and the link rules: `linkForm.tsx` and `linkEditing.ts`, shared
  with `component:RichTextEditorToolbar`'s link popover.
- Link URL sanitizing — owned by `sanitizeUrl` in `@astryxdesign/richtext`.
- A link shown as a card with a product's preview — `spec:AST-106`'s Link card
  row, a separate plugin.

## Public concepts

| Concept       | Closed values or states  | Meaning                                                                                  | Availability by variant/orientation/state | Default | Owner                                       |
| ------------- | ------------------------ | ---------------------------------------------------------------------------------------- | ----------------------------------------- | ------- | ------------------------------------------- |
| Link popover  | hidden, details, editing | Whether the popover shows, and its address or its link form.                             | Editable editor with the plugin           | hidden  | `component:RichTextEditorLinkPopoverPlugin` |
| New-tab links | on, off                  | Whether a link the popover edits gets `target="_blank"` and `rel="noopener noreferrer"`. | Always                                    | on      | `component:RichTextEditorLinkPopoverPlugin` |

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Basis                                                            | Status           |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ---------------- |
| FR1 | With the caret in a link (a click on it, or arrowing into it) while focus is in the editor or the popover, the popover shows under the caret's line (under the link itself inside a table). A range selection, a pointer drag, or focus elsewhere shows none. Hovering a link does nothing.                                                                                                                                                                                                                                                                                                                                                                                                    | `spec:AST-106/DEC-4`                                             | Current behavior |
| FR2 | The popover shows the address without its web scheme, which opens the link in a new tab when it is safe to open, then Open in new tab (only for an address safe to open), Edit and Remove.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Current behavior                                                 | Current behavior |
| FR3 | Edit, or Cmd/Ctrl+K with the caret in a link, shows the same link form as the toolbar's link popover. Apply sets the address as one undo step with the new-tab attributes `hasNewTabLinks` names; an empty address removes the link and keeps its words; a refused address shows the field's error and keeps focus there. A link deleted while its form is open closes the form.                                                                                                                                                                                                                                                                                                               | Current behavior                                                 | Current behavior |
| FR4 | Cmd-click (Ctrl-click off Apple platforms) on a link in an editable editor opens it in a new tab; a plain click places the caret.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `spec:AST-106/DEC-4`                                             | Current behavior |
| FR5 | Escape closes the popover through the shared layer dismissal stack and keeps it away until the caret is in another link.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `family:overlay-dismissal` FR1                                   | Current behavior |
| FR6 | The popover renders into the positioned element around the editable text, beside it and never inside it, so it never reflows the document. It is an anchored layer on a one-pixel anchor at the caret's line inside that positioned element, and CSS anchor positioning keeps it there (`architecture:layer-runtime` INV21). For a link inside a scroll region within the editable text, such as a wide table's, the popover anchors to the link's own element instead, so it follows that region's scrolling, hides while the link is out of the region's view, and shows again when the link returns. The plugin moves only the anchor, after an editor update or a resize, never on scroll. | `spec:AST-106` FR6; `architecture:react-component-runtime` INV18 | Current behavior |
| FR7 | A read-only or disabled editor shows no popover and follows no Cmd/Ctrl-click.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Current behavior                                                 | Current behavior |
| FR8 | The plugin takes `BaseProps` and a `ref`; they reach the popover surface, and the plugin's role and accessible name are not overwritten (`architecture:public-component-api` INV5, INV6).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `architecture:public-component-api` INV5, INV6                   | Current behavior |

## Accessibility contract

- **AR1 — A named group of named controls.** The popover is a group named
  "Link"; every control in it is named and has a tooltip. With the caret in a
  link, Alt+F10 (Option+F10 on a Mac) moves focus to its first control, and
  Escape returns focus to the text with the caret kept, as the selection format
  bar does. Tab in the text keeps its editor meaning.

## Design relationships

The popover uses the popover surface tokens (background, container radius,
medium shadow) and the toolbar link form's controls; it adds no design
decision of its own.

## Internal modules

| Module                         | What it holds                                                                                | Why existing code is not enough                                                                                                       |
| ------------------------------ | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `linkForm.tsx`                 | `LinkForm`, the URL form, and Remove's glyph (shared with `ToolbarLinkPopover.tsx`)          | The form was private to `RichTextEditorToolbar.tsx`, so the plugin could not call it; one form keeps adding and editing a link alike. |
| `linkEditing.ts`               | The link rules both callers share (`toLinkHref`), and setting or removing the link at a key  | The toolbar's apply logic was private to it; the plugin edits a link by key, which the toolbar's selection-based apply does not do.   |
| `editorReposition.ts`          | `registerEditorReposition`, the once-per-frame scheduler for chrome beside the editable text | Code block headers and task checkboxes each copied the same scheduler; one shared scheduler replaces the copies.                      |
| `internal/caretLineMarker.tsx` | The anchor FR6 names; owned by `spec:AST-106`                                                | The link popover and the selection format bar follow the same anchor, so one module places it for both.                               |
| `useEditorFocusAndDrag.ts`     | Whether focus is in the editor's frame and whether a pointer drags a selection in its text   | No existing hook gives a Lexical root's focus and drag state without keeping the root element in React state (INV1).                  |

## Family and system relationships

- `spec:AST-106` admits the Link popover as a plugin (FR10); this record owns
  its behavior.
- `component:RichTextEditorToolbar` owns the toolbar's link popover, which
  renders the same `LinkForm`.

## Verification map

| Contract | Verification                                                                                                                                                                    | Representative states                                                                                                                         | Mutation or failure expectation                                                                                                                            | Audit refs |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| FR1      | `RichTextEditorLinkPopoverPlugin.test.tsx` caret, arrowing-in, range, focus-leaving and hover cases                                                                             | caret in a link, range, blurred, hover                                                                                                        | A popover from hover, or none for the caret, fails.                                                                                                        | —          |
| FR2      | `RichTextEditorLinkPopoverPlugin.test.tsx` address, Open in new tab and relative-address cases                                                                                  | openable addresses, and a path and an in-page anchor, which do not open                                                                       | Opening a path or an in-page anchor fails.                                                                                                                 | —          |
| FR3      | `RichTextEditorLinkPopoverPlugin.test.tsx` Edit, empty, refused, `hasNewTabLinks`, Cmd/Ctrl+K and deleted-link cases                                                            | form open, refused, link deleted                                                                                                              | Two undo steps, a lost form focus, or a form left on a deleted link fails.                                                                                 | —          |
| FR4, FR7 | `RichTextEditorLinkPopoverPlugin.test.tsx` Cmd/Ctrl-click, plain click, read-only and disabled cases                                                                            | editable, read-only, disabled                                                                                                                 | A followed plain click, or a followed click in a read-only editor, fails.                                                                                  | —          |
| FR5      | `RichTextEditorLinkPopoverPlugin.test.tsx` Escape case                                                                                                                          | dismissed, caret in another link                                                                                                              | A popover back while the caret stays in the link fails.                                                                                                    | —          |
| FR6      | `RichTextEditorLinkPopoverPlugin.test.tsx` placement and wrapped-link anchor cases; `RichTextEditorLinkPopoverPlugin.a11y.chromium.spec.ts` at 1280 and 390 px; wide-table case | left-to-right, right-to-left, edges, the anchor at the caret's line of a wrapped link; a link in a wide table scrolled part-way and fully out | A popover inside the editable text or in its flow fails. A popover that stays on a link scrolled out of its table, or that a scroll listener moves, fails. | —          |
| FR8      | `RichTextEditorLinkPopoverPlugin.test.tsx` base-props case                                                                                                                      | ref, data attribute, aria-describedby, xstyle                                                                                                 | A ref, data attribute, `aria-describedby` or `xstyle` missing from the surface, or a lost role or name, fails.                                             | —          |
| AR1      | `RichTextEditorLinkPopoverPlugin.test.tsx` named-control, tooltip and Alt+F10 cases                                                                                             | details, form, Alt+F10 then Escape                                                                                                            | An unnamed control, or Escape that loses the caret, fails.                                                                                                 | —          |

## Decision log

None.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
