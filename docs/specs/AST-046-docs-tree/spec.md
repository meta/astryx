---
schema_version: 4
template_version: 2
kind: system-spec
id: spec:AST-046
authority: current
archive_reason: null
superseded_by: null
approved_by: josephfarina
approved_at: 2026-10-22
phase: implementing
owners: [josephfarina]
affects_architecture: [architecture:cli-surface]
affects_families: []
affects_contributing: []
affects_consumer_docs: [authoring, guides, foundations]
---

# Documentation tree system spec

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, or research in the record; see docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

## Intent

A reader who opens the Astryx docs should find every doc in one tree and move
through it one level at a time: `astryx docs cli` lists the CLI's guides and
reference, `astryx docs cli/api` lists the API's functions, schemas, and enums,
and `astryx docs cli/api/functions/search` prints one function. Each doc keeps
its own file and becomes one node with one route. The compiler builds the tree
from the typed docs that already exist; no one keeps a list of children by hand.
Search leads into the same tree: a hit names the smallest part that answers, so
a reader never reads a whole guide to find one fact.

The tree is the backbone of one docs graph. Every provider's docs are its nodes,
each with one home in the tree; the links between docs (a command and its API
function, a token reference, a replacement) are its other edges, named by doc
identity. The tree holds the CLI's own docs and each
integration's, and `spec:AST-047` turns the edges into moves a reader can
follow.

This record owns how a doc gets its one home in the tree, how a route is formed,
how `astryx docs` reads the tree, what `astryx doctor` checks, how a
section shows an image on each surface, and how a doc shows a color token's
value. It places the
CLI's own docs and the namespace docs and guides each integration ships, and
gives every other doc a home in a generated level named for its category,
Guides or Foundations.

A section of a doc the CLI ships may show an image, such as a chart or an
annotated screenshot, where a picture explains faster than prose. A person on
the docsite sees the picture; an agent or a person in a terminal reads the
same section and gets its description, so no reader loses what the picture
says (FR16).

A doc that tells readers which color token to use, such as a table of the
tokens each chart part uses, can show the token's color where it names the
token. A person on the docsite sees a swatch and the color's value, read from
the theme the docsite's token pages show, so the page changes when the token's
value changes and never shows a stale color. An agent or a person in a
terminal reads the same value as text (FR17).

A long flat topic can become a namespace of short guides, so a reader loads only
the guide that answers. The split keeps the unambiguous reads a released
command makes inside the topic's own package: the name, each section read by
its key or by a title only one guide matches, each reference, and each address
on the docsite still lead to the same content (FR13, FR6, FR14). A title
fragment that matches sections in two guides asks instead of guessing (FR6),
and references from other packages are an open question (OQ2).

## Non-goals

- How a docsite page looks, and how the docsite shows flat topics. FR14 states
  which page holds a namespace's content and where each of its addresses leads,
  FR16 states how a page shows an image, and FR17 states how a swatch tag
  shows; the rest of the page design is the docsite's.
- A top-level browse of every provider.
- Aliases and audiences. `aliases` and `audience` stay reserved fields that a
  doc may not set.
- Rendering `collection` blocks. A topic that uses one fails to load.
- Zoom, lightboxes, galleries, video, and animated images. A doc's image is a
  still picture in the flow of its section.
- Equivalent internal implementations remain valid when they satisfy this
  contract. The compiler's modules, the docsite's build scripts, and the files
  a split creates are implementation.

## Requirements

- **FR1 — Identity is separate from the route.** A node with an authored doc
  MUST be identified by that doc's identity: its DocId, as the provider-identity
  contract defines it, built from its provider's ProviderId (which can differ from its
  package name), its kind, and its name. The identity MUST NOT change when the node
  moves. A generated level has no authored doc and no identity: its `id` is
  `null`. A node's route is its parent's route, `/`, and its own segment; a
  top-level namespace's route is its name, and a flat topic keeps its own name
  (FR12). A segment is the node's name as
  lowercase letters and digits joined by single hyphens. The route is the
  readable name; `docs.node` carries both.
- **FR2 — Each doc has one home, decided in a fixed order.** A doc's home MUST
  be decided once, in this order: its explicit `placement`; otherwise the one
  adoption rule in its own package that matches its discovery group and kind;
  otherwise, for a reference topic, the generated level for its category (FR12). A placement MUST name a namespace of the doc's own package
  (`namespace:<name>`), a slot that namespace declares, and a slot that accepts
  the doc's kind. A placement that fails MUST withdraw the doc with a
  diagnostic; it MUST NOT fall back to adoption. A doc that two rules adopt MUST
  be withdrawn with a diagnostic that names both namespaces.
  The one exception is a CLI namespace marked `stability: 'experimental'`,
  which MAY adopt a doc group from every package with `source.packages: 'all'`
  (`spec:AST-084/DEC-7`); it applies only to the experimental icon sets behind
  the project's opt-in, and every stable namespace keeps one adoption rule per
  package with unchanged output.
- **FR3 — Namespaces never list or scan their children.** A namespace doc
  declares its slots and its adoption rules. It MUST NOT enumerate its
  children, and the compiler MUST NOT infer a parent from a folder. A child
  names its parent with `placement`, or a namespace adopts a discovery group: a
  CLI typed doc's group is the `namespace` it declares (`cli/commands`,
  `cli/api`). An adoption rule with `groupBy: 'kind'` MUST add one generated
  namespace per kind (`functions`, `schemas`, `enums`), in the order the rule
  lists the kinds.
- **FR4 — Routes are unique.** Two nodes MUST NOT share a route. When they
  would, the compiler MUST keep one by a deterministic order and withdraw the
  other with a diagnostic that names both. The same inputs MUST build the same
  tree, whatever order they arrive in. Children sort by `placement.order`, then
  title, then identity.
- **FR5 — `astryx docs` reads the tree one level at a time.** `astryx docs
<route>` MUST resolve a flat topic first, then a tree route, except that a
  topic whose route the tree gives to another doc (FR11) opens that doc. When
  neither names a doc, a text that spells a doc's route, or the name of a doc
  below a namespace, in another way MUST open that doc: case does not count,
  spaces, hyphens, slashes, dots, and underscores all separate words, and the
  order of the words does not count (`tokens.tokens-color` and `color tokens`
  open `tokens/tokens-color`). A route spelled this way answers before a name.
  The read opens a doc only when exactly one doc answers, and never an
  experimental doc; otherwise the text is an unknown topic (FR6). A namespace MUST
  print its title, its summary, and each slot's children one level down, each
  with its summary and the command to open it; it MUST NOT inline its
  grandchildren. When a child's title is not its route name
  (`assertResponse()`, `search()`), the text view MUST show the title before
  the summary. A typed doc MUST print its content. Both MUST end with the way
  back up. A guide the tree places MUST read like a topic, by
  its route (`spec:AST-047` FR3). `--json` MUST return `docs.node` for a
  namespace or typed doc: its identity, route, kind, package, title, summary,
  breadcrumb, and either its slots with their children or its content.
