---
schema_version: 3
template_version: 7
kind: component
id: component:TopNavMegaMenuFeaturedCard
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-25
owners: [cixzhang]
review_triggers: [public-api, behavior, accessibility]
verified_by:
  [
    packages/core/src/TopNav/TopNav.test.tsx,
    apps/storybook/rtl-audit/targets.json,
    apps/storybook/stories/TopNavMenu.stories.tsx,
  ]
modules: []
families: [family:navigation-destinations]
design_specs: [design:bidirectionality]
architecture:
  [architecture:interaction-modality, architecture:component-theming-surface]
contributing: []
system_specs: []
---

# TopNavMegaMenuFeaturedCard component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                     |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `TopNavMegaMenuFeaturedCard` with `title`, `description`, `image`, `imageAlt`, `linkLabel`, `linkHref`, and `children`; target `top-nav-mega-menu-featured-card`.            |
| Behavior                | A promotional card for a mega menu's featured slot: optional image, title, description, an optional call-to-action link, then caller content.                                |
| End-user impact         | Users see a highlighted destination; screen-reader users skip a decorative image unless `imageAlt` names it.                                                                 |
| Builder impact          | Following the link inside a mega menu panel with the keyboard, a finger or a pen closes the panel and returns focus to the trigger.                                          |
| Compatibility/readiness | Records shipped behavior, except the close when the link is followed inside a panel (FR3), a nonbreaking behavior change. One implementation gap (see Current-state impact). |
| Review checks           | Reject an image without `imageAlt` that is exposed to assistive technology, or a link rendered when only one of `linkLabel` and `linkHref` is set.                           |
| Governing rules         | `design:bidirectionality` DR4; `architecture:interaction-modality`; `architecture:component-theming-surface`.                                                                |

This table is a review projection; the body below is authoritative.

## Intent

TopNavMegaMenuFeaturedCard fills a TopNavMegaMenu's featured slot with a card
that promotes one destination. Consumer usage lives in
`TopNavMegaMenuFeaturedCard.doc.mjs`.

## Compatibility and migration

- Released default preserved: `no` — FR3 closes the panel when the link is followed inside it with the keyboard, a finger or a pen. Decider: josephfarina, 2026-11-16: the close applies to keyboard, finger and pen picks; a mouse or trackpad pick keeps the shipped behavior.
- Compatibility class: nonbreaking behavior change; no public API change
- Controlled/uncontrolled behavior: not applicable
- Migration decision: none: a builder who needs the panel to stay open renders their own control in `children`

Consumer migration instructions belong in consumer docs and release notes.

## Current-state impact

- **Browser default focus ring.** The call-to-action link does not use the shared
  focus outline; keyboard focus paints the browser's default ring.
  `architecture:interaction-modality` provides the shared indicator it bypasses.

## Ownership boundary

**Owns**

- The card's content order, image semantics, and link condition (FR1–FR4).

**Does not own / non-goals**

- Destination acceptance and blocking for every `href` this component renders —
  owned by `family:navigation-destinations`.
- Placement in the panel and drawer — owned by `component:TopNavMegaMenu`.
- Caller `children` content.

## Public concepts

No component-local concept beyond the consumer props.

### Contract block

This record's contract, in the vocabulary of `architecture:component-contracts`. `pnpm check:contracts` validates it.

