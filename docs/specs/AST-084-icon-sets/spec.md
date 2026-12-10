---
schema_version: 4
template_version: 2
kind: system-spec
id: spec:AST-084
authority: current
archive_reason: null
superseded_by: null
approved_by: josephfarina
approved_at: 2026-10-20
phase: accepted
owners: [josephfarina]
affects_architecture: [architecture:cli-surface]
affects_families: []
affects_contributing: [contributing:cli-conventions]
affects_consumer_docs: [cli/experimental]
verified_by:
  [
    packages/cli/api/icon/use/use-variant.test.mjs,
    packages/cli/api/icon/look-theme-maps.test.mjs,
    packages/cli/foundation/discovery/template-icons-variant.test.mjs,
    packages/cli/foundation/integrations/icon-features.test.mjs,
    packages/cli/api/search/search.icons.test.mjs,
    packages/cli/foundation/discovery/icon-definition-replaces.test.mjs,
    packages/cli/foundation/agent-docs/agent-docs.test.mjs,
    packages/cli/foundation/discovery/template-placeholders.test.mjs,
    packages/cli/clients/cli/lib/unknown-command.test.mjs,
  ]
---

# Icon set integrations system spec

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/cli/foundation/discovery/icon-set-theme-maps.mjs",
    "packages/cli/foundation/integrations/icon-features.mjs",
    "packages/cli/assets/icons/installed-icon-set.doc.mjs"
  ]
}
```

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, or research in the record; see docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

## Intent

An icon set is an experimental integration item: icon components a package
exports, plus one data file that says which icon draws each icon definition.
Astryx ships icon definitions, one typed doc file per thing an icon can stand
for (`close`, `delete`, `rocket`). A set registers its icons against them, and
may add definitions of its own. With a set installed:

- an agent or engineer finds an icon by meaning with
  `astryx experimental icon <words>` and gets the exact import line;
- a template copied into a project that opts in with `experimental.iconSet`
  uses the set's icons for the definitions the template declares, in the
  one look (variant) the project picks with `experimental.iconVariant`; and
- a theme points the shared semantic icon names at the set's artwork, in
  that look.

The CLI encodes no icon library: the author, or the author's agent, picks each
icon, and the CLI verifies it, writes the files, and checks the set. The one
exception is the template icon table (FR21): it names the library icon that
draws each meaning a bundled template imports.

## Non-goals

- Choose a variant at render time; that belongs to the Icon component
  contract.
- Declare sizes in the data file: icon size is CSS, and the artwork scales
  with its box.
- Grow the shared `IconName` set: the built-in definitions are exactly its
  values.
- Make each icon its own discoverable item: the set is the item.
- Edit, redraw, or bundle artwork: every icon is a component the package
  exports.
- Equivalent internal implementations remain valid when they satisfy this
  contract.

## Requirements

### Experimental placement

- **FR0 — Every icon-set surface is experimental and isolated.** Under
  `spec:AST-017/FR21`–FR27:
  - the commands are `astryx experimental icon` and its subcommands, under the
    `experimental` command group; no stable command gains an icon-set
    subcommand or option value, and the one icon-set kind on a stable command
    is discover's `icon-set`: a set a project could add is listed in every
    project, marked experimental, under the named exception of
    `spec:AST-017/FR27`, and the rest is read only where icon features are on
    (FR17, DEC-8);
  - `astryx experimental` is a top-level command group admitted here under
    `spec:AST-042/FR4`. It answers one question: where does a CLI control live
    while it may still change in a patch release? No existing command can hold
    such controls, because `spec:AST-017/FR27` keeps experimental controls off
    every stable command and its output; extending `help` or any stable family
    would change that command. Its one job is to group experimental
    commands. It performs no operation itself, so `spec:AST-042/FR1` names no
    function for it; each command under it names its own. It has no result of
    its own: each command under it returns data, a typed JSON response that
    agents and tools act on, while the reasons behind experimental features
    are prose in their docs under `cli/experimental`;
  - configuration is `experimental.iconSet` in `astryx.config`, the project's
    main set and backups, `experimental.iconVariant` beside it, the look its icons draw,
    and `experimental.iconSets` in the integration manifest;
  - the guides and schemas live under `cli/experimental` (the guide, the
    `icon-set-files` reference of the descriptor, data file, and definition
    schemas, which the stable field reference never lists, and the
    `icon-definitions` namespace); the reference docs of the experimental
    commands and API functions live with every other command and function
    reference (`cli/api/functions/...` and the command docs), listed only in
    the `astryx docs cli` listing, the same exception this requirement makes
    for help; every one of these docs carries `stability: 'experimental'`, and
    API functions and authoring types carry `@experimental`; and
  - every change ships as an `[experimental]` patch Changeset. Promotion to
    stable needs the owner's approval and a `[feat]` Changeset
    (`spec:AST-017/FR23`).

  Icon features are on in a project that loads an installed package that
  declares `experimental.iconSets`, or that sets `experimental.iconSet`, and
  off in every other project (DEC-13). The package being authored in the
  current folder is not installed there, so its own sets turn nothing on. One function in the CLI,
  `iconFeatureGate`, decides it, and every icon surface outside
  `astryx experimental icon` reads it: discover, Doctor and its
  `doctor integration` subcommands, `astryx docs icons`, `astryx search`
  for its icons block (FR11), and the answer to an unknown command. Template
  copies read sets only where it is on, and follow one only with
  `experimental.iconSet` (FR9). One constant, `ICON_FEATURES_RELEASED`, is
  off; on, it turns icon features on in every project, which is the
  promotion above. Where icon features are on and the project has one set,
  `astryx docs icons` has one section, marked experimental and named as
  added by the package that ships that set, that says how to find its icons
  with `astryx experimental icon <words>`; search never returns that
  section.
  Where icon features are on, the agent docs block that `astryx init` and
  `astryx upgrade` write carries one more line, right under its runner line:
  "Need an icon? Run `astryx experimental icon <what it means>` and paste the
  import it prints, instead of copying one from a template or other code."
  Where they are off, the block has no such line. The answer to an unknown
  top-level word `icon` or `icons` names `astryx docs icons`; where icon
  features are on, it also names `astryx experimental icon`: with the words
  to look for that follow it (a first word that only asks to look or list
  is left out), with `--list` when the words ask only for the list, as the
  help of the subcommand that the first word to look for names, and as its
  help otherwise.

  With no such package loaded and no `experimental.iconSet`, help (apart from
  the marked `experimental` group line), `astryx manifest` (apart from that group: its command, and its
  `responseTypes` and `jsonSupported` entries), the `astryx docs cli`
  listings (apart from the marked `experimental` namespace and the
  experimental command and function references), `astryx template`, `astryx discover`, and Doctor,
  its `doctor integration` subcommands for an installed package included,
  give the output they give without this feature, and so do
  `integration check` and `verify` for a package that declares no
  `experimental.iconSets`, with five differences. Two come
  from the manifest key `experimental`, which a CLI without this feature
  does not know. With a package that declares `experimental.iconSets` installed, that CLI
  warns about the key in Doctor's `integration-issues` check and in
  `doctor integration validate <package>`, and in text mode every command
  that prints the integration-issue nudge (`component`,
  `discover`, `search`, `template`, `theme list`, `theme add`, `theme remove`,
  `theme use`, `theme eject`, and `upgrade`) prints "Warning: <package> has 1
  integration issue(s)" to stderr; this CLI does neither. The other two
  apply to a package whose templates declare `icons`, with or without
  `experimental.iconSets`. The third is the `template_icon_undeclared` note
  (FR10): `integration check` lists it, marked `next`, and a CLI without
  this feature does not. The fourth is the `templateIcons` not-checked list
  (FR10): `integration check` lists each template import the check does not
  judge, and its not-checked count is higher by that number; a CLI without
  this feature has neither. The note and the list fail nothing under
  `--strict`.
  The fifth is discover's list of icon sets a project could add (FR17); a
  catalog that lists no `icon-set` item gives the output it gives without
  this feature. Where icon features are off, discover refuses
  `--type icon-set`. Where they are on, `icon-set` is a discover kind
  (FR17). `astryx search` reads icon sets only for an icon ask where icon
  features are on (FR11), returns no experimental doc other than the
  shareable-page guides `spec:AST-017/FR27` names, and counts an icon set
  a saved discover copy lists for its discover line only where they are on
  (`spec:AST-051/FR13`).
  Where icon features are off, no stable doc names an experimental route, an
  icon set, or an icon definition, and a stable docs
  node's previous and next links skip experimental neighbors; the one stable
  addition is the field reference's `stability` field (FR18), which a search
  for "experimental" finds.

### What a set declares

- **FR1 — One manifest root.** The manifest MAY set `experimental.iconSets`,
  a relative directory. Each lower-kebab directory under it is one set, named
  by the directory; the manifest never lists sets or icons
  (`spec:AST-039/FR11`).
- **FR2 — One typed descriptor.** Each set directory holds `<name>.doc.mjs`, a
  default-exported `IconSetDoc` (`type: 'icon-set'`, `name` equal to the
  directory, `displayName`, `description`, `maintained`, and `license`, an
  SPDX expression for the artwork).
- **FR3 — One data file, read by every icon surface.** Each set directory
  holds `<name>.icons.json` (`schemaVersion: 1`):
  - `module`: the import specifier every export is read from, the package's
    name or one of its `exports` subpaths;
  - `icons`: each with a unique lower-kebab `id`, an `export`, at least one
    search word in `words`, optional `variants` (each a declared variant and
    the export that draws it, at most one export per variant),
    and optional `matches`, reviewed equivalents in other installed sets with
    a confidence of `exact`, `strong`, or `likely`;
  - `map`: icon definition name to icon `id`; one icon MAY draw several
    definitions;
  - optional `variants`, the lower-kebab variant names the set declares, and
    `default.variant`, the one each icon's own `export` draws. A variant is a
    named look the set supplies (for example outline or filled); size comes
    from CSS, and a project picks one look by its name (FR8);
  - optional `source` (the upstream library and version), `exclude` (library
    exports that are not icons, FR13), `generated` (FR13), `adapter` (FR13),
    and `themeMap` (FR12).

  A data file that fails this shape, repeats an `id`, maps a name that is
  neither an Astryx definition nor one of the set's own (nor a name one of
  those replaced, FR4), maps to a missing
  icon, or names a variant the set does not declare is invalid, and the set
  is withdrawn from every surface.

- **FR4 — Icon definitions are typed doc files in folders.** An
  `IconDefinitionDoc` (`type: 'icon-definition'`) has a camelCase `name`, a
  one-sentence `description`, `words`, and `builtIn: true` exactly for an
  `IconName`. Astryx ships one file per definition in the CLI's definitions
  folder; a set adds its own in `<set>/definitions/<name>.doc.mjs`. The doc
  compiler reads every file in a folder; there is no index. A set's own
  definition needs no change to Astryx and maps only within that set;
  proposing it for every set is a pull request that copies its file into the
  CLI's folder. When names collide, Astryx's wins. The experimental
  `icon-definitions` namespace lists Astryx's definitions and, where icon
  features are on, each installed set's own. A definition may name a
  camelCase `group`: the family of related definitions it belongs to
  (`notifications` for `notification`, `notificationActive`, and
  `notificationOff`). A set's own definition may join an Astryx group or name
  its own. Every Astryx group has two or more members. A group is information
  only: no ranking reads it. A definition's docs page names its group and the
  group's other members, each with the route that opens it.
  A definition may also declare
  `replaces`, the name of an older definition it takes the place of, within
  its own folder. The old name is then not a definition, and it answers with
  the definition that replaced it, through every later replacement, the way
  a replaced docs topic's name answers with its replacement (one shared alias
  chain). A replaced definition's file may stay, so the old names it carries
  keep answering. One name has one successor, a built-in definition is never
  replaced, a set's own definition never replaces an Astryx definition's
  name, and every chain ends at a current definition. A set whose folder
  breaks one of these is invalid; in Astryx's own folder the definitions
  that break one are reported and the others read. `experimental icon
