---
schema_version: 3
template_version: 7
kind: component
id: component:SideNavSection
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-25
owners: [cixzhang]
review_triggers: [public-api, behavior, accessibility]
verified_by:
  [
    packages/core/src/SideNav/SideNav.test.tsx,
    apps/storybook/stories/SideNav.stories.tsx,
    apps/storybook/rtl-audit/targets.json,
    packages/core/src/SideNav/__tests__/SideNavSectionHiddenEndContent.a11y.chromium.spec.ts,
  ]
modules: []
families: []
design_specs: []
architecture:
  [architecture:public-component-api, architecture:component-theming-surface]
contributing: []
system_specs: []
---

# SideNavSection component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `SideNavSection` with `title`, `subtitle`, `endContent`, `isHeaderHidden`, and `children`; target `side-nav-section`.                                                   |
| Behavior                | A labeled group of SideNav items. When `isHeaderHidden` is set or the rail collapses, the header is visually hidden: its title is still read and its end content inert. |
| End-user impact         | Screen-reader users hear each group's title in every rail state; sighted users see section titles only in the expanded rail.                                            |
| Builder impact          | None.                                                                                                                                                                   |
| Compatibility/readiness | No public API change. A hidden header's end content is inert (FR3).                                                                                                     |
| Review checks           | Reject a section without `role="group"` named by its title, a hidden title removed from the tree, or reachable hidden end content.                                      |
| Governing rules         | `architecture:public-component-api` INV5–INV6; `architecture:component-theming-surface`.                                                                                |

This table is a review projection; the body below is authoritative.

## Intent

SideNavSection groups related SideNav items under a title. It owns the group's
semantics and its header's visibility. Consumer usage lives in
`SideNavSection.doc.mjs`.

## Compatibility and migration

- Released default preserved: `yes`
- Compatibility class: records shipped behavior; no public change
- Controlled/uncontrolled behavior: not applicable
- Migration decision: none

Consumer migration instructions belong in consumer docs and release notes.

## Current-state impact

None.

## Ownership boundary

**Owns**

- The group element, its name, header visibility, and root styling (FR1–FR4).

**Does not own / non-goals**

- Item rendering and nesting — owned by `component:SideNavItem` and
  `component:SideNav`.
- Interactive content placed in `endContent` — owned by that content.

## Public concepts

No component-local concept beyond the consumer props.

### Contract block

This record's contract, in the vocabulary of `architecture:component-contracts`. `pnpm check:contracts` validates it.

```astryx
component: SideNavSection
cites: [FR1, FR2, FR3, AR1, AV1, FR4]
outcome:
  role: group
  name: visible-label
  reachable: never
  sequential: read-then-actions
parts:
  root: {}
props:
  title: {type: string, required: true, doc: Section title.}
  subtitle: {type: string, doc: Section subtitle.}
  children: {type: content, doc: Section items.}
  endContent:
    type: content
    doc: 'Content at the inline end of the section header, after the title: on the right in a left-to-right layout, on the left in a right-to-left one.'
  isHeaderHidden: {type: boolean, default: false, doc: Visually hides the section header.}
availability:
  runtimes: [web, react-native/ios, react-native/android]
```

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                                                                                                                              | Basis                    |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| FR1 | The root is a `div` with `role="group"` and `aria-labelledby` pointing at the title. It carries `side-nav-section`, the forwarded `ref`, `data-testid`, and other DOM props; the role and label cannot be overridden by them.                                                          | Current source and tests |
| FR2 | The header shows the title, an optional subtitle, and `endContent` at the inline end, followed by the items.                                                                                                                                                                           | Current source and tests |
| FR3 | When `isHeaderHidden` is true or the rail is collapsed, the header is visually hidden but stays in the accessibility tree, so the group keeps its name. Its `endContent` still renders but is inert: Tab never reaches it and the accessibility tree does not contain it (WCAG 2.4.7). | Current source and tests |
| FR4 | `className`, `style`, and `xstyle` merge onto the root after component styles.                                                                                                                                                                                                         | Current source and tests |

### Allowed variation

- **AV1 — Header content.** Subtitle and end content may be absent.

### Representative states

| State          | Required invariant                   | Allowed variation |
| -------------- | ------------------------------------ | ----------------- |
| Expanded rail  | Visible header; named group.         | End content.      |
| Header hidden  | Hidden header still names the group. | —                 |
| Collapsed rail | Hidden header still names the group. | —                 |

### Transformation and precedence order

- No precedence rule.

### Performance and resources

- No resource rule.

## Accessibility contract

- **AR1 — Named group.** FR1 and FR3.

## Design relationships

| Anatomy or state | Design requirement                     | Representation authority       | Hierarchy role | Component contract |
| ---------------- | -------------------------------------- | ------------------------------ | -------------- | ------------------ |
| Header           | Title, subtitle, trailing end content. | Current source and public docs | Supporting     | FR2, FR3           |

`SideNavSection.doc.mjs` declares no anatomy of its own, so no anatomy-theming
map is recorded.

## Family and system relationships

- `component:SideNav` hosts sections in its list.

## Verification map

| Contract      | Verification                                                                                                                             | Representative states                             | Mutation or failure expectation                                                                     | Audit section                        |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------ |
| FR1, FR2, FR4 | `SideNav.test.tsx` SideNavSection suite                                                                                                  | Title, subtitle, end content, props               | A lost role, name, or forwarded prop fails.                                                         | `audit:SideNavSection/accessibility` |
| FR3           | `SideNav.test.tsx` hidden section header test and end-content-while-hidden suite; `SideNavSectionHiddenEndContent.a11y.chromium.spec.ts` | Header hidden; collapsed rail; end content action | A header removed from the tree, or hidden end content that Tab reaches or the tree contains, fails. | `audit:SideNavSection/accessibility` |
| RTL relation  | RTL audit curated D2 target (`apps/storybook/rtl-audit/targets.json`) on `SideNav / Section / End content`                               | Section title and end content; LTR and RTL        | A title that is not at the inline start of the end content fails D2.                                | `audit:SideNavSection/i18n-rtl`      |

Read from source, with no focused test yet: the forwarded `ref`, the
`side-nav-section` target, and the role and label winning over caller props
(FR1); the header's part order and end placement (FR2); hiding the header in a
collapsed rail (FR3); and `xstyle` on the root (FR4).

## Decision log

No component-local decision is recorded.

## Open questions

- **OQ1 — Does a hidden header render `endContent`?** (`human-api`) Today it
  does, inert while hidden (FR3).

## Content boundary

This file does not duplicate consumer prop tables or examples. It links to their
owners.