- **FR6 — A section read names one section.** A section argument on a typed
  doc MUST fail with `ERR_UNKNOWN_SECTION` and name the doc. On a namespace,
  the read `astryx docs <namespace> <section>` MUST take, from each guide below
  the namespace at any depth, the section that guide's own section read
  returns for the query; within one guide, that read decides between the
  guide's sections, as it does on any topic. Across guides the read MUST then
  decide in two steps: when the section returned by exactly one guide has the
  query as its key (its `id`, or the key its title derives), that section
  answers, even when other guides return a section too; otherwise, when
  exactly one guide returns a section, that section answers. The response MUST
  be the one a section read of that guide returns (`docs.detail.section`), so
  an unambiguous section read that worked on a topic before it became a
  namespace (FR13) returns the same section in the same shape. When no guide
  returns a section, or more than one does at the step that decides, the read
  MUST fail with `ERR_UNKNOWN_SECTION`, the error a topic's unknown section
  gives; its suggestions MUST name the route of each guide that returned a
  section, or of every guide below the namespace when none did. An unknown
  route MUST fail with `ERR_UNKNOWN_TOPIC` and suggest the children of the
  deepest namespace the route reaches, closest first by each child's route,
  title, and declared keywords; the child that its route words alone put first
  stays first when the typed text holds every word of its route. When the rest
  of the route after that namespace has the words of exactly one doc further
  below it, by that doc's last route segment or title, that doc is suggested
  too: right after the child that stays first, or first when no child does.
  When that doc is the child that stays first, it is listed once, first. An
  experimental doc is never suggested this way. Any other
  text that names no doc MUST fail with `ERR_UNKNOWN_TOPIC` too. It suggests
  the docs whose own name it is, or whose route it spells with hyphens, when
  any exist. Otherwise, when no other command's entry matches the text
  (`spec:AST-083` FR7), it suggests the docs whose route, title, or declared
  keywords carry a typed word, closest first: at most five, and never more
  than the topics and top-level namespaces it would otherwise list. The route
  that list puts first stays first when the typed text holds every word of
  that route. An experimental doc is never suggested for a word. When no doc
  carries a typed word, or another command's entry matches, it suggests the
  topics and top-level namespaces, closest first.
- **FR7 — The topic list names the tree.** `astryx docs --json` MUST list each
  top-level namespace in `meta.namespaces`, so `data` stays the topic list, and
  every entry in it reads as a topic. The text view MUST show the namespaces first,
  under their own heading, because that is where the CLI's own docs start. A
  package whose docs did not load MUST be named, in `meta.notLoaded` and under
  its own heading in text, so its author knows why its docs are missing. A list
  read with a depth (FR6) MUST carry the tree below each namespace: each entry
  in `meta.namespaces` gains a `children` array of the docs one level below it,
  each shaped as a child of a namespace read (its route, name, package, kind,
  title, summary, and its experimental mark), with the `topic` and
  `description` every list entry carries, and its own `children` while the
  depth goes deeper. Where the depth stops on a doc that has docs below it,
  that row MUST carry their count, as a namespace read's child does. The text
  view MUST list those docs under the same Docs tree heading, each by the route
  that opens it, and MUST mark an experimental one as every other listing marks
  it. A list read without a depth carries none of this, so the reader who asks
  for the topics still gets the topics.
- **FR8 — Doctor proves the tree.** `astryx doctor` MUST warn when the tree has
  an error diagnostic, when a CLI typed doc whose group the tree reads has no
  route, and when a link between docs names no doc (`spec:AST-047` FR9). These
  checks warn, so a project that passed without them keeps passing. The progressive-disclosure check MUST hold each guide the tree
  places to the same size budget as every topic.
- **FR9 — The CLI places its own docs.** The CLI MUST ship the `cli`
  namespace with the `commands` and `api` namespaces under it, and the
  `authoring` namespace, the one home for integration authors. Every command
  doc MUST have a route under `cli/commands`, and every function, schema, and
  enum doc in the `cli/api` group a route under `cli/api/<kind>s`. The
  integration guides MUST live under `authoring`, one short guide per task,
  beside the field reference whose sections `astryx docs authoring <name>`
  reads, and no flat topic is named `cli-integrations` or `authoring`. An old
  `cli/integrations` route MUST stay unknown, and its not-found error MUST name
  the guide's new route under `authoring`. Under `spec:AST-017/FR45`, a CLI route or name MAY
  change like this when every reference changes with it: links name docs by
  identity (`spec:AST-047` FR9), and the graph walk fails on a reference
  left behind (`spec:AST-047` FR11, FR12).
- **FR10 — Search finds the smallest part that answers.** `astryx search` MUST
  index each section of each topic and placed guide, and each namespace and
  typed doc of the tree. A section result MUST carry `section`, and its command
  MUST read only that section. A tree result's command MUST read its route. A
  topic result's command MUST list the topic's sections when it has more than
  one. A typed doc MUST also match by its own name, and a doc part by each
  identifier it defines or names in code (`assertResponse`,
  `ERR_UNKNOWN_SECTION`). A namespace that sums up the docs beneath it MUST
  NOT answer a query word through its text when one of those docs answers it
  at least as strongly, so the doc that holds the rule is the hit
  (`spec:AST-083` FR1). A docs-only search (`--type doc`) MUST NOT need
  `@astryxdesign/core`, because `astryx docs` does not.