--definitions` gives a definition that declares one its `replaces`, and its
  docs page names it in a Replaces row. A set's `map` key that names a replaced definition
  maps its successor (an entry the map has for the successor wins), and the
  next `experimental icon map` write stores the successor's name, listing
  each renamed key as `replacedKeys`; a template's `icons` value and a
  definition named to `map` or `add` resolve the same way.
- **FR5 — The directory is the boundary.** Discovery reads the descriptor,
  data file, and definitions statically, never runs the icon module, and
  rejects a path that escapes the package (`spec:AST-039/FR5`, FR6).

### Finding and choosing

- **FR6 — `astryx experimental icon <words>` ranks icons by meaning.** It
  answers `icon.search`, each match with its `set`, `id`, `package`, `module`,
  `export`, `import` line, `words`, `definitions`, `variants`, `reason`, and
  `score`, and `relatives` when the groups (FR4) of the definitions it draws
  have other members: each such definition, Astryx's and its set's own, as
  `{definition, description}` (the text answer names at most four, under the
  first match only). The score is 100 for a definition the set maps to the icon, 90 or 80 for an
  exact name or own-word match (the reading most of the searched icons use
  leads), 60 when the query starts one of its words, 40 for a partial match
  (three letters or more inside a word), 20 for a word match (below). A word's
  plural or singular is an
  exact match (`stars` for `star`); a word that only starts with the query
  (`start`) answers only when nothing matches a whole word, and a partial
  match only when nothing scores 60 or more. A query is scored as typed
  first; only when nothing answers it with a whole word are the words that
  only phrase it (`go`, `the`, `icon`) left out of a query of several words,
  so `go home` asks for `home` and `arrow up to line` still names
  `arrow-up-to-line`. At that step the query is also read with each word
  written as an export name split into its words (`SearchIcon` asks for
  `search`), and the reading whose best match scores higher answers, the
  word as typed on a tie (`PaperClip` still finds `paperclip`). Only for this
  command's own search answer and `astryx search`'s icons block (FR11), when
  no reading answers a query of several
  words, every icon that carries one or more of its words, as typed or split
  from an export name, is a word match:
  the word, or its plural or singular, is one of the icon's id parts, a part
  of one of its words, or a part of a word of a definition it draws. Word
  matches keep set order first, as every equal score does (FR8); within a
  set they rank by the summed weight of the words they carry, where a word
  weighs the natural log of (the number of searched icons + 1) over (the
  number that carry it + 1), so a word no icon carries counts for nothing,
  and the words that spell out the whole name of a definition the set's
  `map` names the icon for count twice. The words after the query's last
  `icon` or `icons` that spell out the name of a component of the project's
  Core, one word or several (`popover`, `code block`), the last plural or
  not, say where the icon goes, so they count only to break a tie, when a
  word that names something stands before that `icon` and no `of` or `for`
  follows it (`information icon popover links` ranks by `information`); a
  word also written before that `icon` keeps its full weight. Then word
  matches rank by fewer id parts that no query word names, then by `id`.
  Suggestions for a missing `<set>/<id>` (FR7) and
  the definitions that fit an icon (FR13) never include word matches. An
  icon also answers to
  the name and words of every definition it draws, and to the name of a
  definition one of those replaced (FR4) as to its successor's name, with a
  reason naming both. Equal scores are ordered by
  set order (FR8), so the project's set leads; then, within a set, an exact
  name match on the whole id, then on its plural or singular, before one on
  an id part, and an exact own-word
  match by its tag position; then an icon whose id the query names in
  full (each id word, or its plural or singular, is a query word); then by
  `id`. `--set` keeps one set and `--limit`
  caps the list; `--set` with `--all-icons` and no words lists every icon of
  that set (`icon.setIcons`), and `--definitions` lists every Astryx
  definition (`icon.definitions`), each with its `group` when it names one
  and `templates`, the number of
  bundled templates whose `icons` or placeholder imports (FR21) name it
  (FR9). When a set is known (the
  one `--set` names, else the project's main set, else the only set of the
  icon-set package the command runs in), the answer names it as `set` and
  each definition has `mapped`, whether that set's `map` names it, and, when
  it does not, `fallback`: the definition's fallback (FR23) that the set maps,
  which the text output marks `drawn as <fallback>`. With a
  project look (FR8), a match from a set in the list names that look's
  `module`, `export`, and `import`, or, when its icon lacks the look, keeps
  its own and names both looks as `look`. A match whose set's `map` names it
  for a definition also has `meaningImport`: its export, in the look it
  draws, imported as the definition's name in PascalCase ending in `Icon`,
  as a set names its exports (`import {TrashIcon as DeleteIcon} from '…'`;
  no alias when the export has that name), so app code names the meaning
  and keeps that name when another set draws it. Of several definitions,
  the one the query ranks first names it, then a built-in one, then the
  first by name. With no set installed, the answer says so (`reason`),
  names the Astryx definitions that match (`definitions`), built-in ones
  first, each with its `group` and `relatives` as a match has them, and
  says how to get a set (`next`). With no set, a matching definition that
  Core does not draw also lists the built-in it falls back to (FR23),
  unless a definition with no built-in to fall back to ranks above it: that
  built-in takes the better of its own place and the definition's place
  when the query also matches it, and otherwise comes after the built-ins
  that match.
  `astryx search` with no `--type` answers an icon ask the same way: where
  icon features are on and one word of the query as typed is `icon`, `icons`, a
  set's name, or an icon export name (`SearchIcon`), and is not a component
  or hook name (`Icon`, `IconButton`), and the word is not a feature of a
  component or template search answers (FR11), the matches that answer
  follow `results` as a trailing `icons` section, `{matchCount, results}`, of
  at most 3 (fewer when `--limit` is smaller), each with its `set`, `id`,
  `import` line and command (FR11).
- **FR7 — One icon and the installed sets.** `<set>/<id>` answers
  `icon.detail` with every variant's import line; `--list` answers `icon.list`
  with each set's coverage of built-in, Astryx, and its own definitions, the
  project's icon-set state, and each withdrawn set. A set is named by its name
  or `<package>/<set>`; a name two packages ship needs the qualified form.
  With no set installed, `--list` and a command that names a set say so and
  how to get one.
- **FR8 — The project's main set and backups.** `experimental.iconSet` names
  the project's main set (`"<set>"` or `"<package>/<set>"`), or lists the main
  set first and then backup sets in order (`["<main>", "<backup>", ...]`; a
  string is a one-entry list), and opts the project in. `astryx experimental
