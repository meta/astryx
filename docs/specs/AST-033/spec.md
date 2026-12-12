---
schema_version: 4
template_version: 1
kind: system-spec
id: spec:AST-033
authority: current
archive_reason: null
superseded_by: null
approved_by: josephfarina
approved_at: 2026-10-21
phase: accepted
owners: [cixzhang]
affects_architecture: []
affects_families: [family:navigation-destinations]
affects_contributing: []
affects_consumer_docs: [docsite]
---

# Docsite interaction and product-data contract

<!-- review-applicability:v1 -->

```json
{
  "scope": "global",
  "triggers": {
    "docsite": [
      "DEC-1",
      "DEC-2",
      "DEC-3",
      "DEC-5",
      "FR3",
      "FR8",
      "FR13",
      "FR16",
      "FR17",
      "FR18",
      "FR19",
      "FR20",
      "FR21",
      "DEC-7",
      "DEC-8",
      "FR24",
      "DEC-11",
      "DEC-12"
    ]
  }
}
```

<!-- path-applicability:v1 -->

```json
{
  "paths": ["apps/docsite/**"]
}
```

## Intent

People using the Astryx Docsite should see truthful projections of the owning
product catalogs and one current interaction state. Links, browser history, visible
content, analytics, and latest/canary presentation should agree about what the person
selected and what is actually available.

This contract owns shared Docsite interaction and product-data rules. It makes
ordinary fixes that restore those rules reviewable without inventing a specification
for each bug.

## Non-goals

- Defining upstream component, template, theme, package, or catalog authoring
  schemas. This contract begins at the registry boundary the Docsite consumes.
- Defining template fixture preview and copy behavior owned by `spec:AST-028`.
- Choosing visual design, animation, layout, or copy for an individual Docsite page.
- Choosing a telemetry vendor, transport, retention policy, or dashboard.
- Adding a package API, theme target, or consumer runtime.
- Treating one pull request, bug, or current implementation mechanism as authority.

## Requirements

### Canonical product data

- **FR1 — Upstream owners supply product facts.** Canonical component, template,
  theme, package, and catalog owners define item identity, package ownership,
  taxonomy, readiness, release-channel admission, and explicit visibility. Route
  owners define stable destinations. The Docsite pipeline and generated registries
  materialize those facts; they MUST NOT invent a second identity, classification,
  readiness state, availability rule, or visibility rule. When no current upstream
  owner defines a needed fact, the Docsite reports or routes that authority gap
  rather than deciding it in view code.
- **FR2 — Projections preserve catalog facts.** Gallery, sidebar, direct
  routes, detail pages, preview, playground handoff, and Docsite API projections
  MUST derive membership and canonical item facts from the generated registries. A
  surface MAY define local display order, shorten labels, or derive display-only
  groups from canonical fields with a deterministic fallback. Those presentation
  choices MUST NOT change catalog membership or be exported or reused as canonical
  taxonomy. Site search answers with the CLI's own search: the build stores the
  candidates that `exportSearchIndex()` of the CLI package the site builds with
  gathers in the site's project, and the site's search endpoint ranks them with
  that package's `rankSearchIndex()` and returns its results in the CLI's order,
  so the site and `astryx search` give one answer. The endpoint gathers nothing
  when it answers: a search server that starts reads no docs or packages. The
  stored candidates are that CLI's own gather, made and ranked by one CLI
  version, and they stay on the server. The generated registries stay the source
  for the pages and links those results open.
- **FR2a — Icon search has a stored index too.** `exportIconIndex()` and
  `rankIconIndex()` in `@astryxdesign/cli/api` are experimental, the icon
  counterpart of the search index pair. `exportIconIndex()` returns the icon
  sets `icon()` searches in a folder as plain JSON,
  `{version, sets, withdrawn, components}`, where `version` is the CLI
  version that made it and `components` names the folder's Core components,
  which `icon()` reads to rank a query's place words (`spec:AST-084` FR6).
  `rankIconIndex()` ranks only indexes made by its own CLI version and refuses
  any other with an error that names both versions. It ranks the sets of every
  index as one list with `icon()`'s own ranking, and equal scores keep the
  order in which the indexes were given.