- **FR11 — Integrations join the tree.** A configured integration MAY ship
  namespace docs, and guides with `placement`, in its docs directory. The tree
  MUST read them beside the CLI's own, identify each node by the integration's
  provider id (FR1) and name its `package` by the integration's npm name, and
  hold them to FR2–FR8. A placed guide MUST NOT also `replaces` or `extends` a
  topic. A flat topic MAY name a placed guide by its route, or by a route it
  moved from, in `replaces` or `extends`; this claims no route, so the guide
  keeps its place and route, and a read of a moved route still fails as FR9
  states. A replacement MUST be read at that route as its own package's doc,
  and an extension's sections MUST merge onto the guide as they merge onto a
  topic; docs that name one guide by its old and its new route apply in
  configured order. An extension's section MAY set `before` or `after` to the
  key of a section of the doc it extends, and MUST be placed there, in
  authored order; with neither, or with a key that names no section, it MUST
  be added at the end, and neither field is read back. An extension MUST stay
  when a doc configured after it replaces the topic or guide it extends: it
  adds to whatever answers the name or route it extends, so the order
  integrations are configured in never decides whether its sections show. A
  topic or guide read in text MUST name, at its top, the sections each other
  package adds to it, one line per package
  (`sections from <package>: <section keys>`), and only when another package
  adds one; the JSON read already names each section's package. A replaced
  topic or guide MUST name the package it replaced as `replacedPackage`,
  beside `replaces`. A `replaces` or `extends` that names no topic and no
  guide, such as a namespace, changes nothing. An extension's section MAY
  replace a section of the doc it extends by an authored `id` that is that
  section's key, by its exact title, or by a title whose key is that section's
  `id`, and the last package configured wins it. It MUST NOT replace a section
  another package added unless one of the two carries an authored `id` that is
  the other's key or a title fragment of the other, so two packages that add
  sections of one title both keep them. When a section one package added holds
  the key that a section of another package, placed after it, derives from its
  title, the later section MUST be read by the key its provider id derives, a
  hyphen, and its title key, with a numeric suffix when that key is taken.
  When two providers claim one route, the CLI's own docs MUST keep it,
  including its flat topics' names and the generated topic levels, then integrations
  in configured order; between integrations a namespace keeps its route over a
  topic, and a name a topic answers to through `replaces` is that topic's route.
  The claim that loses MUST be a `duplicate_route` diagnostic filed against the
  provider that lost it, and the topic list, reads, and search MUST agree with
  the tree. `astryx doctor integration docs` MUST run the
  same tree and link checks on one integration's docs, so an author finds a
  broken placement or link before the package ships. It MUST fail on a tree
  error diagnostic filed against the package, since that hides a doc, and warn
  on a link that names no doc; `astryx doctor` keeps FR8's warnings. And
  `astryx integration add doc <name> --parent <namespace>` MUST write a guide
  placed in that namespace, found by its name, and the namespace doc when the
  package has none. A CLI release that does not read the docs tree can hide every doc topic of a
  package that ships a namespace doc or a placed guide, with nothing saying
  why, so such a package MUST declare a `@astryxdesign/cli` peer
  range that admits only CLIs that read it: `integration add doc --parent` MUST declare it,
  and `astryx integration verify` MUST fail without it. The same check
  covers a template that sets `replaces` (`spec:AST-035`), a doc section that
  sets `id`, and a theme, whose typed descriptor an older CLI rejects along
  with the package's doc topics; `integration add theme` declares the peer.
  A doc section that sets `before` or `after` needs the same range from the
  CLI that reads those fields; `integration verify` warns without it. A topic
  or placed guide whose text writes a doc token (`{@command …}`, `{@pm …}`,
  `{@pm-only …}`; an escaped `{@@…}` is not one) needs the range from the
  first CLI that renders tokens, since an older one shows them as written;
  `integration verify` warns without it (`doc_tokens_need_cli`). A swatch tag
  (FR17) needs the range from the first CLI that renders swatch tags, a later
  release, and `integration verify` reports that floor under the same code, so
  a package that writes both needs the later floor. Component
  docs, template docs and `agentDocs.append` lines get no such warning.
- **FR12 — Every doc has a named home.** Every flat topic, the CLI's and
  each integration's, MUST sit in the generated level for its category, in the
  order the topic list reads: `foundations` (Foundations) for a foundations
  topic, and `guides` (Guides) for any other. A level has no authored doc, so
  its `id` is `null`, and it lists its topics one level down with the command
  that opens each. A topic keeps its own name as its route, so no name
  changes; a read of it offers Up to its level and Previous and Next among its
  level's topics, as any tree node does. Placing a topic in a real section
  takes it out of its level. Every flat topic the CLI ships MUST declare the
  `guide` or `foundations` category, and the repository's tests MUST fail on
  one that does not.
- **FR13 — A flat topic becomes a namespace without breaking an unambiguous
  read.** A
  provider's flat topic MAY become a namespace of guides only when every rule
  below holds for the result:
  - The namespace takes the topic's name, so its route and `astryx docs <name>`
    are unchanged, and no flat topic keeps the name, so the name has one owner
    (FR4).
  - Every section of the topic lands in exactly one guide, with its title, its
    `id`, and the key a reader addresses it by unchanged; when regrouping would
    change a section's derived key, the section's `id` pins the old key. No
    section is dropped, merged into another, or copied into two guides. No
    guide below the namespace shares a key with one of the topic's own
    sections, so every section read that worked on the topic still names one
    guide (FR6). Guides placed below the namespace from elsewhere MAY share
    other keys with each other; a namespace read of such a key fails as FR6
    states and names those guides.
  - Each guide answers one task or one decision a reader brings, and its title
    and summary name it. A guide is not a fragment cut at a size, and each
    meets the size budget of FR8.
  - Every link, `{@link}` target, and token reference the provider's docs make
    to the topic still resolves: each names the namespace, or the guide that
    holds what it pointed at, and the graph walk fails on one left behind
    (`spec:AST-047` FR11). A token reference that names the namespace reads its
    guides as one topic, their sections in tree order.
  - A read in another language (`--dense`, `--zh`) of a guide, or of one of its
    sections, returns the text the topic's read in that language returned for
    each section the guide holds.
  - Each piece of content appears once: the topic list names the namespace in
    `meta.namespaces` and no topic in `data` by that name (FR7), search returns
    each section once, from the guide that holds it (FR10), and no flat topic
    keeps a copy of guide content for references or pages to read.
- **FR14 — The docsite shows a root namespace as one page.** The docsite MUST
  read the tree through the CLI's public docs API. A root namespace with a
  guide below it MUST be one page at the namespace's slug: the namespace's own
  content, then every guide below it in tree order, as the read
  `astryx docs <namespace> --depth all --detail full` returns it, except that
  each image shows as FR16 states and each swatch tag as FR17 states,
  because the docsite makes that read through `docs()` with `images: true`
  and `swatches: true`. A nested
  namespace's own content opens its guides on that page, and typed docs below
  the namespace open only in `astryx docs`. A topic that becomes a namespace (FR13) therefore keeps its
  address, its sidebar group, and its text. The slug of each guide and nested
  namespace below it (its route with `/` as `-`) MUST be a temporary redirect
  to where its text starts on the page. The docsite MAY give a nested
  namespace that it names a page of its own instead: one page at that
  namespace's slug, with its own content and every guide below it, which the
  root page leaves out. Its sidebar entry MUST sit under the root page's
  entry, and the slug of each guide below it MUST redirect into it. The
  docsite MAY instead show a nested namespace that it names on the page of a
  sibling nested namespace that has a page of its own. That page shows the
  sibling's content and guides first, then the named namespace's own content
  and every guide below it, in tree order and in full, as a root namespace
  page shows a nested namespace: the page drops no text that the named
  namespace's read returns, except a nested namespace below it that has a
  page of its own or that the docsite shows on another sibling's page, which
  that page leaves out, as the root page does. The docsite shows a named
  namespace this way only when that page would show some of its text. No two
  parts of the page share an anchor. The named namespace has no page and no
  sidebar entry of its own, and every other page leaves it out, so its text
  shows on one page only. Its slug MUST be a temporary redirect to where its
  text starts on that page, and the slug of each guide and nested namespace
  that page shows a temporary redirect to where its text starts. A root
  namespace whose slug is a
  package's page (`cli` is the CLI package's page) keeps one page per guide,
  at the guide's slug, and has no namespace page. A namespace page's sidebar
  group MUST be the namespace's own `category`; without one, `foundations`
  when every guide below it is a foundations doc, and `guide` otherwise. The
  docsite MAY name a sidebar parent page for any page: the page keeps its
  slug and its `category`, and its sidebar entry sits under the parent's
  entry, in the parent's group. Sidebar nesting is one level deep. A
  namespace with no guide below it, such as a generated topic level (FR12), has
  no page. The docsite build MUST fail when a slug is both a page and a
  redirect, or both a flat topic and a namespace page.