icon use <main> [--backup <set>]...` writes it: with no `--backup` it writes
  the string, and with backups the list, in the order given. Every set it
  names must be installed and named once; its receipt (`icon.use`) adds
  `backups`, the installed sets the list leaves out (`unlisted`), and the
  command that adds them (`next`). That command, and Doctor's, names every
  set one way: by its name when no other installed set has it, else as
  `<package>/<set>`. Within `astryx experimental icon`, a
  project without the key treats its only installed set as its set; with two
  or more installed and none chosen, `--list` and the refusal of a `use` with
  no set name the command `astryx experimental icon use <main> --backup
<set>`. `--list` adds the project's `order` and each set's `role` (`main`,
  `backup`, or none) and `rank`, and each backup's status. A name two
  installed packages ship names no set. Lookups put the main set first, then
  its backups in list order, then the integration load order. Only the main
  set's theme map feeds the theme (FR12).

  `experimental.iconVariant` names the look every icon of the project draws:
  one of the variants the main set declares. It needs `experimental.iconSet`,
  and a config that sets it alone is refused. Each set in the list draws its
  variant of that name, or its default look when it declares none.
  `astryx experimental icon use <main> [--backup <set>]... --variant
<variant>` writes it in the same write as `experimental.iconSet`, and
  refuses, before it writes, a variant the main set does not declare
  (`ERR_INVALID_ARGUMENT`, naming the main set's variants, each with the
  command that picks it); `use` without `--variant` removes it. The receipt
  adds `variant`, the value written or null, and `previousVariant`, the value
  it replaced, and with a variant, `looks` (each set in the list with the look
  it draws) and `themeMap` (the main set's theme map for that look, FR12, and
  its module). `--list` adds the project's `variant`, null when it names
  none, and, when it names one, each set's `look`: the look it draws, null for
  a set the list leaves out or one with a single look.

### Templates and themes

- **FR9 — Templates declare definitions.** A template or block descriptor
  declares, in `icons`, the definition each imported icon draws (`{TrashIcon:
'delete'}`), keyed by the name a named import reads (`{Trash as TrashIcon}`
  is `Trash`) or by a default import's local name. In a project with a set
  (FR8, named by `experimental.iconSet`), `astryx template` (printed or
  copied) rewrites each
  declared icon, and each icon another installed set ships, to the icon of
  the first set in the project's list that has one for it: the icon that
  names it in an `exact` or `strong` match, else the icon that set's `map`
  names for the definition. One icon never mixes sets, and the list order
  decides between two sets that both have it. An import from the library a
  set in the list wraps (the package its data names as `source`, or a
  subpath of it) is an icon the project chose: when the main set wraps it,
  the icon keeps its import as written, unless the project names a variant;
  then it maps to the main set's icon for its definition, so it draws that
  look. When the main set maps no icon for that definition, the main set's
  icon that re-exports the same library export takes its place in that look
  (`by: 'variant'`), if it draws that look; otherwise the icon keeps its
  import. When another set in the list wraps it and no set in the list has an icon for its
  definition, it keeps its import too. When no set in the list has an icon for a declared definition,
  and no set in the list wraps its library, the template's import of that icon is
  removed and the file declares a local placeholder component once, above
  its first statement that is not an import: `MissingIcon`, or `MissingIcon2`
  and up when the file already uses that name (FR19). Each reference to the
  icon renders the placeholder, with a comment that names the definition
  (`MissingIcon /* missing icon: cut */`). The copied file imports nothing
  new and keeps no import from a library that no set in the list has or wraps. Every reference uses the mapped export,
  under an alias when the name is taken; a mapped default import becomes the
  set's named import aliased to its local name. Nothing is guessed from names,
  and a `likely` match is only suggested. One key covers a name imported from
  two modules (outline and solid `TrashIcon`); each keeps its variant when its
  module belongs to an installed set and the chosen set's icon has that
  variant, and otherwise draws the chosen set's default look; a missing look
  never moves an icon to a backup. When the project names a variant (FR8),
  every mapped icon asks for that variant instead of the look its source
  draws, and an icon the template imports from a set in the list, in another
  look, moves to that icon's export for the variant when the icon has one. A mapped or placeholder icon's elements lose the
  library's sizing props (`size`, `strokeWidth`, `absoluteStrokeWidth`): size
  comes from CSS (FR14). Comments on a rewritten import line are kept.
- **FR10 — The template reports every icon.** The result, and the copy
  receipt, gain `icons`: the set state, the list `order` when the project
  lists backups, the project's `variant` when it names one, each icon
  `mapped` (source, target with the set used, the rule: `match`,
  `definition`, or `variant` for an icon moved to the project's look within
  its set; the sizing props `dropped`; and `variant: {asked, used}` when the
  chosen set's icon lacks the look asked for), a `placeholder` (source, the placeholder's local name,
  its `definitions`, and `fixes`: `astryx experimental icon map <definition>