- **FR3 — Availability and visibility are separate projections.** Availability
  means that a named Docsite operation has the source, loader, route, or handoff
  required to present an admitted item on the current content line. Visibility means
  that an otherwise available item is listed on a named surface. A visibility field MUST name or
  document the projections it excludes. Hiding an item from an overview MUST NOT
  silently remove its direct route, search result, preview, or playground
  availability, and a projection MUST NOT infer those effects from a similar flag.
  Missing, invalid, or contradictory admission metadata fails closed rather than
  making an unavailable item appear usable.

### Latest, canary, and readiness

- **FR4 — Release channel, readiness, and visibility are distinct.** Package
  `canaryOnly` metadata owns package release-channel admission. Generated components
  currently project that package channel as `isReady: false`; they do not author an
  independent component-readiness field. Template `isReady` remains
  template-authored item readiness. Explicit visibility metadata owns where an
  admitted item is listed. No projection invents another channel, readiness, or
  visibility state.
- **FR5 — Each build identifies its actual content sources.** `latest` pins
  published stable package metadata and package documentation. Canary, local
  development, and pull-request previews may read configured workspace/canary
  packages. Executable CLI templates and blocks, their live examples, long-form CLI
  docs, and Docsite-authored content remain workspace-backed on both targets where
  the pipeline currently declares that boundary. A projection MUST NOT describe
  workspace-backed content as release-pinned merely because the build target is
  `latest`. Site search is workspace-backed on both targets: it ranks with the
  CLI the site builds with, over the workspace docs and packages that CLI reads
  when the site is built, the same source as the site's CLI reference pages. On
  `latest` it leaves out integrations without published docs, and a result whose
  page is not published links to the nearest published index page.
- **FR6 — Canary status is projected once at the owning level.** A surface SHOULD
  group canary status at the package or category level when children share it,
  instead of repeating a marker on every item. The install command, search result,
  detail page, and API output MUST remain consistent with the same channel and
  readiness facts. Visibility remains an independent projection.

### Navigation and browser history

- **FR7 — Docsite destination actions use the shared navigation contract.** An
  action whose result is a URL or another addressable Docsite state is a navigation
  destination. `family:navigation-destinations` owns destination acceptance and
  supported native/router behavior, including real `href`/`to` sinks and browser
  affordances. A click handler MAY add analytics but MUST NOT become a second or
  only navigation mechanism.
- **FR8 — Addressable state has one canonical URL per surface.** A component,
  template, theme, tab, or other state intended for direct linking or restoration
  MUST have one canonical URL encoding on its owning surface. Historical or
  convenience aliases MAY redirect or normalize to it. Direct load, in-app open and
  close, soft navigation, Back, and Forward MUST agree. Catalog-backed identities
  resolve through the owning registry; route-local tabs and other view values resolve
  through the route owner rather than embedding or duplicating product data.
- **FR9 — Primary selection pushes; secondary view state replaces.** Selecting a
  different primary catalog item creates a history entry, and Back and Forward
  traverse those selections. URL-encoded tabs, pickers, filters, sort order, and
  canonicalization replace the current entry. Purely local transient presentation
  state need not enter the URL. A surface MUST NOT use replacement merely to avoid
  restoring a primary addressable selection.

### Selection and asynchronous work

- **FR10 — Current selection owns visible content.** Header, body, actions, command,
  accessible name, and analytics context for a selected item MUST resolve from the
  same current committed selection. Opening, reopening, deep linking, URL
  restoration, or direct selection MUST NOT show content from a previously selected
  item.
- **FR11 — Deferred content is scoped to its initiating transition.** A transition
  MAY retain the previous content beneath an explicit pending treatment only while
  the exact navigation that initiated that work remains current. Closing,
  cancellation, a newer selection, a newer navigation, or unmount supersedes that
  work. Closed or superseded work MUST NOT repaint visible content, replace current
  metadata, move focus, update the canonical URL, or emit a success event.