```astryx
component: TopNavMegaMenuFeaturedCard
cites: [FR1, AV1, FR4, FR3]
outcome:
  role: generic
  name: unnamed
  reachable: never
  sequential: read-then-actions
parts:
  root: {}
props:
  title: {type: string, required: true, doc: Card title.}
  description: {type: string, doc: Description text below the title.}
  image: {type: string, doc: Optional image URL displayed above the body.}
  imageAlt: {type: string, doc: Alt text for the image.}
  linkLabel: {type: string, doc: CTA link text.}
  linkHref: {type: string, doc: CTA link URL.}
  children: {type: content, doc: Custom content rendered below the standard body.}
availability:
  runtimes: [web, react-native/ios, react-native/android]
uses:
  dismiss-return:
    part: root
    bind: {}
```

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                            | Basis                    |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| FR1 | The root `div` carries `top-nav-mega-menu-featured-card`, the forwarded `ref`, and other DOM props, and shows: the image (full width, 140 px tall) when `image` is set, then the title, description, link, and `children`.                                                                                                                                                                                           | Current source and tests |
| FR2 | Without `imageAlt` the image is decorative: `alt=""`, `role="presentation"`, and `aria-hidden="true"`. With `imageAlt` it is a normal image with that alternative text.                                                                                                                                                                                                                                              | Current source and tests |
| FR3 | The link renders only when both `linkLabel` and `linkHref` are set, through the `LinkProvider` link component, as `linkLabel` followed by ` →`; the arrow mirrors once in right-to-left layouts (`design:bidirectionality` DR4). Inside a TopNavMegaMenu panel, following the link with the keyboard, a finger or a pen closes the panel and returns focus to the trigger; a mouse or trackpad click leaves it open. | Current source and tests |
| FR4 | `className`, `style`, and `xstyle` merge after component styles.                                                                                                                                                                                                                                                                                                                                                     | Current source           |

### Allowed variation

- **AV1 — Optional parts.** Image, description, link, and children may each be
  absent.

### Representative states

| State            | Required invariant                      | Allowed variation |
| ---------------- | --------------------------------------- | ----------------- |
| Decorative image | Image hidden from assistive technology. | Image.            |
| Described image  | Image exposed with `imageAlt`.          | —                 |
| With link        | Link after the description.             | Label.            |

### Transformation and precedence order

- No precedence rule.

### Performance and resources

- No resource rule.

## Accessibility contract

- **AR1 — Image semantics.** FR2.

## Design relationships

| Anatomy or state | Design requirement                              | Representation authority       | Hierarchy role | Component contract |
| ---------------- | ----------------------------------------------- | ------------------------------ | -------------- | ------------------ |
| Card             | Image above a body of title, description, link. | Current source and public docs | Supporting     | FR1, FR3           |

`TopNavMegaMenuFeaturedCard.doc.mjs` declares no anatomy of its own, so no
anatomy-theming map is recorded.

## Family and system relationships

- `family:navigation-destinations` owns the accept/block decision for each
  destination this component renders.
- `component:TopNavMegaMenu` renders the card in its featured area.
- `design:bidirectionality` DR4 governs the link glyph.

## Verification map

| Contract           | Verification                                                                                                       | Representative states                                                                       | Mutation or failure expectation                                                                                                                                                                                            | Audit section                                    |
| ------------------ | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| FR1                | `TopNav.test.tsx` featured-card rest-forwarding test                                                               | Root props                                                                                  | Dropped props fail.                                                                                                                                                                                                        | `audit:TopNavMegaMenuFeaturedCard/behavior`      |
| FR2, FR3           | `TopNav.test.tsx` featured-card image tests                                                                        | With and without `imageAlt`                                                                 | Exposed decorative image or lost link fails.                                                                                                                                                                               | `audit:TopNavMegaMenuFeaturedCard/accessibility` |
| FR3 (RTL arrow)    | `TopNav.test.tsx` featured-card arrow-mirror test, plus real-browser evidence                                      | Link with a label, LTR and RTL                                                              | An arrow that points right in RTL, or a link name that changes, fails. Gap: the unit test sees the mirror class but not the inline-block box the transform needs; no committed browser check fails on an unmirrored arrow. | `audit:TopNavMegaMenuFeaturedCard/i18n-rtl`      |
| RTL relation (FR3) | RTL audit curated D4 target (`apps/storybook/rtl-audit/targets.json`) on `TopNavMenu / Featured card / Link arrow` | The link arrow against its label (the fixture link box is the label and arrow); LTR and RTL | An arrow that keeps its LTR side of the label in RTL fails D4. The glyph mirror itself is covered by the FR3 (RTL arrow) row.                                                                                              | `audit:TopNavMegaMenuFeaturedCard/i18n-rtl`      |

Read from source, with no focused test yet: the content order (FR1); the forwarded `ref` and the `top-nav-mega-menu-featured-card` target (FR1); that the link renders only when both `linkLabel` and `linkHref` are set (FR3); the image size (FR1), the `LinkProvider` link (FR3), and FR4.

## Decision log

No component-local decision is recorded.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables or examples. It links to their
owners.