<icon> --set <main>` and `astryx experimental icon use <main> --backup
<set>`), or `kept` (with why, and a `likely` suggestion when one exists),
  and `sets`, each set the mapped icons come from with its license. With a
  set, every declared key is mapped, a placeholder, or kept: a key bound only
  by a namespace import, a type-only import, a re-export, or an import from
  an Astryx package, a set in the list, or the library a set in the list
  wraps, or by no import at all (`module` null), is kept with the reason, and so is an icon that draws no definition
  and has no match; a side-effect import binds nothing. Text output prints a
  line per placeholder that names the definition and both fixes. Printed
  source keeps the report on stderr. Without `experimental.iconSet` there is
  no `icons` field and no rewrite, except that placeholder imports become
  library imports (FR22). `integration check` notes each key a template's
  source never imports (`template_icon_not_imported`), never counted or
  failing, under `--strict` or `--next`. In a package whose templates declare
  `icons`, it notes each icon a template imports but does not declare
  (`template_icon_undeclared`): an import from a module some template in
  the package declares an icon from, which the template renders as a JSX
  element with no children and no icon-choosing prop (`<Scissors />`) or
  passes as a value (`icon={Scissors}`, `[Scissors]`, `{icon: Scissors}`).
  Any other import from that module, such as a type, a function the
  template calls, or a provider with children, is listed as not checked
  (not rendered as an icon), because a declared key makes `astryx template`
  swap it for an icon. An import from another package whose name ends in
  `Icon` matches by name only and is listed as not checked, and a generic
  renderer (a bare `Icon`, or one every use gives an icon prop) is listed as
  not checked. The note is marked `next` (`architecture:cli-surface` DEC-11):
  it fails `--strict --next`, and `--strict` does not fail on it. A package
  whose templates declare no `icons` gets no such note. A bundled Core
  template imports every icon as a placeholder (FR21), never from an icon
  library, and declares no `icons`. Two different icons in one bundled
  template never draw the same definition: a set draws one icon for each
  definition, so they would draw the same icon.
- **FR11 — Search stays stable.** `astryx search` has no icon domain and no
  `--type icon`, and returns no experimental doc other than the
  shareable-page guides `spec:AST-017/FR27` names, with or without the opt-in.
  Its `results` and `matchCount` never hold an icon. It reads icon sets only
  where icon features are on and the query asks for an icon (FR6), and then
  appends at most three icons in its own `icons` block. An `icon` or `icons`
  that comes right after `with`, with only `a`, `an` or `the` between, and is
  not followed by `of` or `for`, names a feature: when search's results hold
  a component or a template, that word asks for no icon (`card with an icon`
  asks for a card; `card with an icon of a star` asks for an icon). Promotion
  decides every other stable listing of icons.
- **FR12 — The theme map.** A set exports the map `themeMap` names: one entry
  per built-in definition in `map`, each its icon's artwork, so a theme sets
  `icons: themeIcons`. Each entry is sized to the theme's icon box by CSS
  (`style` width and height `1em`) as well as by attributes, so an icon whose
  component writes its own size attributes still draws at the box's size.
  When `themeMap` is `themeIcons` in a set with a generated module, the
  module also exports, for each declared variant other than the default that
  an icon draws, `themeIcons<Variant>` (the variant in PascalCase, as a
  variant's export takes it: `themeIconsFilled`): the same keys, each the
  icon's export for that variant, or its own export when it has none. A theme
  whose project picks that look sets `icons: themeIconsFilled`.

### Authoring

- **FR13 — The CLI writes the set, one verified icon at a time.** Every
  icon command refuses, with `ERR_INVALID_OPTION` and before it writes a
  file, two options it would not both honor: a listing (`--list`,
  `--definitions`, `--all-icons`) with a query, another listing, or an
  option it ignores; a `<set>/<id>` query with `--set` or `--limit`;
  `add --all` with an export name, `--definition`, `--new-definition`,
  `--description`, `--words`, `--default`, or `--id`; `add --definition`
  with `--new-definition`; `add --description` or `--words` without
  `--new-definition`; `map --pairs` with a definition, an icon, or
  `--remove`, and `map --remove` with an icon; and `new-set --exclude`
  without `--from` or `--default-variant` without `--variants`. Every
  command reads modules statically, and its writes are all or nothing: when
  it fails, every file is as it was and the error has a stable code
  (`ERR_WRITE_FAILED` for a write that fails). It writes only the set's own
  files, the manifest root, and the set's root and manifest in an existing
  package.json `files` (architecture:cli-surface INV16); every other change
  the package needs, it names as the exact text to add:
  - `experimental icon new-set <name>` writes the descriptor, an empty data
    file, the generated module (`generated`) with its declaration file and an
    empty theme map, and the manifest root. `--adapter ./<path>#<export>`
    writes the data file's `adapter`; the file must exist in the package
    (`ERR_NOT_FOUND`), and a value of another form is `ERR_INVALID_ARGUMENT`.
    A set with icons takes another adapter only with `--from`
    (`ERR_INVALID_OPTION`). The first `--from` into a set with no icons
    creates them: its receipt has no `refreshed`, and its text says the set
    is created (or would be, in a dry run). `--from <module>` wraps every
    component the module exports, and every data export through the set's
    `adapter`, as `<Name>Icon` exports, filling `map` only where a definition's
    name is an icon's whole `id`, and lists those entries for review. For an
    unmapped definition it returns, never writes, up to three suggestions,
    in this order: an icon whose `id` is the definition's name spelled with or
    without hyphens or with a plural `s` (`light-bulb` for `lightbulb`,
    `languages` for `language`); an icon whose library gives it the
    definition's name as another name; icons whose `id` starts with the
    definition's name as written and whose other words are its words or
    only size, shape, or number it, most of its words first; an icon whose
    `id` is one of its words; an icon whose library gives it one of its
    words as another name; the other icons whose `id` starts with the
    definition's name (`delete-left`, `unlock-pattern`); then two-word ids
    whose first word is a one-word word exactly and whose second word only
    sizes, shapes, or numbers it (`grid-2x2`, `plus-circle`; never
    `card-sim` or `fast-forward`). For the words, a word that another
    Astryx definition also has as its name or a word (`store`, a word of
    `save` and of `shoppingBag`) comes after the words only this definition
    has. A plural
    joins only its own singular, never a longer id (`users` is not
    `user-plus`), and no other ending is taken off (`drafting` is not
    `draft`). Never an icon `map` already uses, one whose `id` is another
    definition's name, a negated form (`lock-open`, `bell-off`), or the
    opposite direction (`ellipsis-vertical` for `moreHorizontal`).
    A library whose export names end in look words (a style, a size, a
    weight: `XOutline24WGHT500Icon`), read from its trailing words that a few
    values fill on nearly every export and that are numbered or include a
    style word, never a direction word (`ArrowUp` and `ArrowDown` are two
    glyphs), gives one icon per glyph, named
    without them (`x`, `XIcon`), in the look the default variant names, else
    the library's usual default (`outline`, `regular`), else the middle of a
    numbered series; the receipt names the looks it found and how many
    exports draw the icons. Reading a module of a thousand exports or more,
    here, on a refresh, and in `add`, prints its progress on stderr in text
    mode, naming the module as given.
    Ids keep a dimension as one word (`Squares2X2Icon` is `squares-2x2`)
    and split a one-letter word from a digit (`CalendarX2` is
    `calendar-x-2`); a shared library prefix is left out of ids and names;
    an icon exported under several names is recorded once, its other names
    as words; `…Provider` and `…Context` components
    are never icons; and `--exclude` adds exports that are not icons to the
    data file's `exclude`, which every refresh honors. An icon whose id
    would start with a digit once the shared prefix comes off keeps the
    prefix (`fa0` is id `fa-0`, exported as `Fa0Icon`), and an id that
    starts with a digit with no prefix to keep is refused with
    `ERR_INVALID_ARGUMENT`. From an installed
    package it records `source` (the library and version), copies the
    library's license notices into the set, and takes the library's license
    for the descriptor; when the library ships none and the set and package
    have none, the receipt names the NOTICE file to add under
    `licenseNoticeMissing`, and nothing is written. Its receipt names, as the exact text to add, the
    entry change that makes the generated module public (an `export *` line
    for an entry file in the package, relative to it; for a package with no
    entry, `index.js`, `index.d.ts`, and their package.json `main`, `types`,
    and `exports`; for a built or CommonJS entry, the line for the source it
    is built from, never the built file), the `react` and optional
    `@types/react` and `@astryxdesign/cli` peers it does not declare, and a
    `typecheck` script running `integration check --strict` when it has
    none. When the package's own package.json sets `"private": true` (the
    field npm reads to refuse a publish), the receipt names none of these
    publishing notes (peers, the script, the strict check's TypeScript, the
    placeholder description), and its notes end with the
    `experimental icon use <set>` step. No other signal, such as the
    package's folder or how it is installed, changes the notes; every other
    package gets them as above. `--variants` and `--default-variant` declare `variants` and
    `default`; `--display-name` and `--description` fill the descriptor.
    Without `--from`, over an existing set, those four options update it in
    place and leave its icons, `map`, and generated module as they are; a
    variant an icon has must stay declared, a set with icons keeps its
    default variant (in a library of looks the refusal names the `--from`
    run that moves it), and the receipt carries `updated`. A set whose
    icons' export names name no looks keeps its default variant on a
    refresh too, since its icons keep their exports; the refusal names the
    `add --variant <name> --from <module> --all --set <set>` run that adds the look. Over an existing set, `--variants` without
    `--default-variant` keeps the set's default variant while it stays
    declared; in a library of looks, it takes the look the icons' exports
    draw, which `--variants` must list. Run again with `--from`, it
    refreshes the icons that module supplies (those the generated
    module re-exports or adapts from it) and keeps `map` entries whose icon
    exists; every other icon (the author's `./` artwork, another library's)
    is kept with its `map` entries and variants, a library icon whose `id`
    or export one of those has is left out and named, and each icon the
    module no longer exports, or that `exclude` now names, is removed and
    named for that reason, with the `map` entries that named it. An existing
    icon is known by the library export its generated module re-exports, then
    by its own export, then by its `id`; one matched this way keeps its export
    unchanged, its `map` entries, and every other field, and an `id` the
    current rule spells differently from the same library name is reported
    under `renamed`
    (`add --variant <name> --all` meets an icon the same way). A refresh
    from a package root also refreshes an icon the generated module reads
    from a file of that package, and each such variant of an icon it
    refreshes, when the root exports the same icon: an export that resolves
    to the same file and binding, or an export of the same name when the
    file export does not resolve. It moves to the root import, keeps its
    id, export, and other fields, and the icon is reported under `moved`.
    It is matched only through that root export, and a root icon with its
    id or export is left out. An export stays on its file, and the receipt
    says so, when another export of the set already reads that root export
    or an earlier move takes it. Every export the refresh does not write
    again stays in the generated module. A refresh
    copies the library's license notices the set lacks, and the run that
    first records `source` takes the library's license for the descriptor
    when its `license` is still the one `new-set` wrote (the package's own,
    or `UNLICENSED`); a `license` the author changed is kept, and the
    receipt names both. Later runs keep the descriptor's `license`. The
    package's own `license` is never written. In a library of looks, a look
    the set already wraps keeps its icon and `id`, so a set wrapped one look
    at a time loses and renames nothing, and a new glyph comes in once; a
    new `--default-variant` moves each glyph's own icon to the look it
    names, and the icon keeps its `id` and export. A new
    `--default-variant` that is none of the library's look words is
    refused, the look words named, and nothing is written.
  - `experimental icon add <Export> --from <module>` verifies the export,
    lists the definitions that fit it, and with `--definition` or
    `--new-definition` adds it and maps it; `--variant <name>` adds it as
    that declared variant of an existing icon, and names a variant the set
    does not declare with the command that declares it, which names the
    set's default variant. Each command it
    lists names the set with `--set` and repeats `--default` and `--id` as
    passed, so it runs as printed. A new definition is named in camelCase or kebab-case and written
    in camelCase. From a library of looks it names the icon by its glyph;
    when the set already exports that glyph's name for another export of the
    library, the export keeps its look words in its id and name, or takes
    its name from `--id`, and when its first look word that differs from
    the wrapped export's is a declared variant other than the default, the
    listing adds the command that adds it as that icon's variant. With
    `--variant <name> --all` and no export, it adds that variant in one
    write for every icon from that module's package whose `id` an export of
    the module has (in a library of looks, the glyph's look of that name),
    and for every icon from another package whose library export the module
    exports under the same name and kind (a library that ships each look as
    its own package). Once one icon of another package matches this way,
    the other icons of that package are matched as icons of the module's
    package, and each one the module has no export for is listed as
    missing: the JSON lists every one, and the text names the first ten and
    how many more. Any other icon from another module is left alone and not
    listed as missing, and a glyph drawn in no look of that name, or whose
    own export is that look, is listed as missing. For a `./`
    file outside package.json `files`, it names the `files` array that
    publishes it.
  - `experimental icon map <definition> <icon>` writes one `map` entry,
    `--remove` removes one, and `--pairs` writes many in one checked write;
    here and in `add --definition` a definition may be named by its kebab
    id. `map` names an icon only by its `id`, its export name in any case,
    or another name its library exports it as (a word it carries that is
    not a part of its `id`); a part of an `id` alone (`glass` for
    `magnifying-glass`) is refused with the icons that carry it;
    `new-definition` writes one of the set's own definitions; `use <set>`
    writes `experimental.iconSet`.
  - After it writes, `new-set` (with or without `--from`), `add` with an
    export name, and `map` (also with `--pairs`) answer `templateMeanings`
    (`{unmapped}`): each definition the bundled templates use (FR9) that the
    set's `map` does not name, leaving out one whose fallback (FR23) it maps,
    as `{definition, templates}`, most templates
    first, then by name; empty when it maps them all. A dry run answers
    none. When the list is not empty, the text receipt ends with one line
    that names how many there are, the first eight with their template
    counts, and the `map` command with `--set`.
  - The generated module re-exports each library component, or wraps a data
    export with the adapter, and rewrites its declaration file and theme map
    with every change. It and its declaration file are read statement by
    statement however a formatter left them, with or without semicolons,
    so a formatted module is
    rewritten and checked like the one the CLI wrote.
- **FR14 — The export contract.** Every icon and variant is a named
  `<Name>Icon` export of the package's public entry: a React component, or an
  adapter call, that takes SVG props, draws with `currentColor`, and fills its
  box. The module, name, and component shape are checked statically; color and
  size are documented with a render test authors can copy.

### Checks and catalogs

- **FR15 — `integration check` proves the set matches the package.** For each
  set it reports, without running the package:

  | Code                              | Severity | When                                                                               |
  | --------------------------------- | -------- | ---------------------------------------------------------------------------------- |
  | `invalid_icon_set`                | error    | the descriptor, data file, or a definition file is invalid                         |
  | `icon_builtin_definition_missing` | error    | a built-in definition is not in `map`                                              |
  | `icon_definition_unused`          | warning  | a definition the set declares is not in `map`                                      |
  | `icon_definition_shadowed`        | warning  | a definition the set declares has an Astryx definition's name                      |
  | `icon_definition_replaced`        | warning  | a `map` key names a replaced definition; the message names the key to rename       |
  | `icon_module_not_public`          | error    | an icon is read from outside the package's public entry                            |
  | `icon_export_name`                | warning  | an export is not named `<Name>Icon`                                                |
  | `icon_not_component`              | error    | an export is a literal, not a component or adapter call                            |
  | `icon_export_missing`             | error    | an export, the generated module, the adapter, or a look's theme map does not exist |
  | `icon_module_invalid`             | error    | the set's module, a file it re-exports, or the generated module does not parse     |
  | `icon_generated_types_mismatch`   | error    | the generated declaration file is missing or stale                                 |
  | `icon_theme_map_mismatch`         | error    | the theme map or a look's theme map disagrees with the built-in entries of `map`   |
  | `icon_source_version_drift`       | warning  | the data names another upstream version than the package depends on                |
  | `icon_license_notice_missing`     | warning  | a set with an upstream ships no license notice                                     |

  A definition finding names the definition's description and words and the
  `icon map` command, with `--set`, that fixes it, and suggests icons by the rule `new-set`
  uses (FR13), never from part of a word. When the package's entry exports
  neither the set's theme map nor any of its icons, one `icon_export_missing`
  names the same entry change the `new-set` receipt names (FR13), in place of
  a finding per icon: for a built entry, the source it is built from, never
  the built file. A CommonJS entry the reader cannot read is listed as not
  checked instead. Each look's theme map (FR12) is held to `map` as the theme
  map is, each entry against the icon's export for that variant, or its own
  export when it has none. When the generated module lacks one, the
  `icon_theme_map_mismatch` finding names the `experimental icon add --variant
<variant> --from <module> --all --set <set>` run that writes it, `<module>`
  being where most of that look's exports come from; when the module has it
  and the package's entry does not export it, `icon_export_missing` says so. Errors fail the check; warnings fail under `--strict`.
  Re-exports are followed through relative files and installed packages for
  these checks only, and an export fails only when the reader proves it
  absent. Neither of these is an issue, never counted and
  never failing, even under `--strict` or `--next`, in the validate result's
  additive
  field `iconSets` (each `{set, unmappedDefinitions, suggestions,
unchecked}`): the optional Astryx definitions a set leaves unmapped, printed
  as "Unmapped icon meanings (optional)"; and what a check cannot judge,
  each `{icon}`, `{adapter}`, or `{entry}` with its `reason`, printed under
  "Not checked" (`architecture:cli-surface` INV35, DEC-7): an icon export
  whose module is a package `exports` target not built yet; an icon or adapter
  export the reader cannot prove either way (behind a re-export it cannot
  follow, bound to a default or namespace import, or imported from a package
  that does not resolve); and a theme map or theme-map entry the reader cannot
  read. An export a module the reader fully reads lacks is still
  `icon_export_missing`. Each set's entry also has `templateMeanings`, the
  same list the authoring receipts answer (FR13), printed one line per set
  under "Template icon meanings not mapped"; it is never counted and never
  fails a check, even under `--strict` or `--next`.

- **FR16 — Older CLIs.** Published CLI 0.7.3 refuses `stability` on page and
  block templates, namespace docs, and theme descriptors, and refuses a
  template's `icons`, dropping the descriptor. No integration descriptor this
  feature writes sets `stability` there. For the package being authored, the
  validate result's additive field `olderCliNotes` (each `{file, kind, field,
message}`) names each template or namespace doc that sets `stability`, and
  each template that declares `icons`, while the package's CLI peer range
  admits a release before 0.7.4; a note is never counted and never fails a
  check (DEC-9). A CLI before 0.7.4 also refuses an astryx.config that sets
  `experimental.iconSet` ("Unrecognized key"), so commands that load the
  project configuration, such as `doctor` and `discover`, fail in that
  project, a CLI before 0.7.12 refuses `experimental.iconSet` written as
  a list, and a CLI before 0.7.16 refuses an astryx.config that sets
  `experimental.iconVariant`. `experimental icon use` adds `warning` to its receipt, printed as a
  `[warn]` line, when the project declares an `@astryxdesign/cli` range (in
  any dependency field) that admits a release that refuses the value it
  wrote; a project that declares no
  range, or a `workspace:`, `file:`, or `link:` one, gets none. A CLI reads a
  set's data file strictly: a key it does not know withdraws the set, naming
  the key (FR17). `exclude` is read only by a CLI whose data-file reference
  lists it, and `new-set` writes it only when `--exclude` is given; a set
  without it is read by every CLI that has `astryx experimental icon`.
- **FR17 — Doctor and discover read installed sets only where icon features
  are on.**
  In a project that sets `experimental.iconSet`, each set the list names is
  one of: valid
  (`selected`), not installed (`missing`), shipped by two packages under that
  name (`ambiguous`), or installed but withdrawn (`withdrawn`: invalid, or
  its module does not resolve, with that reason). Doctor's `icon-sets` check
  fails when the list names a set, main or backup, that is not valid, saying
  which and why; fails when `experimental.iconVariant` names a variant the
  main set does not declare, naming its variants and the `use` command that
  picks one (or, for a main set with one look, the `use` command that
  removes it); and fails when more than one set is installed and the list
  leaves one out, with the `use` command that adds it. With no list, it
  passes and names the installed sets and whether one is the project's set.
  It warns when another
  installed set is withdrawn, and when an installed set's `map` keys a
  replaced definition (FR4), naming the set, the key, and its successor. Its pass message names the project's look.
  Doctor's `icon-placeholders` check runs only where icon features are on
  and a main set is decided (named by `experimental.iconSet`, or the only
  installed set); with no main set there is no check and no scan. It reads
  the project's own source (not dependencies or build output) as syntax trees
  for the FR19 declaration in the exact shape the CLI writes, under any
  name, and for its uses; a commented-out or quoted copy never counts. It
  warns while any use remains, naming each file and the definitions its
  uses' comments record, with both fixes, and passes when none remain.
  Doctor's `icon-imports` check runs on the same projects and reads the same
  source for imports that do not match the list: an import from an installed set, or from the library a set
  wraps (read through the set's generated module), draws the definitions that
  set's `map` names; the check warns when that set is not in the list, or
  when a set earlier in the list draws one of those definitions, naming each
  file and import with that earlier set's icon (FR9's rule), or saying that
  no set in the list has the meaning; an import from the main set or the
  library it wraps always matches. A named re-export reads like an import.
  It fails for an import of an npm package name that does not resolve from
  the file, that no `compilerOptions.paths` or `baseUrl` maps, and that the
  project's package.json does not declare, when every name it imports
  follows the icon export contract (`<Name>Icon`); a type-only, default, or
  namespace import never counts. That rule needs no main set: it holds when
  the set the list names is not installed. It passes when no such import
  remains. The template `icons` report and
  `experimental icon --list` carry the same status and reason, and
  `experimental icon` with `--set` (with words or `--all-icons`) or
  `<set>/<id>`, `experimental icon use`, and `discover <package>/<set>` name a
  withdrawn set as withdrawn, with its reason, rather than as not installed,
  each with `ERR_NOT_FOUND`; `add`, `map`, and `new-definition` name a
  withdrawn set in the package being authored the same way. `astryx discover` reads `icon-set` as
  a kind: `--type icon-set`, catalog entries with `iconCount`, `license` and
  `definitions`, and `discover <package>/<set>`; a withdrawn set is not
  listed. Where icon features are off, Doctor has no such check and reports
  no icon-set issue and no placeholder check, `doctor integration` checks an
  installed package's icon sets only where they are on (the package being
  authored, read by `doctor integration validate`
  with no package, `integration check`, and `verify`, is always checked).
  Discover lists the icon sets a project could add in every project, so an
  app can compare them before it picks one: a catalog package's `icon-set`
  items show in its Available entry's `iconSets`, in a search, and on the
  item page, whose text comes from the catalog entry (`title`, `summary`,
  `license`, `iconCount`). Each is marked experimental: `[experimental]` in
  text, and in JSON `experimental: true` on a search match and the set page,
  and `experimentalFields: ['iconSets']` on a package entry (the list and
  the package page). When the entry lists `definitions`, the page's text
  says how many of the icon definitions the CLI ships the set maps, of how
  many, as `definitions: N/M`, the count `experimental icon --list` reports
  as `coverage.astryx`; its JSON carries no count. The page for a set the
  project does not have gives the project's install command and then
  `astryx experimental icon use <package>/<set>`. Where icon features are
  off, discover lists no installed set, answers no `discover <package>/<set>`
  for an installed package, refuses `--type icon-set`, and shows no set's
  `definitions`. `iconCount`, `license`, and `definitions` belong to
  `icon-set` items alone; discover ignores them on any other kind. Where
  icon features are off, a catalog whose icon-set items do not validate is
  read with the kind and its fields unknown, so a malformed icon-set item
  never fails a source (`spec:AST-051/FR7`).

### Placeholder and previews

- **FR19 — The local placeholder.** The placeholder that FR9 writes is a
  function component in the copied file, typed by the props of an `<svg>`.
  It draws a dashed square, `1em` wide and high, in `currentColor`, so it
  sizes like the text around it, and CSS or `Icon` sizes it like any icon
  component. It is decorative (`aria-hidden`) unless a use gives it
  `aria-label` or `aria-labelledby`, which makes it `role="img"`; a prop the
  use passes wins. It has no custom data attributes. No package exports it,
  so no Astryx package, route, or dependency changes (DEC-10).
- **FR20 — Docs site previews.** The docs site's build setting
  `DOCSITE_ICON_SET`, experimental, names a main set and optional backups,
  separated by commas. Set, a build-time loader runs each template and block
  preview source through the FR9 rewrite with the sets installed in the docs
  site; a main set that is not usable fails the build. The rewritten imports
  resolve from the docs site, where the sets are installed, and the build
  cache keys on the setting, so a changed setting rebuilds the previews.
  Unset, no loader is added and previews keep their templates' icons.

- **FR21 — Template icon placeholders.** A bundled template source
  imports each icon by meaning from `@astryxdesign/template-icons`: each export
  is `<Meaning>Icon`, the definition's name in PascalCase (`delete` →
  `DeleteIcon`). The import path names the variant: the package root draws 24
  outline, and `/24/solid`, `/20/solid`, `/16/solid` and `/lucide` draw the
  others. One table, `assets/icons/template-icons.json` in the CLI, names the
  library icon that draws each meaning: a Heroicon for the Heroicons variants and
  a Lucide icon for the lucide variant. The package is generated from that table
  and re-exports those icons, so a preview that runs a template source draws
  them with no extra step. Every table meaning is a definition, every icon
  exists in its library, and the package matches the table. The package is
  private to the repository; only template sources import it, and they resolve
  it through the CLI package's dev dependency and the docs site's dependency. The template meanings
  FR15 counts include the meanings a template's placeholder imports name. The
  bundled-template declarations test fails on a placeholder import whose name
  is not a definition, whose path is not a variant, or whose meaning the table
  does not draw in that variant; on a type-only or side-effect placeholder
  import, which a copy cannot fill; and on an `icons` declaration
  left beside placeholder imports, so a bundled template's copy never imports
  the package. `packages/cli/scripts/migrate-template-icons.mjs` moves
  a template from library imports to placeholders by its declared meanings,
  and stops when the table draws a meaning with another icon, so no picture
  changes.

- **FR22 — Copies fill placeholders.** `astryx template` (printed or copied),
  the component showcase source and build's setup notes first replace each
  placeholder import (FR21) with the library import that draws it, under the
  placeholder's name: `import {DeleteIcon} from '@astryxdesign/template-icons'`
  becomes `import {TrashIcon as DeleteIcon} from '@heroicons/react/24/outline'`.
  Code below the imports does not change. Each filled import carries the
  meaning its placeholder names, by its local name, so a project with a set
  maps it as FR9 maps a declared icon, and two placeholders that one library
  icon draws keep their own meanings. With no set, the copy draws the icon the
  table names for the import path's variant: a Heroicon, or a Lucide icon for
  `/lucide`. Only a named import whose meaning the table draws is filled; any
  other import from the package (a name with no table meaning, a default,
  namespace, type-only or side-effect import) stays as written. Template
  search, its pre-parse bound and the components `template show` lists read a
  placeholder, aliased or not, as the library icon that draws it.

- **FR23 — A meaning can fall back.** A table entry may name a `fallback`:
  another meaning whose icon a set draws in its place (`verified` falls back
  to `success`). Each set in the project's list, in order, maps an icon by its
  meaning, then by that meaning's fallback, before the next set is tried, so
  one set draws each icon (DEC-11). An icon declared with a refined meaning
  therefore draws its fallback's icon in every set that does not map the
  refined meaning itself. FR15's unmapped template meanings leave out a
  meaning whose fallback the set maps.

### Supporting pieces

- **FR18 — Additive docs support.** Every doc type except `ThemeDoc` and
  `IconSetDoc`, and every schema field and enum value, accepts
  `stability: 'experimental'`: help shows a marked command as
  `[experimental]`, stable tables leave out a marked field or value, search
  leaves out a marked doc (apart from `spec:AST-017/FR27`'s shareable-page
  guides), and Doctor's doc counts leave marked docs out. A
  namespace's `source.packages: 'all'` adopts a doc group from every package
  only on a CLI namespace marked experimental (the icon definitions); DEC-7
  owns that exception to `spec:AST-046/FR2`.

### Platform support

- Supported engines: the CLI's Node floor.
- Unsupported behavior: a set whose module does not resolve does not answer
  lookups, and templates keep their icons.
- Browser evidence: none; every behavior is CLI output, written source, or a
  module's exports.

## Current-state impact

- `architecture:cli-surface`: the `experimental` command group and
  `experimental icon` commands with their response types, the
  `experimental.iconSets` manifest root, the `icon-set` and `icon-definition`
  descriptor kinds, the `cli/experimental` docs namespace, the `icon-sets`,
  `icon-placeholders`, and `icon-imports` Doctor checks, the icon-set checks, the
  `template_icon_undeclared` next note, and the `iconSets` and `olderCliNotes`
  validate fields.
- Docs site: the experimental `DOCSITE_ICON_SET` build setting.
- Template icon placeholders: the CLI's template icon table and the private
  `@astryxdesign/template-icons` workspace package generated from it (FR21).
- `contributing:cli-conventions`: `IconSetDoc`, `IconSetData`, and
  `IconDefinitionDoc` join the authoring types.
- Consumer docs: `cli/experimental/icon-sets`,
  `cli/experimental/icon-set-files`, and `cli/experimental/icon-definitions`.
- `spec:AST-051`: discover's `icon-set` kind, read in full only where icon
  features are on; elsewhere discover lists the icon-set packages a project
  could add, marked experimental (FR5, FR7).
- `spec:AST-017`: the named FR27 exception for that discover listing.

## Verification

| Contract  | Verification                                                                              | Representative states                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                           |
| --------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR0, FR11 | experimental-isolation tests against the output of the CLI without the feature            | help; the manifest; every stable docs topic and tree node, the `cli` listings, and every stable `cli` docs node; search for `delete`, `close`, `icon`, `trash can`, `search`, `experimental`, and `icon set`, with no set, and its `results` and `matchCount` with a set opted in; template printed and copied; discover with a malformed icon-set catalog entry and no set installed; with a set installed and no `experimental.iconSet`: discover lists it, Doctor and `doctor integration validate <package>` check it, search's `results` and `matchCount` answer as with no set and only an icon ask appends an `icons` block, and no command that prints the integration-issue nudge prints it for a valid set. Goldens hold identities, structure, counts, every `stability`, and every sentence or link that names an experimental surface, an icon set, or an icon definition, not prose; a search golden holds its shown results and not `matchCount`, which grows when a stable doc gains the query's word: with no set, the test reads the whole match list and checks that its length is `matchCount` and that no match is experimental (other than the shareable-page guides `spec:AST-017/FR27` names), an icon, or an icon definition; with a set opted in or installed, the `results` and `matchCount` must equal those of the same search in the project without icon sets; a discover catalog with no icon set, and one whose other kinds carry icon-set fields | a stable output gains a result, field, section, count, `stability`, or a sentence or link naming an experimental surface that the CLI without the feature lacks (apart from FR18's `stability` field and FR11's `icons` block); or a stable command gains an icon-set subcommand or kind; or discover output changes for a catalog that lists no icon set |
| FR1–FR5   | descriptor, data-file, and definition parser and discovery tests                          | valid set; invalid data; definitions Astryx and the set both have                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | an invalid set answers, or a definition file is not read                                                                                                                                                                                                                                                                                                  |
| FR6–FR8   | `experimental icon` text and JSON tests; `use --variant` tests                            | definition, name, and own-word matches; meaning imports; the built-in a no-set answer lists for a matching definition Core does not draw, and a better match that keeps it out; `<set>/<id>`; `--list` with an order and with two sets and none chosen; `use` with backups; two sets of one name; `--definitions` in an icon-set package, in a project with a main set, with `--set`, and with no set; the `use` fix with a set written as `<package>/<set>` and with a name two packages ship; `use --variant` written beside the list in one write, removed without it, refused for a variant the main set lacks and for a main set with one look, and with a config it cannot write; a config that names a variant alone; `--list` with a variant; a phrase that no reading answers, a word carried only as a tag, equal word weights across two sets, words after the icon word that name a component, an export name read split and as typed, and the callers that take no word matches                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | ranking or tie order changes, or a bare ambiguous name answers; or a variant is written without the list, one the main set lacks is written, or a failed write leaves one key written; or a word match reaches a caller that takes none                                                                                                                   |
| FR9–FR10  | template mapping tests; `integration check` tests; the bundled-template declarations test | mapped by match and by definition; a main set and a backup; one placeholder declaration shared by two meanings, under a free name when `MissingIcon` is taken; a missing look; kept with a suggestion; a set that wraps the template's library, as the main set and as a backup; an undeclared icon; two different icons in one bundled template with one definition; no opt-in; a project variant: a mapped icon with and without the look, an icon from the main set's own library, mapped or only re-exported, with and without the look, an icon imported from a listed set in another look, a backup without the look                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | a name is guessed, an icon keeps a library import no set has or wraps, sets mix within one icon, or a project without the opt-in gets a rewrite other than the placeholder fill (FR22); or a missing look moves an icon to another set                                                                                                                    |
| FR12–FR14 | writer and command tests                                                                  | wrap and refresh; adapter; generated types and theme map; a receipt for a set that leaves template meanings unmapped and for one that maps them all; a dry run; the first wrap into a set with no icons; `--adapter` on a new set, on a set with no icons, and malformed or missing; `add --all` with more than ten missing; suggestions for an id with other words, a shared word, and `bank`; a look's theme map written once an icon draws the look, typed, an entry whose icon lacks the look, missing from an older module, other artwork, not exported by the entry                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | a write is left half done, or the theme map drifts from `map`; or a look's theme map drifts from `map` and the icons' variants                                                                                                                                                                                                                            |
| FR15      | `integration check` tests, with and without `--strict`                                    | every code; unmapped optional definitions; unmapped template meanings under `--strict`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | an export the module lacks passes, or the optional list fails a check                                                                                                                                                                                                                                                                                     |
| FR16      | validate tests; a scratch project on published CLI 0.7.3                                  | `stability` on a template and namespace doc; template `icons`; peer range from 0.7.4; `experimental.iconVariant` with a range from 0.7.12                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | a note fails a check, or a dropped descriptor goes unnoted                                                                                                                                                                                                                                                                                                |
| FR17      | Doctor and discover tests, including `discover.icon-packs` (command tests)                | opted in; a placeholder in use, commented out, and quoted; no set installed and no `experimental.iconSet`; one set installed and no `experimental.iconSet`; two sets and no `experimental.iconSet`; invalid set and no `experimental.iconSet`; a variant the main set does not declare, and one for a main set with one look; icon imports from a backup an earlier set covers, an unlisted set, a wrapped library, the main set's own library, a package not installed (declared, default, namespace, type-only, `paths`/`baseUrl`-mapped, and re-exported variants), and the main set uninstalled; a pack a project could add, with and without definitions, with icon features on and off                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | a project with no set installed and no `experimental.iconSet` sees an icon-set check, issue, or kind; or a variant the main set lacks passes; or a pack a project could add is missing, unmarked, or shows its definitions with icon features off; or another stable command shows a set                                                                  |
| FR21      | template placeholder tests                                                                | every table meaning a definition; every icon in its library for each variant; the package files equal the generated ones; variant from each import path; meaning from each export name                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | a table meaning is not a definition, a library lacks an icon, or the package drifts from the table                                                                                                                                                                                                                                                        |
| FR22      | template mapping and placeholder tests                                                    | no set: the table's icon in each variant (Lucide for `/lucide`), names below the imports unchanged, no report; with a set: the same result as the icons declared; an import that names no meaning kept; comments kept; a long import wrapped; meanings kept by local name; search names, the pre-parse bound and listed names read the drawn icon                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | a copy imports the placeholder package, names below the imports change, or a set maps a placeholder differently from the declared icon                                                                                                                                                                                                                    |
| FR23      | template mapping, placeholder and template-meaning tests                                  | a meaning no set maps draws its fallback's icon; a main set's fallback before a backup's meaning; every fallback a table meaning and a definition; a meaning whose fallback the set maps is not unmapped                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | a refined meaning makes a set draw a placeholder or another icon than before                                                                                                                                                                                                                                                                              |
| FR19–FR20 | template mapping tests of the placeholder declaration; docs site loader and config tests  | the declaration's size, color, and labels; no data attributes; setting unset and set; a set that is not installed                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | the placeholder is announced without a name, or an unset build changes                                                                                                                                                                                                                                                                                    |
| FR18      | docs tree, help, and search tests                                                         | marked command; stable and experimental namespace with `packages: 'all'`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | a stable namespace adopts another package's doc, or a marked doc other than `spec:AST-017/FR27`'s shareable-page guides reaches search                                                                                                                                                                                                                    |

## Decision log

### DEC-1 — The set is the item; its data file is the payload

**Reference:** `spec:AST-084/DEC-1`
**Decider:** `josephfarina`, `2026-10-20`

One descriptor per set keeps the no-catalog rule, and every surface reads the
one data file, so lookup, templates, and themes agree on what an icon means.

Rejected: one doc file per icon, which thousands of hand-kept files cannot keep in step with a library.

### DEC-2 — Find icons with a dedicated command

**Reference:** `spec:AST-084/DEC-2`
**Decider:** `josephfarina`, `2026-10-20`

An icon answer needs its import line, variants, and definitions, so
`astryx experimental icon` answers with the full record. `astryx search` keeps
its results stable: for an icon ask where icon features are on, the
experiment adds only a trailing block of at most three icons, and promotion
decides every other stable listing.

### DEC-3 — An icon no set has becomes a placeholder

**Reference:** `spec:AST-084/DEC-3`
**Decider:** `josephfarina`, `2026-11-09`

A project chooses its icons. An icon from a library the project never chose
is a stray dependency and a mismatched look, so an icon with a meaning that
no set in the project's list has becomes a placeholder, with a note and
the two commands that fix it, and Doctor lists each one left in the
project's code. An icon from the library a set in the list wraps is one the
project chose, so it keeps its import.

Rejected: keeping the original import from a library that no set in the
list has or wraps, which leaves a dependency and an icon the project did not
choose.

### DEC-4 — Astryx owns the definitions; sets map to them

**Reference:** `spec:AST-084/DEC-4`
**Decider:** `josephfarina`, `2026-10-20`

Shared definitions let templates name meanings, not libraries. A set extends
them with its own files, and the CLI never encodes a library for a set. The
template icon table (FR21) is the one exception: it names, for each meaning a
bundled template imports, the library icon that draws it.

### DEC-5 — Every icon is a component the package exports

**Reference:** `spec:AST-084/DEC-5`
**Decider:** `josephfarina`, `2026-10-20`

Apps, templates, and theme maps import every icon from the set's package; the
generated module and adapter make data-only libraries work the same way.

### DEC-6 — Icon sets ship experimental

**Reference:** `spec:AST-084/DEC-6`
**Decider:** `josephfarina`, `2026-10-20`

The commands, keys, data file, and output may change in a patch release while
real sets prove the design. Each surface uses its kind's experimental
boundary, and a project that does not opt in sees the output it saw before,
except discover's listing of icon-set packages it could add, the named
exception of `spec:AST-017/FR27`.

### DEC-7 — Experimental namespaces may adopt docs from every package

**Reference:** `spec:AST-084/DEC-7`
**Decider:** `josephfarina`, `2026-10-20`

A set adds its own icon definitions, and they belong beside the Astryx ones,
so a namespace's `source.packages: 'all'` adopts a doc group from every
package. It is an experimental exception to `spec:AST-046/FR2`, read only on a
CLI namespace marked `stability: 'experimental'`; every stable namespace
adopts only its own package's docs, exactly as `spec:AST-046/FR2` says.

Rejected: placing each set's definitions under its own package, which splits
one vocabulary across as many namespaces as there are sets.

### DEC-8 — `icon-set` is a seventh discover kind, behind the icon feature gate

**Reference:** `spec:AST-084/DEC-8`
**Decider:** `josephfarina`, `2026-10-20`

A set is an item a package adds, so discover lists it like the six kinds of
`spec:AST-051/FR5`, with the additive catalog fields `iconCount`, `license`
and `definitions`. A set a project could add is listed in every project, so
an app can choose a pack before icon features are on. Everything else needs
them on (DEC-13): elsewhere, installed sets are not listed, `--type icon-set`
fails with `ERR_INVALID_OPTION`, unknown-kind errors list the six kinds, and
no set's `definitions` are shown. A catalog that lists no icon set gives the
output of a CLI without icon sets.

### DEC-9 — `olderCliNotes` is additive and never fails

**Reference:** `spec:AST-084/DEC-9`
**Decider:** `josephfarina`, `2026-10-20`

An author whose peer range admits an older CLI needs to know what that CLI
drops, but the package is valid for the CLI that checks it. So validate adds
the field `olderCliNotes`: it is never counted in a summary and never fails a
check, with or without `--strict` or `--next`.

### DEC-10 — The placeholder is local to the copied file

**Reference:** `spec:AST-084/DEC-10`
**Decider:** `josephfarina`, `2026-11-09`

Icon sets are experimental, and a copied file must not depend on an export
that may change in a patch release. So the CLI writes the placeholder into
the file, once, and no package, registry route, or dependency changes.
Doctor finds it reliably because it reads the declaration's exact shape from
the syntax tree, not from text.

Rejected: an experimental Core export, which adds a public component and a
registry route to every Astryx project for a gap marker that lives in a few
copied files.

### DEC-11 — The list decides every icon, one set per icon

**Reference:** `spec:AST-084/DEC-11`
**Decider:** `josephfarina`, `2026-11-09`

A main set and ordered backups let a project fill gaps without mixing looks
within one meaning. Choosing a main set declares the order, and copied
templates follow sets only after it, so a project that has not chosen one
copies templates unchanged whatever sets are installed, except that placeholder
imports become the library imports that draw them (FR22). After that, an
installed set left out of the list is a Doctor failure, because which set a
template uses would otherwise depend on install order.

### DEC-12 — One project look, matched by name

**Reference:** `spec:AST-084/DEC-12`
**Decider:** `josephfarina`, `2026-11-13`

A project picks one look for every icon: one of its main set's variants. Each
set in the list draws its own variant of that name, the rule templates
follow between sets, so sets that name their looks alike draw alike, and the main
set's theme map for that look draws the built-in icons in it. An icon whose set
lacks the look keeps the set's default look, because its meaning matters more
than its look.

Rejected: a look per set, which lets one project mix looks; an Astryx list of
look names each set maps to, a second vocabulary beside the variant names a
theme lists (`spec:AST-087/DEC-9`); a look chosen per icon at render time,
which belongs to the Icon component.

### DEC-13 — An installed icon set turns icon features on

**Reference:** `spec:AST-084/DEC-13`
**Decider:** `josephfarina`, `2026-11-16`

The decision, in the CLI owner's words (2026-11-16): "for search icons and
stuff we should add that now if an integration is sitting there. Maybe
that's how all icons stuff works while experimental If icon integration it
full works otherwise we keep hidden until we release them make it a flip of
the switch".

So installing a package that declares `experimental.iconSets` is the opt-in,
as `experimental.iconSet` is. One function, `iconFeatureGate`, answers
whether icon features are on, and every icon surface reads it; copied
templates also need `experimental.iconSet`. A project with neither gets the
output it always had. One constant,
`ICON_FEATURES_RELEASED`, is the switch that turns icon features on in every
project.

## Open questions

None.