- **FR12 — Selection-affecting async completion commits through current
  ownership.** Async work that can repaint a selected preview or commit
  selection-owned metadata, focus, or URL state MUST verify that its request still
  owns that selection before committing. Request identity or cancellation is
  implementation-owned; global pending state without request ownership is
  insufficient. General Docsite request lifetime and external synchronization remain
  with this record and the owning Docsite component;
  `architecture:react-component-runtime` supplies analogous Core/Lab lifecycle
  constraints but does not own `apps/docsite`. Copy, save, export, and share
  settlement timing remains with FR15.

### Interaction analytics

- **FR13 — One typed module owns custom analytics.** The shared Docsite analytics
  module owns the small custom event vocabulary and property schema. Item, package,
  and category properties use canonical registry identifiers. Every finite
  code-owned dimension—including page, target, source, type, direction, tab, view,
  and toggle value—uses a closed code-owned vocabulary rather than an unrestricted
  caller string. Events MUST NOT include user-authored source, free-form content,
  URL fragments, or other personally identifying or unexpectedly high-cardinality
  data.
- **FR14 — The semantic action owner emits once.** The code that accepts or commits
  a direct user action emits at most one matching custom event. Rendering,
  hydration, effects, URL restoration, router synchronization, prefetch, background
  work, and automatic page loading emit no custom interaction event. Root analytics
  owns automatic page views.
- **FR15 — Event timing follows the claim.** Navigation intent may log when a valid
  user activation is accepted because the real link owns completion. Copy, export,
  save, share, and similar success claims log only after the operation succeeds.
  Cancelled, rejected, failed, ignored, closed, or superseded work MUST NOT emit a
  success event.

### Playground storage and parent-page isolation

- **FR16 — Production playground code is isolated from storage and the parent page.**
  Production previews, including deployed pull-request previews, MUST execute
  user-authored code with an opaque origin, without access to the Docsite's
  origin-bound storage or parent-page DOM. Local storage may be blocked entirely;
  previewed code has no persistence guarantee. The playground MUST explain these
  restrictions to users. Local development MAY differ, but MUST NOT stand in for
  production isolation evidence.

  Reload or hostile navigation may reset preview runtime state. The playground
  MUST recover a trusted preview with the editor's current code and active
  theme/mode. Replacement content MUST NOT receive editor source, theme state, or
  authority to edit the parent merely because it occupies the preview.

  Changes to this boundary require real production-browser evidence for storage
  and parent-DOM denial, trusted recovery after reload and hostile navigation,
  and restoration of current code and theme/mode.

### Published surfaces and deployment identity

- **FR17 — Production has one exact-head owner.** The canonical production
  Docsite origin MUST serve the documentation, `/storybook/`, and `/sandbox/`
  from the same successful main-branch deployment. A build that cannot stage
  either static application MUST fail rather than publish a partial release.
  The Docsite MUST expose real links to both applications.
- **FR18 — Static application routes remain addressable.** Storybook manager and
  iframe URLs, Sandbox route directories and embeds, static assets, query
  parameters, and fragments MUST survive direct load on their canonical paths.
  Route normalization MAY preserve or remove a trailing slash, but MUST retain
  the selected application state and MUST NOT fall through to unrelated Docsite
  content.
- **FR19 — Canonical and indexing metadata match the surface.** Production entry
  and addressable route pages identify their `https://astryx.atmeta.com`
  canonical URL. Pull-request previews, standalone Storybook frames, Sandbox
  embeds, and compatibility pages MUST be `noindex`; a preview MUST NOT claim a
  production canonical URL.
- **FR20 — Deployment identity is exact and generated.** Every Vercel Preview
  and Production build MUST expose its complete 40-character source commit and
  deployment environment at `/version.json`. Missing source identity fails the
  build. Generated identity and staged applications MUST NOT enter source
  control.
- **FR21 — The former Pages origin is one compatibility surface.** GitHub Pages
  MUST serve only a small, accessible, responsive landing page and equivalent
  deep-path recovery page. Documentation is the primary canonical destination;
  Storybook and Sandbox are labeled secondary destinations. An old Storybook or
  Sandbox path MAY be carried into the corresponding link with its query and
  fragment, but the compatibility page MUST NOT automatically redirect, build
  either application, or host CI evidence.