- **FR15 — A doc may also be a skill.** An integration's flat topic or
  placed guide MAY declare `skill: {name, description}`. `astryx docs skills`
  MUST list every skill the folder has (the project skill in a project, the
  computer-level skill, then each declared skill in load order), and
  `astryx docs skills/<name>` MUST print one, when no doc holds that route. A
  skill whose value is not an object with a string name and description,
  whose name is not lowercase words joined by hyphens, is longer than 64
  characters, is `astryx` or `astryx-project`, or repeats an earlier one, or
  whose description breaks a rule of an agent-docs block line (blank,
  surrounding space, control characters or line separators, marker text) or
  is longer than 1,024 code points, MUST be left out with a note naming why,
  and its doc and the package's other docs still load; `integration check`
  reports the note as `invalid_skill`, marked `next`. The agent-docs block
  MUST hold one line per kept skill under `INTEGRATIONS:`, ``- `<package>`
skill `<name>`: <description> Read it with `astryx docs skills/<name>`.``,
  and no line when no skill is kept. In each project skill place `init`
  writes (`spec:AST-081` FR7), a `--once` copy included, `init` MUST write
  each kept skill as `<folder>/<name>/SKILL.md` (the doc's text under skill
  frontmatter, under the managed-file rules: copies together or not at all,
  a person's file kept) and remove one it wrote for a skill that is no
  longer kept (no integration declares it, or it is left out), except while
  any integration's docs cannot be read, when no copy is removed; `init --remove`
  removes the integration skills with the project skill. `upgrade` reports
  each such file in `agentDocs.skills` with its `skill` and writes or
  removes it with `--apply`; `doctor`'s `skill-places` check names missing,
  stale, kept and leftover integration skill files and skills left out, in a
  project that keeps only the block too; and `discover` lists each package's
  `skills`.
- **FR16 — A section may show an image, and every read keeps what it says.**
  A section of a flat topic or placed guide that the CLI ships MAY show a
  picture in two ways, and in no other: an `image` block, which stands on
  its own in the section, and an item image, which belongs to one item of a
  `do` or `dont` list.
  - **Shape.** An image block is
    `{type: 'image', src, alt, caption?, darkSrc?}`. An item image is a `do`
    or `dont` list item written
    `{text, image: {src, alt, darkSrc?}}` in place of a string; the item's
    `text` is what the item says, as a string item does, and serves as the
    picture's caption, so an item image has none of its own. An image that
    adds nothing a reader needs beyond the text around it sets
    `decorative: true` in place of `alt`. `alt` is the picture's text
    alternative: what it shows that the reader needs, in one or two
    sentences, as plain text that every surface shows as written. `caption`
    is a line shown with the picture and holds the inline text prose holds:
    links, `{@link}` targets, and doc tokens, which resolve as they do in
    prose. `src` and `darkSrc` each name a file by its path below the
    docsite's docs image folder, `apps/docsite/public/docs-images/`, and the
    path's first segment is the `name` of the doc that holds the image, so a
    doc's images move and go with it. An image carries no size; the docsite
    reads it from the file.
  - **Files.** Each file is a still PNG, JPEG, or WebP image. A file whose
    name ends in `@2x` before its extension, or before an optional `.dark`
    marker and its extension (`chart@2x.dark.png`), holds two pixels per CSS
    pixel and has even pixel dimensions; any other file holds one. An
    image's size is its file's pixel size divided by that density. `darkSrc`
    MUST carry the same density marker and pixel size as `src`, so a mode
    change moves nothing.
  - **Validation.** The doc MUST fail to load, as a doc with any other
    invalid block does, with a diagnostic that names the section, the field,
    and the fix, when an image has no non-empty `alt` and no
    `decorative: true`, has both, has an `alt` holding a `{@link}` target or
    a doc token, has a `src` or `darkSrc` that is absolute, a URL, holds
    `..`, has a first segment that is not its doc's name, or ends in another extension,
    or sets any other field; when an item image sets `caption`; and when an
    item of an `ordered` or `unordered` list is anything but a string. The
    docsite build MUST fail when `src` or `darkSrc` names no file, when it
    cannot read a file's pixel size, when a file is animated, when an `@2x`
    file has an odd dimension, when `src` and `darkSrc` differ in density
    marker or pixel size, and when a file in the docs image folder is one no
    image names. That last check passes over a file whose name is exactly one
    the repository's root `.gitignore` lists, such as `.DS_Store`; every other
    file in the folder, dotfiles included, is checked.
  - **Where.** Only `sections[].content` holds an image block, and only an
    item of a `do` or `dont` list in it holds an item image. A table cell, a
    caption, a typed doc's `notes`, a component doc, and a namespace doc's
    `blocks` hold neither. A picture of one do or one don't is that item's
    image; a picture that shows several items at once is an image block
    placed before their lists.
  - **Included content.** A token reference includes every block of the
    section it names, so an image in that section, block or item, comes
    with it. The including read shows an included image as it shows its
    own: as text by default and as the image with `{images: true}`, its
    paths still naming the folder of the doc that holds it. The other
    blocks it includes read as they read in their own section. A `reference`
    block includes a typed doc, or another doc's title and summary, and
    neither holds an image.
  - **Authoring boundary.** The authoring types `@astryxdesign/cli/authoring`
    publishes, `ReferenceDoc`, `ReferenceSection`, and
    `ReferenceTranslationDoc`, and the field reference that projects them,
    hold neither form: a published list item stays a string. INV34's type
    check and INV35's `integration check` therefore hold an integration's
    docs to types without images. The loader accepts an image only in a doc
    the CLI ships, typed by a doc type internal to the CLI. An integration's
    doc MUST NOT author either form, and `astryx doctor integration docs`
    MUST fail on one it authors; an image its token reference includes from
    a CLI doc is the CLI's, and shows as included content does. FR16 limit:
    an integration's docs author no images.
  - **Languages.** A translation (`docsZh`, `docsDense`) MAY give an image
    block's index `{type: 'image', alt?, caption?}`, which replaces that
    text in that language's read. In a translation's `list` entry over a
    list that holds an item image, each item, by index, MAY be a string,
    which replaces the item's `text`, `{text, alt?}`, which also replaces
    its image's `alt`, or `null`; an item the entry leaves out or sets to
    `null` keeps the base item. `src`, `darkSrc`, and `decorative` always
    come from the base doc. The load MUST fail when a translation gives
    `alt` to a decorative image or to an item without an image, and it
    checks each image as the translated read shows it, so a translated
    `alt` that is blank or holds a `{@link}` target or a doc token fails
    as the base doc's would. An entry of another type at an image block's
    index changes nothing, as a mismatched entry at any block does. A read
    in a language without such an entry prints the base doc's text.
  - **Text and JSON reads.** A read MUST print an image block as its text: a
    line `Image: <alt>`, then its caption as its own line when it has one; a
    decorative image block prints only its caption, or nothing. It MUST
    print an item with an image as one string item: its `text`, then
    `(Image: <alt>)`, or its `text` alone when the image is decorative.
    `--json` and `docs()` MUST return image blocks as those lines in
    `prose` blocks, one per line, and items as those strings, and keep
    their published response types. `docs()` with `{images: true}` MUST
    return image blocks and item images instead, with `src` and `darkSrc`
    as site paths (`/docs-images/<doc name>/<file>`). Its published types
    MUST choose the response by overloads on the option: without it, or
    with `images: false`, the released response types; with `images: true`,
    that read's own response types, the topic, section, and docs-tree node
    responses whose sections, at any depth, may hold the image block and
    `do` and `dont` lists whose items may hold an image; and with a
    `boolean`, or a value that may be `undefined`, known only when the
    program runs, the union of the two. A
    program that does not ask for images sees no new member. The released
    signature is also the last overload, so `typeof docs`, and the
    `ReturnType` and `Parameters` read from it, keep the released types. A depth read (FR14) MUST pass the option to
    every guide below the node it reads, so a root or nested namespace page
    carries its guides' images. No CLI option asks for images. Search MUST
    index each `alt` and `caption` as the section's text, and FR8's size
    budget counts the text a read prints.
  - **Markdown images.** A Markdown image (`![alt](src)`) in a doc's text is
    not an image: CLI text reads, `--json`, and a `docs()` read print it as
    written, with no file and no check behind it, and the docsite's
    Markdown rendering of that text can show it. The CLI's own docs MUST
    hold none, and a test MUST fail on one.
  - **Docsite.** The docsite MUST read with `{images: true}` and show each
    image as an `<img>` with its `alt` (an empty `alt` for a decorative
    image), with `width` and `height` set to the image's size,
    `loading="lazy"`, and `decoding="async"`. It MUST show the image at that
    size, or at the width of the space that holds it when that is narrower,
    keeping its aspect ratio, and never larger. An image block with a
    caption MUST be a `<figure>` whose `<figcaption>` holds the caption. An
    item image MUST show below its item's text, in the same row of the
    guidance table as its Do or Don't label, so each picture stays with the
    item it shows. With `darkSrc`, the docsite MUST show `darkSrc` while the
    page is dark, by the site's resolved mode, a manual choice included over
    the system's, and `src` otherwise. Without `darkSrc`, both modes show
    the same pixels. FR16 limit: an image's pixels do not follow the theme;
    only `darkSrc` changes them with the mode.
  - **What an image may carry.** No fact a reader needs lives only in an
    image's pixels. Text a picture shows, such as code, a token name, a
    value, or a chart's numbers, that the reader needs to act on is also in
    the section as prose, an item's text, a code block, or a table, or in
    `alt`. FR16 limit: no check can tell whether `alt` describes its picture
    or whether a picture holds text that nothing else repeats; review
    decides both.

- **FR17 — A swatch tag shows a color token's value from the theme.** The
  text of a flat topic or placed guide MAY write a swatch tag,
  `{@swatch <token> <mode>}`, which stands for that token's color in that
  mode.
  - **Grammar.** A tag is `{@swatch`, one or more spaces, a token name, one
    or more spaces, a mode, optional spaces, and `}`. The token name is a
    custom property name that starts with `--color-` and holds only
    lowercase letters, digits, and hyphens after it. The mode is `light` or
    `dark`. Text that starts with `{@swatch` and is not a tag, because an
    argument is missing, an extra argument follows the mode, or no `}`
    closes it, is a malformed tag. `{@@swatch …}` shows as `{@swatch …}`,
    as `{@@…}` does for every doc token, and is not a tag.
  - **Where.** A tag MAY sit in the text of a `prose` block, a list item
    (the `text` of an item with an image included), a table cell, or an
    image block's caption, alone or beside other text, and one text MAY hold
    several tags. In a code span or a code block, and in a title, a
    description, a summary, or a heading, a tag is literal text: every read
    shows it as written, and no check reads it. An `alt` that holds a tag
    fails to load, as FR16 states for every doc token. A translation
    (`docsZh`, `docsDense`) MAY write tags where its base doc may, and they
    render as in the base doc.
  - **Value.** A tag's value is the token's color in that mode in the theme
    the docsite's token pages show: the neutral theme, or Core's default
    where the neutral theme sets none. `light-dark()` takes its side for the
    mode, a `var()` reference resolves through the same theme in the same
    mode, and `color-mix()` mixes as CSS Color Level 5 defines. The result is
    converted to sRGB; a channel outside the sRGB gamut is clipped to it,
    and each channel and the alpha are rounded to the nearest of 256 steps,
    halves up. The value is written in capitals as `#RRGGBB` when the
    rounded alpha is opaque, and as `#RRGGBBAA` otherwise. The doc holds no
    color value.
  - **Problem tags.** A tag is a problem tag when it is malformed, names a
    token the theme does not define, names a token that is not a color,
    names a mode other than `light` or `dark`, or names a token whose value
    in that mode does not resolve to one color: a `var()` reference to an
    undefined token, a cycle of references, `currentColor`, or a system
    color. Every read shows a problem tag as written.
  - **Severity.** For a doc the CLI ships, the repository's docs tests MUST
    fail on a problem tag, and the docsite build MUST fail on one. In a
    project, `astryx doctor` MUST warn on one, as FR8's doc checks warn. For
    an integration, `astryx doctor integration docs` MUST warn on one, as
    FR11's link check warns, and `integration check` reports it as a
    `doc_token` note, which fails strict runs on the schedule
    `architecture:cli-surface` DEC-12 sets for doc-syntax notes.
  - **Reads.** `astryx docs`, `docs()` in text and in `--json`, every
    language and every depth of a topic, a section, or a root or nested
    namespace, a token reference that includes the section, and search show
    each tag as its value, as they show every other rendered doc token.
    Search indexes the value, so a query for it finds the section.
    `docs()` with `{swatches: true}` returns each tag as written, for a
    surface that draws it, and passes the option to every guide and every
    included section a depth read or a token reference reaches. The option
    changes no response type, and `{images: true, swatches: true}` applies
    both. No CLI option asks for swatches.
  - **Docsite.** The docsite MUST read with `{swatches: true}` and show each
    tag as a swatch followed by its value as text, in the tag's mode whatever
    mode the reader views the page in, a manual choice included. The swatch
    is decorative and hidden from assistive technology; the value text
    carries the color, so it is the independent cue `design:non-text-contrast`
    DR3 names and MUST meet WCAG 2.2 1.4.3 against the background behind it
    in each mode. The swatch shows the color over the backdrop the docsite's
    color token tables draw their swatches on in the tag's mode, a fixed
    white in light and a near-black in dark, inside a 1px outline in
    `--color-border-gray` of the neutral theme in that mode, the border those
    tables draw around their swatches, so a swatch tag and a color token
    table show a token the same way, a translucent token included.
    In a forced-colors mode the swatch may not show; the value text stays.
  - **Integrations.** An integration's doc MAY write a tag. A topic or placed
    guide that writes one needs the CLI peer range FR11 states, since an
    older CLI shows the tag as written and its doctor reports it as an
    unknown token.
  - FR17 limit: a read shows a tag's value without naming its mode.

### Platform support

- Supported feature/engine floor: every supported CLI runtime.
- Unsupported behavior: an integration's docs author no images (FR16 limit),
  and a read shows a swatch tag's value without naming its mode (FR17 limit).
- Browser evidence: the docsite's page and redirect tests and a real-browser
  check of a redirect to text that sits in a tab, on a direct load, Back, and
  Forward (FR14), a
  real-browser check that each image block loads and keeps its text
  alternative in both modes (FR16), and a real-browser check of swatch tags
  of both modes on a page viewed in light, in dark, by manual choice, and in
  forced colors (FR17); the record makes no other browser-specific claim.

## Current-state impact

This record changes these surfaces:

- the CLI ships its namespace docs and the guides they place in
  `assets/docs/tree/`, each named after its doc; the flat topic list does not
  read that directory;
- the compiler builds the tree from those files and the CLI's typed docs, and
  `collectDocInputs` lists the tree files as a `tree` root;
- the four tree diagnostics (`invalid_namespace`, `invalid_placement`,
  `overlapping_adoption`, `duplicate_route`) join the compiler's codes;
- `astryx docs`, `docs()`, and `astryx doctor` read the tree as FR5–FR8 state,
  and a section read on a namespace resolves through its guides (FR6);
- `astryx search` finds sections and tree nodes, as FR10 states;
- an integration's namespace docs and placed guides join the tree, and
  `astryx doctor integration docs` checks them, as FR11 states;
- `cli-integrations` moves to `cli/integrations`, and every reference moves
  with it;
- the integration guides then move from `cli/integrations` to `authoring`,
  beside the field reference, and every reference moves with them; an old
  route's not-found error names its new one (FR9);
- every flat topic sits in the generated level for its category, Guides or
  Foundations, as FR12 states;
- a flat topic that becomes a namespace keeps its unambiguous reads inside
  its own package, as FR13 and FR6 state;
- the docsite reads the tree through `docs()`: each root namespace is one page
  and its guides' slugs redirect into it, and a nested namespace the docsite
  names may show on a sibling nested namespace's page (FR14); the `cli`
  namespace's guides keep their own pages, and `/docs/cli-integrations`, every
  `/docs/cli-integrations-…` guide slug, and `/docs/cli-writing-docs` redirect
  into `/docs/authoring`;
- a section of a doc the CLI ships can show images, as an image block or as
  the image of a do or don't item, which the docsite shows from
  `public/docs-images/` and every other read prints as text (FR16);
- a doc's text can write `{@swatch <token> <mode>}`: every read shows the
  token's value in that mode as text, and the docsite shows a swatch beside
  it (FR17).

`architecture:cli-surface` INV25 and INV26 carry this record into the code.

## Verification

| Contract      | Verification                                                                                                                                                                                                                                                                                                                                            | Representative states                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1, FR3, FR4 | Tree builder fixture tests                                                                                                                                                                                                                                                                                                                              | three authored levels; adoption with and without `groupBy`; reversed input order; order and title sort                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | A route that ignores the parent, a folder that implies a parent, or a tree that depends on input order                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| FR2           | Tree builder failure fixtures                                                                                                                                                                                                                                                                                                                           | no slot; unknown slot; a slot that refuses the kind; another package's parent; not a reference; two adopters; a cycle                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | A failed placement that falls back to adoption, or a failure without a diagnostic                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| FR5, FR6, FR7 | `docs()` dispatcher tests and CLI runs                                                                                                                                                                                                                                                                                                                  | `cli`, `cli/api`, one function, the placed guide and its sections, the old name, a typo route, a route in another spelling or word order, a text only a title or keyword carries; a section on a namespace that one guide, no guide, and two guides hold; the topic list read with and without a depth, and a guide one integration replaces                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | A namespace that inlines grandchildren, a lost section read, a section read that picks one of two guides, a wrong error code, a listed doc attributed to the package whose route it took, or an experimental doc listed unmarked                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| FR8           | Doctor tests                                                                                                                                                                                                                                                                                                                                            | this repo; a fixture tree with a broken placement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | A broken tree or an unplaced CLI doc that passes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| FR9           | Real-tree tests and the route inventory                                                                                                                                                                                                                                                                                                                 | every command, function, schema, and enum doc; every exported API function                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | A CLI typed doc without its route, or a route inventory row the tree contradicts                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| FR10          | Search tests and CLI runs                                                                                                                                                                                                                                                                                                                               | a guide section; a typed doc by its own name; an error code; a topic hit; no core installed                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | A section hit whose command reads the whole topic, or a docs-only search that needs core                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| FR11          | Integration tree tests; guide route target tests                                                                                                                                                                                                                                                                                                        | a namespace and two placed guides from a package whose provider id differs from its name; a broken link; a claim on the `cli` route; a flat topic that replaces or extends a CLI guide by its route, with `before` and `after`; an extension configured before a replacement of its topic or of its guide; a topic and a guide another package adds sections to                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | A node named by the package name, a broken link that passes either doctor, an integration that takes a CLI route, a replaced guide or added section that names the wrong package, or a section out of place, an extension a later replacement drops, or an added section the top of the read does not name                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| FR12          | `docs()` tests, the graph walk, and search tests                                                                                                                                                                                                                                                                                                        | the level and its children in list order; a topic's Up, Previous, and Next; a flat topic hit's parent; an integration's flat topic                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | A flat topic without a home, a topic whose name changes, or a level that lists a placed guide                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| FR13          | Split tests over the topic before and after, the graph walk, and search tests                                                                                                                                                                                                                                                                           | each old section key read through the namespace; a link and a token reference to the old topic; a `--dense` read; the topic list and a search for one section                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | A dropped, merged, or copied section; a changed title or `id`; a reference left on the old identity; a name listed twice; a section found twice                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| FR14          | Docsite page-generation and route-resolution tests; a real-browser docsite check                                                                                                                                                                                                                                                                        | a split namespace; a nested namespace; a nested namespace with its own page; a nested namespace shown on a sibling nested namespace's page, one whose guide's section title repeats a title on the sibling's page, one with a nested namespace below it that has a page of its own, one with a nested namespace below it shown on another sibling's page, one below a namespace that has a page of its own, and one with no content of its own whose every guide sits in such a namespace; the slug of a nested namespace below a shown one; a redirect to text that sits in a tab, loaded directly and reached by Back and Forward (`spec:AST-033` FR8); a page with a named sidebar parent in another group; a package-page namespace; a namespace with a `category`, and one whose guides are all foundations docs; a generated topic level                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | An old address that stops resolving or lands in a sidebar group other than its own or its named parent's, a permanent guide redirect, a guide page on a non-package namespace, a nested page its root page also holds, a guide of a namespace shown on a sibling's page that the page leaves out, shows out of tree order, or shows with content that differs from its read, two parts of a page that share an anchor, a guide with two pages or two redirect targets, a namespace shown on a sibling's page with none of its text there, a slug of that namespace, of its guides, or of a nested namespace below it that lands anywhere but where its own text starts, a tab target that a direct load, Back, or Forward does not restore, that namespace keeping a page or a sidebar entry of its own, or a slug that is both a page and a redirect                                                                                                                                       |
| FR15          | Skill discovery, `docs skills` and init `--to skills` tests                                                                                                                                                                                                                                                                                             | a valid skill on a topic and on a guide; each broken rule; a repeated name across two packages; `docs skills/<name>` for each kind of skill                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | A broken skill that is written or fails its doc, a repeated name that wins, or a skill `docs skills` does not list                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| FR16          | Doc-load fixtures; `docs()` JSON tests apart from text-read tests; a type test of the `images` overload; namespace depth-read tests; a doc-text test over the CLI's own docs; an integration doctor test; docsite generation tests; a real-browser docsite check                                                                                        | a valid image block; one with a caption holding a `{@link}`; a `do` and a `dont` item with an image, beside string items; an object item in an `ordered` list; an item image with a `caption`; a decorative one; one with `darkSrc`; an `@2x` pair; each rejected shape, an `alt` with a token included; a `docsZh` and a `docsDense` entry at an image block's index and for an item with an image, a partial list entry mixing strings, objects, and `null`, a translated `alt` for a decorative image, a blank or token translated `alt`, and a language with none; an integration doc that authors an image; an integration doc whose token reference includes a CLI section holding images; a token reference to a section holding an image block and an item image, read by default and with `{images: true}`; the response type with `images` omitted, `false`, `true`, a `boolean` variable, and one that may be `undefined`; the `ReturnType` and `Parameters` of `typeof docs`; a text read, `--json`, a default `docs()` read and an `{images: true}` read of a topic, a section, and a root and a nested namespace at depth; a search for words only `alt` holds; a Markdown image in a CLI doc; a missing, unreadable, animated, odd-sized `@2x`, or unnamed file; a `.DS_Store` and an unlisted dotfile beside the images; a mixed-density or mismatched `darkSrc`; a page with a known number of images in light, dark, and a system mode the manual choice overrides | An image without `alt` that loads, an image block in a default JSON read or its type, a `typeof docs` type other than the released one, a text read that drops `alt` or an item's image text, an object item in a default read or its type, a docsite item image outside its item's row, a depth read without its guides' images, a translation that changes `src`, an image an integration authors that passes, an integration's included CLI image that fails doctor or reads differently from the CLI's own, a Markdown image in a CLI doc that passes, a bad file that builds, a listed name that fails the build, an unlisted dotfile that builds, a docsite image with no `width` or `alt` or whose file does not load (`naturalWidth` 0), or a page that shows the image for the other mode                                                                                                                                                                                          |
| FR17          | Doc-syntax and doc-load tests; `docs()` text, `--json`, `{swatches: true}` and `{images: true, swatches: true}` read tests; search tests; doctor, `doctor integration docs`, `integration check` and `integration verify` tests; docsite render and generation tests; a real-browser docsite check that computes the value text's contrast in each mode | a tag alone in a cell; two tags and text in one cell; a tag in prose, in a list item, in an item with an image, and in a caption; a tag in a code span, a code block, a title, a description, a summary, and a heading; a tag in `alt`; an escaped `{@@swatch …}`; a tag with no argument, one argument, three arguments, extra spaces, and no closing brace; a hex token, a `light-dark()` token, a `var()` token, a `color-mix()` token with a translucent result, a translucent token, a pale token such as `--color-data-gray-1` or `--color-data-yellow-1`, and an out-of-gamut token, in each mode, against a table of expected values computed apart from the CLI; an undefined token, a non-color token, a reference cycle, and a bad mode; a text read, `--json`, a `--zh` and a `--dense` read, and a default and a `{swatches: true}` `docs()` read of a topic, a section, and a root and a nested namespace at depth; a token reference to a section holding a tag; a search for a tag's value; a project with a problem tag; an integration doc with a valid and a problem tag, with a peer range that admits only CLIs from the release that ships FR17 and with one that admits older CLIs; a page viewed in light, dark, a manual choice over the system's, and forced colors; a translucent token drawn by a tag and by a color token table in each mode; the value text's contrast against its background in each mode                                             | A read that shows a tag or a value from the doc's text, a value from Core's default where the neutral theme sets one, the other mode's value, a value that differs from the expected table, a lowercase or shortened hex, an opaque value written with alpha, a tag rendered inside a literal context, a depth read or token reference that drops `swatches: true`, a search that misses the value, a problem tag that builds or passes the repository's docs tests, a project doctor that fails instead of warning, an integration check that fails without `--next` in the release that ships FR17, a verify that does not warn on an older range, a swatch an assistive technology reads, a swatch with no outline, a swatch whose backdrop differs from the color token tables' backdrop in the tag's mode, a swatch with a backdrop or outline from the reader's mode, a swatch that follows the reader's mode instead of the tag's, or value text below WCAG 2.2 1.4.3 in either mode |

## Decision log

### DEC-1 — The docsite follows the tree only as far as FR14 states

**Reference:** `spec:AST-046/DEC-1`
**Decider:** `josephfarina`, `2026-09-22`

The compiler, the CLI reader, and Doctor read the whole tree. The docsite
reads it only as far as FR14 states, so every docsite address keeps
resolving while the CLI's docs change shape beneath it. The CLI's own docs,
which one team owns, carry every rule the tree states for every provider.

### DEC-2 — A CLI typed doc's `namespace` is its adoption group

**Reference:** `spec:AST-046/DEC-2`
**Decider:** `josephfarina`, `2026-09-24`

Every CLI typed doc already declares the `namespace` that reads it, and Doctor
already enforces it. The tree adopts by that group, so a new command or
function appears in the tree with no other edit.

Rejected: a second field for the tree, and a list of children in each namespace.
Both repeat what the doc already says and drift from it.

### DEC-3 — Rename, and move every reference with it

**Reference:** `spec:AST-046/DEC-3`
**Decider:** `josephfarina`, `2026-09-28`

`cli-integrations` becomes `cli/integrations`, with no alias. A CLI name or
route may change when every reference changes with it: links name docs by
identity, so they follow the doc, and the graph walk fails on any reference
left behind. An alias would keep a second name for one doc.

Rejected: keeping `cli-integrations` as an alias, and removing it before typed
links and the graph walk could prove no reference was left.

### DEC-4 — Integrations join the tree on the CLI's terms

**Reference:** `spec:AST-046/DEC-4`
**Decider:** `josephfarina`, `2026-09-28`

The tree, its moves, and its checks work the same for every provider. An
integration's namespace docs and placed guides join the same tree as the
CLI's, under the same checks, so its authors find a broken placement or link
with the tools the CLI's own docs use.

Rejected: a separate path for integration namespaces, which would leave
their docs without the tree's checks.

### DEC-5 — A split keeps the topic's name and its unambiguous reads

**Reference:** `spec:AST-046/DEC-5`
**Decider:** `josephfarina`, `2026-10-08`

A long topic gets short guides without a breaking change. The `docs` command's
response schemas are a contract (`spec:AST-017/FR45`), and a split moves no
content, so it keeps the topic's unambiguous released reads working inside its
own package, even where FR45 would let a route stop resolving. The one
deliberate exception is a title fragment that matches sections in two guides,
which asks instead of guessing (DEC-6); references from other packages are an
open question (OQ2). The namespace takes the topic's name, so its
route and every command that opens it stay the same;
sections keep their titles and ids, so section reads and links keep resolving;
each piece of content appears once, so a reader never weighs two copies. A
guide is shaped by the task or decision it answers, which is what search and a
reader's next step look for.

Rejected: keeping the flat topic beside the namespace, as an alias or a data
copy; the name has two owners and lists and search show the content twice.

### DEC-6 — A section read on a namespace resolves through its guides

**Reference:** `spec:AST-046/DEC-6`
**Decider:** `josephfarina`, `2026-10-08`

A released `astryx docs <topic> <section>` command keeps working after its
topic becomes a namespace when its section is unambiguous: its exact key, or a
title fragment that only one guide's read matches. Each guide's own read
decides between that guide's sections, as a topic's read does. Any other case fails with the error an unknown section already
gives, naming the guides, so the reader is one step from the answer.

Rejected: failing every section argument on a namespace; it breaks released
section reads of each split topic.
Rejected: the first match in tree order; it picks a guide silently when two
match.

### DEC-7 — The docsite shows a root namespace as one page

**Reference:** `spec:AST-046/DEC-7`
**Decider:** `josephfarina`, `2026-10-08`

A person reading the docsite keeps one full page per topic, at the same address
and in the same sidebar group, however the CLI splits it; an agent reads the
guides one at a time. Guide addresses redirect temporarily, so a later site
version can give guides their own pages without breaking a saved link. A
namespace whose slug is a package's page keeps one page per guide, because that
slug already belongs to the package.

Rejected: one docsite page per guide; it moves each split topic's address and
thins its page.

### DEC-8 — Authoring owns integration authoring, and every doc has a named home

**Reference:** `spec:AST-046/DEC-8`
**Decider:** `josephfarina`, `2026-10-21`

Maintainer decision: everything an integration author reads lives under one
top-level home, `authoring`, which holds the integration guides and the field
reference. No doc sits in a catch-all:
a flat topic's home is named for what it is, Guides or Foundations, after the
docsite's sidebar groups. Routes move with every reference, as DEC-3 allows,
and topic names do not change.

Rejected: keeping the integration guides under `cli` beside a separate
reference, which gave authors two top-level homes; and a generated level a
reader sees as "Unorganized".

### DEC-9 — An image's pixels live with the docsite, and its text travels with the doc

**Reference:** `spec:AST-046/DEC-9`
**Decider:** `marie-lucas`, `2026-12-10`

Only the docsite shows pixels; every other reader of the CLI's docs reads text.
So the image files sit in the docsite's own static folder, beside the blog's
images, and the doc carries what every reader needs: the file's path, its text
alternative, and its caption. The docsite reads each file's size at build, so
no doc repeats a size that could drift from its file. Because no integration
ships the docsite's folder, images are the CLI's own: the authoring
types integrations write against stay without it, and no integration author
is offered an image their docs cannot author.

Rejected: shipping image files in the CLI's package, because no CLI read shows
them and every install would carry them.
Rejected: SVG files, because an SVG's size depends on its `viewBox` and units,
and its text is neither checked nor translated with the doc.

### DEC-10 — A read returns an image as text unless the caller asks for it

**Reference:** `spec:AST-046/DEC-10`
**Decider:** `marie-lucas`, `2026-12-10`

Programs that read the docs switch over the stable `ReferenceContentBlock`
union and read a list's items as strings, and a new member or a new item shape
would stop them compiling. A default read therefore lowers an image block to
`prose` blocks, as a read inlines a `reference` block, and an item with an
image to one string. Only a caller that passes `{images: true}`, such as the
docsite, receives the image block and the `{text, image}` item, and that read
has its own published response types, so only a program that asks for images
is typed to receive one, and a program whose choice is known only when it runs
is typed to receive either. A terminal reader gets the description, which is what
it can use. An item carries its own picture, so on the docsite each do and each
don't keeps its picture in its own row.

Rejected: adding `image` to `ReferenceContentBlock` or an object item to the
published list type, because every reader of the union or of string items
breaks.
Rejected: an image block placed after each one-item list, because the
picture's tie to its item would rest on adjacency a renderer has to infer.

### DEC-11 — Every image states its text alternative, or says it has none

**Reference:** `spec:AST-046/DEC-11`
**Decider:** `marie-lucas`, `2026-12-10`

An agent and a screen reader know a picture only by its `alt`, so a doc cannot
load with an image that has none. An image that adds nothing beyond its
surrounding text says so with `decorative: true`, which a reviewer can see and
question.

Rejected: an empty `alt` for a decorative image, because it reads the same as
a forgotten one.

### DEC-12 — A color token's value is an inline doc token, read from the theme

**Reference:** `spec:AST-046/DEC-12`
**Decider:** `marie-lucas`, `2026-12-11`

A doc that names a color token shows the token's color where it names it, in
any table cell or sentence, beside the words that explain it. The value comes
from the theme the token pages show, so a token's new value reaches every doc
that names it without an edit, and no page shows a stale color. A tag names
one mode, so a doc can show light and dark values side by side. Every read
renders the tag as text, as it renders every doc token, so an agent reads the
same value a person sees. Problem tags take the severity every other doc check
has on each surface, so a project or package that passes today keeps passing.
The swatch sits on the backdrop the docsite's color token tables draw their
swatches on in its mode, a fixed white or near-black, so every color swatch in
the docs has one look: a translucent token shows over the same backdrop in a
doc as in the token tables. The backdrop belongs to the tag's mode,
because a translucent value drawn on the reader's page would show another
mode's result. A 1px outline in the border the token tables draw around their
swatches marks its edge, as it does on the token pages. The outline is faint,
about 1.5:1 against the backdrop in light mode and 1.1:1 in dark, so a pale
color's swatch can be hard to see; the swatch is decorative, and the value text
beside it carries the color as `design:non-text-contrast` DR3 allows.

Rejected: a rule that adds light and dark columns to a marked table.
Rejected: hex values written in the doc.
Rejected: a picture of each swatch.
Rejected: an outline with no backdrop; a translucent value would then show
over the reader's page instead of its own mode's.
Rejected: the neutral theme's page color in the tag's mode as the backdrop; a
translucent token would then look different in a doc than in the token tables.
Rejected: an outline in `--color-border-control`; that role is for the edges of
form controls (`architecture:theme-tokens`, the `--color-border-control`
guidance).

### DEC-13 — A nested namespace can show on a sibling's page

**Reference:** `spec:AST-046/DEC-13`
**Decider:** `marie-lucas`, `2026-12-14`

A docsite reader finds a reference on the same page as the guidance that uses
it, while an agent still reads each guide at its own route. The named
namespace keeps its place in the tree and its CLI routes; on the docsite each
of its slugs redirects temporarily to the start of its own text, so a saved
link keeps resolving. The page shows each guide it holds in full, so the
docsite drops none of the text the doc has.

Rejected: moving the guides into the sibling namespace; that changes their CLI
routes and every reference to them for a docsite layout.

## Open questions

- **OQ2 — What another provider's doc reads when it links to, extends, or
  replaces a topic that becomes a namespace.** (`human-api`) FR13 moves every
  reference inside the topic's own provider; a reference in another package
  cannot move with it.