### Blog posts

- **FR22 — Blog posts render runnable example blocks.** A fenced code block in
  a blog post's Markdown whose info string is `tsx live` renders a runnable
  example through the Docsite's existing live-example renderer, the playground
  preview frame (`/playground/preview`), which compiles the block's source in
  the browser and resolves its imports against the generated preview scope.
  The example runs sandboxed so a post cannot break the page: each block gets
  its own frame with the FR16 boundary, an `allow-scripts`-only sandbox with an
  opaque origin, so its styles and scripts stay inside that frame, and a
  compile or runtime error shows inside the frame while the rest of the post
  renders. An example may import published Astryx packages and post-local
  example assets that live beside the post's Markdown file, such as docs-only
  demo components like tarot cards; those assets are not Astryx components,
  are not exported from any package, enter no catalog, and resolve only for
  their own post. The plain-text post route shows a static fallback in place
  of the running example: the block's source as an ordinary code block, read
  the way the page reads fences (inside blockquotes and list items too, and
  never inside another fenced block). RSS items carry the post's description
  and no body, so no example reaches the feed. A post's example assets live in a folder named after the post,
  beside its Markdown file, and load only in the frames of that post's live
  examples. Test fixture posts under `src/content/blog/fixtures/` are served
  on the canary only and never listed in the blog index, feed, or sitemap.

### Example code

- **FR23 — Example source replaces demo contents the way copy does.** In a
  motion or gesture example, a real Astryx component may wrap docs-only demo
  contents, such as `<Card><PlayingCardContents /></Card>`. The live example
  renders the original. Every surface that hands out the example's source
  carries it after the demo-content element replacement of `spec:AST-028`
  FR13: each demo-content element becomes a generic placeholder, the source
  keeps no reference to the code that defines it, and the outer component keeps
  its props and behavior. A demo-content wrapper that only adds docs-only
  presentation around a real component, such as a usage hint, is removed rather
  than replaced: the source keeps the wrapped component and its props as if the
  wrapper were absent. Surfaces that only hand out source run that
  replacement alone, so each keeps its fixture media:
  the Code tab and its copy action; Open in Playground, which opens and runs
  that replaced source, so the playground shows the placeholder; and the Sandbox
  code view and its Copy source action. Each tool of the Docsite's MCP server,
  which runs `astryx mcp --docs-only` (`spec:AST-121` FR7), hands out source as
  its command does: `component` with `showcase` carries the showcase example's
  source after that replacement alone, keeping its fixture media, and
  `template` carries a template's source as a copy writes it, with fixture
  media and demo-content elements both replaced. The shadcn Install item writes
  the example into the consumer's project, so it is a copy under
  `spec:AST-028` FR13 and its registry item carries the source with fixture
  media and demo-content elements both replaced. Integration-package blocks
  display `template show` output, so their displayed code has fixture media
  replaced.

### Component references

- **FR24 — On `/docs` pages, a component name links only where the author
  marks it.** A `/docs` topic links a component or hook page only from the
  author's own markup. In its prose, list items and table cells, an inline
  code span links to a component page when its text, apart from leading and
  trailing whitespace, is one documented component or hook name, that name
  with an `XDS` prefix, or one JSX tag of such a name that starts with a
  capital letter, written `<Name>` or `<Name />` with the name right after
  `<`, `/>` written together, and any whitespace allowed before the closing
  `>` or `/>` (`<Theme>`, `<XDSButton />`); it links to that name's page. A
  code span that holds anything else, such as `<Button open>` or `props Card`,
  links to no component page, and matching is case-sensitive, so `button`
  links to none. Inside a Markdown link no component link is added, and a
  label that is one code span renders as code inside that link. A word in
  prose, a list item, a table cell or a heading stays plain text even when it
  spells a component name: the Tab key, text in general, a table of options
  and a card in a sentence are ordinary words. Code inside a fenced block
  never links. On component pages, code spans, links and bare words in text
  that renders as Markdown link component names the same way. The changelog
  splits each package's notes into release sections. A release heading is a
  line `# X.Y.Z` with an optional prerelease suffix, such as `# 0.7.24` or
  `# 0.7.24-rc.1`. It starts a section that runs to the next release heading.
  Any other line, such as a heading with build metadata (`# 0.7.24+build.1`),
  stays in the section above it. Five packages have a cutoff version:
  `@astryxdesign/core`, `@astryxdesign/cli` and `@astryxdesign/richtext` have
  0.7.23, and `@astryxdesign/lab` and `@astryxdesign/charts` have 0.1.9. A
  release section of one of these packages whose version is at or below the
  package's cutoff, by semantic-version precedence, links every whole word
  that spells a documented component or hook name, or that name with an
  `XDS` prefix, in its prose, list items, table cells and headings. A
  prerelease is below its release, so `# 0.7.23-rc.1` is below 0.7.23. In
  that section no component link goes inside a code span, a fenced code
  block or a link. Every other section links component names by the `/docs`
  rule above: a section above its package's cutoff, every section of any
  other package, and the content before a package's first release heading.
  There only a code span that holds one documented name, that name with an
  `XDS` prefix or one JSX tag of such a name links to that name's page; a
  bare word and fenced code never link, and inside a link no component link
  is added.

### Authority routing

`architecture:knowledge-contracts` owns public-delta routing and change disposition.
This record supplies the expected Docsite behavior; it does not pre-approve a pull
request because its title says bug fix. Reviewers map every observable delta to the
applicable current owner. A new interaction model, exception, public API, event
meaning, visibility axis, taxonomy, or data owner remains a separate contract delta.

### Platform support

- Supported feature/engine floor: the Docsite's current supported browsers and
  Next.js router integration.
- Unsupported behavior: a client that cannot preserve a real link or canonical URL
  MUST retain a usable full-page navigation; it MUST NOT substitute a click-only
  control or silently lose the destination.
- Browser evidence: real Chromium verifies link affordances, Back/Forward,
  selection restoration, focus, and pending/close/supersession behavior. DOM-only
  evidence does not prove browser history or painted stale-content absence.

## Current-state impact

The current Docsite already generates package, component, template, docs, block,
theme, and component-preview registries from repository metadata. Published package metadata
and package docs use the latest/canary content roots, while executable templates,
blocks, examples, long-form CLI docs, and Docsite-authored content remain
workspace-backed.
Most navigation actions expose real links, and one analytics module owns a small
event vocabulary.

Known conformance gaps remain implementation work:

- some gallery and playground membership/classification data remains in page- or
  script-local lists instead of canonical metadata or generated registries, and
  template live-preview membership remains in a hand-maintained map;
- template readiness and visibility are not projected consistently across gallery,
  search, direct routes, preview, and playground;
- primary theme selection currently replaces history, and theme search results
  collapse every selected theme to bare `/themes`, which restores the default seed
  instead of the searched identity;
- addressable template previews have canonical `?preview=` URLs, but gallery cards
  and Preview buttons remain click-only controls rather than link-backed
  destinations;
- primary template preview selection currently replaces history rather than creating
  a browsing step;
- template preview may retain a deferred prior selection outside the exact pending
  navigation that owns it;
- analytics still permits unrestricted string context for item, package, category,
  source, type, tab, view, and toggle-value fields, and nested template-preview
  activation can reach the same semantic action twice;
- existing interaction tests do not yet cover the complete primary-selection,
  Back/Forward, close, cancellation, and supersession matrix; and
- FR24 gap: the changelog records no cutoff version and links every release
  section by the bare-word rule, so a release section above its package's
  cutoff links bare words that spell a component name and leaves a code span
  that holds one name as plain code.

The Code tab, Open in Playground, the Sandbox code view, and the Docsite MCP's
`component` showcase answer carry example source after the demo-content element
replacement, with fixture media kept. The Docsite MCP's `template` answer and
the shadcn Install item carry it with demo-content elements and fixture media
both replaced (FR23).

Stable Storybook and Sandbox currently use a split deployment: pull-request
previews are staged inside the Vercel Docsite, while stable main is rebuilt and
published through a separate GitHub Pages branch. That duplicates application
builds, leaves production ownership ambiguous, and makes the former Pages origin
carry unrelated preview and evidence storage.

The accepted target makes Vercel the one production owner for all three surfaces
and reduces GitHub Pages to the FR21 compatibility page. It adds no package or
consumer runtime API; `/version.json` is deployment evidence for verifying the
exact source already serving those public surfaces.

## Verification

| Contract  | Verification                                                                                                                                                                                                | Representative states                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1–FR3   | generator/data-extraction tests plus cross-projection inventory; search endpoint parity with `astryx search --json`, and a read record of its first requests                                                | package, component, template, theme; gallery, sidebar, search, direct route, preview, playground                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | a local map changes membership or a canonical item fact, availability and visibility collapse into one projection, or the search endpoint gathers when it answers                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| FR4–FR6   | latest/canary generation and projection tests                                                                                                                                                               | stable package, canary-only package, ready/unready item, overview-hidden item, invalid integration metadata                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | latest exposes canary package docs, workspace-backed content is called release-pinned, a second readiness state appears, or projections disagree                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| FR7–FR9   | navigation-family checks plus real-browser navigation/history tests                                                                                                                                         | direct link, modified click, new tab, deep link, primary selection, secondary tab/filter, canonicalization, Back/Forward                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Docsite misclassifies a destination, canonical identity diverges, primary selections replace one another, or secondary state clutters history                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| FR10–FR12 | selection/transition tests plus real-browser visible-content checks                                                                                                                                         | initial open, reopen, deep link, direct selection, pending previous/next, close, supersede, reject, unmount                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | header/body/actions disagree, stale content paints without its owning pending state, or obsolete selection work commits after supersession                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| FR13–FR15 | analytics schema and interaction tests with transport spies                                                                                                                                                 | navigation intent, successful/failed copy, cancel, URL restoration, render/effect, duplicate activation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | event names/properties drift, free-form/high-cardinality data is logged, a passive lifecycle emits, success logs on failure, or one action emits twice                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| FR16      | production-browser playground isolation and recovery tests                                                                                                                                                  | direct load, reload, hostile navigation, storage and parent-DOM denial                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | preview code reaches parent/storage or trusted recovery restores stale source/theme                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| FR17–FR21 | exact-head Vercel build, route/asset probes, metadata checks, and Pages landing contract                                                                                                                    | production and PR Preview; Storybook manager/frame; Sandbox route/embed; old root/deep path; desktop/mobile; light/dark                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | one app is absent or stale, a direct asset/route fails, metadata claims the wrong owner, identity drifts, or Pages hosts more than the compatibility page                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| FR22      | `e2e/blog-live-examples.spec.ts` (real-browser post, plain-text route, feed, sitemap, and index checks) and `blog-live-examples.test.tsx` (fence rule, static fallback, fixture listing, runner)            | a post with a `tsx live` block; that post's plain-text route; a block importing a post-local asset; a block that fails to compile or throws; live fences in a blockquote, a list item, and quoted inside a longer fence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | the live block does not run in the browser, the text route shows anything but the source fallback for a fence the page runs, a post-local import fails to resolve, a broken example breaks the page outside its frame, or the feed, sitemap, or index lists the fixture                                                                                                                                                                                                                                                                                                                                                         |
| FR23      | Output checks for each surface plus real-browser live-example check                                                                                                                                         | a motion or gesture example whose `Card` wraps a demo-content element; one whose `Card` sits in a docs-only hint wrapper; its Code tab and copied text; its Open in Playground source; its Sandbox code view and copied source; the Docsite MCP's `component` showcase answer and `template` answer; its shadcn registry item and the `.astryx/<item>.json` receipt it installs; an example with fixture media; an integration-package block's displayed code; its live preview                                                                                                                                                                                                                                                                    | any of those surfaces still references a demo-content element or the code that defines it, or keeps a docs-only wrapper or its hint text; the outer component or its props change; fixture media changes on a surface that only hands out source; the shadcn registry item, the Docsite MCP's `template` answer, or an integration-package block's displayed code still references `/template-assets/`, or the installed receipt is not the version `spec:AST-028` FR13 gives its registry (v3, with counts that match the replacements, from canary and 0.8.0 on; v2 before); or the live preview stops rendering the original |
| FR24      | `docs-page-component-links.test.ts`, `code-linkifiers.test.ts`, `markdown-text-links.test.tsx` and `changelog-component-links.test.tsx`, plus a rendered-page check of a `/docs` topic and a changelog page | on `/docs`: a bare word that spells a component name in prose, a list item, a table cell and a heading; the same name as a code span, with an `XDS` prefix, as a lone JSX tag, as a link label that is one code span, and inside a fenced block; a code span that holds a snippet; an explicit link. In the changelog: a bare name, a backticked name, a backticked JSX tag, and a run of three backticks in prose, each in a release section below its package's cutoff, at it and above it, on one page that holds sections on both sides of the cutoff; a prerelease section such as `0.7.23-rc.1` against the 0.7.23 cutoff; content before the first release heading; a heading with build metadata; and a newly added package with no cutoff | a `/docs` bare word renders as a link, a marked name renders without its link, a changelog section at or below its package's cutoff loses a bare-name link or gains a code-span link, a section above the cutoff, content before the first release heading, or a package with no cutoff links a bare word or leaves a one-name code span unlinked, a prerelease of the cutoff version is treated as above it, a link renders inside a code span or as literal link syntax, or an explicit link changes its destination                                                                                                          |

## Decision log

### DEC-1 — Product data has one registry-backed owner

**Reference:** `spec:AST-033/DEC-1`
**Decider:** `cixzhang`, `2026-09-09`

Upstream canonical metadata and catalog owners define product facts. Generated
registries materialize those facts for the Docsite; views project them without
creating another catalog.

Rejected: page-owned item lists, parallel membership/classification maps, and a
generator inventing product policy absent an upstream owner.

Site search is governed by DEC-8.

### DEC-2 — Browser history follows semantic weight

**Reference:** `spec:AST-033/DEC-2`
**Decider:** `cixzhang`, `2026-05-01`

Primary catalog-item selection is navigation and pushes history. URL-encoded
secondary tabs, pickers, filters, sort order, and canonicalization replace the
current entry. Purely local transient presentation need not enter the URL. This lets
Back and Forward follow the person's browsing path without making secondary controls
tedious.

Rejected: replacing primary selections, pushing every secondary adjustment, and
putting non-addressable transient presentation into history.

### DEC-3 — Custom analytics belongs to direct user actions

**Reference:** `spec:AST-033/DEC-3`
**Decider:** `cixzhang`, `2026-06-10`

One typed vocabulary records direct interaction. Root analytics owns automatic page
views; renders, effects, and URL restoration do not manufacture custom engagement.
Success events follow success.

Rejected: page-load effects duplicating automatic analytics and optimistic copy/save
success events that fire before completion.

### DEC-4 — Canary channel and readiness remain separate

**Reference:** `spec:AST-033/DEC-4`
**Decider:** `cixzhang`, `2026-09-06`

Canary-only packages are publicly visible on the canary line for pre-promotion
vetting and absent from latest package documentation. Package channel may project
component `isReady: false`; Docsite views do not invent another unstable state, and
visibility stays independent.

Rejected: parallel unstable flags, hidden canary-only content, and page-local canary
allowlists.

### DEC-5 — Current selection outranks stale async work

**Reference:** `spec:AST-033/DEC-5`
**Decider:** `cixzhang`, `2026-09-09`

The current committed selection owns visible content. Deferred content is allowed
only for the exact pending transition that retains it, with an explicit pending
treatment. Closing or superseding the transition ends that authority.

Rejected: one global pending/deferred value repainting a newly opened, closed, or
newer selection.

### DEC-6 — Trying code does not require persistence or parent-page access

**Reference:** `spec:AST-033/DEC-6`
**Decider:** `cixzhang`, `2026-09-23`

The playground is for trying Astryx code, not storing local data. Production
previews have an opaque origin and no access to the Docsite's origin-bound
storage or parent-page DOM. Previewed code has no persistence guarantee;
restrictions are explained to users. Development may differ. Reload and hostile
navigation recover a trusted preview with current editor code and theme/mode.

Rejected: treating local persistence or parent-page DOM access as a playground
guarantee.

### DEC-7 — Vercel owns every maintained production surface

**Reference:** `spec:AST-033/DEC-7`
**Decider:** `cixzhang`, `2026-09-29`

The production Docsite, Storybook, and Sandbox ship together from the exact main
commit on the canonical Vercel origin. GitHub Pages remains only as one noindex
compatibility landing for old bookmarks, with documentation first and direct
Storybook and Sandbox destinations alongside it. Pull-request previews keep the
same Vercel paths and remain non-canonical.

Rejected: continuing a second stable-app build on `gh-pages`, silently dropping
old bookmarks, automatically redirecting every old deep path without recovery
choice, and using the compatibility origin for visual or test evidence.

### DEC-8 — Site search uses the CLI's search

**Reference:** `spec:AST-033/DEC-8`
**Decider:** `josephfarina`, `2026-10-21`

Maintainer decision: site search uses the CLI's search instead of a separate index
derived from the registries, and reads the workspace docs the site builds with on
every target, so each search improvement reaches the live site. One ranking implementation means every search
improvement reaches the site with no copy to keep in sync. A parity test holds the
endpoint equal to `astryx search --json` for the site's project.

Rejected: a site-owned index or ranking, and a browser copy of the CLI's search
data that has to track every CLI release.

### DEC-9 — Blog posts run examples in the existing sandboxed renderer

**Reference:** `spec:AST-033/DEC-9`
**Decider:** `cixzhang`, `2026-11-01`

Blog posts support runnable HTML blocks inside the post, so a post can
demonstrate Astryx with demo material that is not an Astryx component, such as
tarot cards. A `tsx live` fence runs through the playground preview frame and
its FR16 isolation, so a post example and a playground session share one
renderer and one sandbox boundary. Post-local demo assets stay beside the post
and outside every package and catalog.

Rejected: a second blog-only renderer that would need its own isolation.

### DEC-10 — Example code replaces demo contents the way copy does

**Reference:** `spec:AST-033/DEC-10`
**Decider:** `cixzhang`, `2026-11-01`

Motion and gesture examples may show docs-only demo contents, such as a
playing-card face, inside a real Astryx component, without a second copy of
each example to maintain. Every surface that hands out example source runs the
CLI copy's demo-content element replacement (`spec:AST-028/DEC-4`), so the demo
contents a person or agent reads, copies, opens, or installs are the generic
placeholders a CLI copy writes. Surfaces that only hand out source run no other
copy step. The shadcn Install item writes into the consumer's project, so it is
a copy and also replaces fixture media.

Rejected: a docs-only duplicate of each example, which adds documents to keep in sync.

### DEC-11 — Authors mark component references

**Reference:** `spec:AST-033/DEC-11`
**Decider:** `imdreamrunner`, `2026-12-10`

A `/docs` page links a component name only where its author wrote the name as
code or as a link, so ordinary words that spell a component name, such as the
Tab key, read as words. DEC-12 decides which changelog text links (FR24).

Rejected: linking every whole word that spells a component or hook name on `/docs` pages.

### DEC-12 — Released changelog notes keep their links

**Reference:** `spec:AST-033/DEC-12`
**Decider:** `marie-lucas`, `2026-12-10`

A release section at or below its package's cutoff version keeps the bare-word
links its readers already know, so its released text needs no rewrite. A
release section above the cutoff follows the `/docs` rule, so a changeset
author links a component by writing its name as code, and words such as the
Tab key stay text in new release notes. The docsite records the cutoff of
each of the five packages FR24 names; any other package follows the `/docs`
rule in every section. The cutoff of core, cli and richtext is a stable npm
release; the cutoff of lab and charts is a release heading in their own
changelogs, not a stable npm release.

Rejected: rewriting the released notes as code spans so one rule covers every release.

## Open questions

None.
