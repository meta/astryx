---
schema_version: 1
template_version: 1
kind: architecture
id: architecture:theme-compilation
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-09-23
owners: [cixzhang, imdreamrunner]
applies_to:
  [
    packages/core/src/theme/generateThemeRules.ts,
    packages/core/src/theme/declarationBoundary.ts,
    packages/core/src/theme/statusRoleDefaults.ts,
    packages/core/src/theme/themeAdaptations.ts,
    packages/core/src/theme/derivedVarRegistry.ts,
    packages/core/src/theme/Theme.tsx,
    packages/core/src/privateAttributes/scheme.ts,
    packages/core/src/privateAttributes/mediaDarkPage.ts,
    packages/core/src/theme/invertedSurfaceSide.ts,
    packages/cli/api/theme/build/build.mjs,
    packages/cli/api/theme/build/core-interception.mjs,
    packages/build/,
    packages/core/src/reset.css,
  ]
verified_by:
  [
    packages/core/src/theme/generateThemeRules.test.ts,
    packages/core/src/theme/colorModeBlocks.test.ts,
    packages/cli/clients/cli/commands/build-theme.color-mode-blocks.test.mjs,
    packages/core/src/theme/__tests__/colorModeBlocks.a11y.chromium.spec.ts,
    packages/core/src/theme/defineTheme.test.ts,
    packages/core/src/theme/themeAdaptations.test.ts,
    packages/core/src/theme/onMediaTokens.test.ts,
    packages/cli/api/theme/build/build.media-lowered-scheme.test.mjs,
    packages/core/src/theme/declarationBoundary.test.ts,
    packages/core/src/theme/Theme.test.tsx,
    packages/core/src/theme/controlBorderFallback.test.tsx,
    packages/cli/clients/cli/commands/build-theme.control-border.test.mjs,
    packages/core/src/theme/__tests__/ThemeInheritedText.a11y.chromium.spec.ts,
    packages/core/src/theme/__tests__/ThemeNestedColorValues.a11y.chromium.spec.ts,
    packages/core/src/theme/__tests__/ThemeColorScheme.a11y.chromium.spec.ts,
    packages/core/src/theme/derivedVarRegistry.test.ts,
    packages/cli/clients/cli/commands/build-theme.adaptations.test.mjs,
    packages/cli/api/theme/build/build.test.mjs,
    packages/cli/api/theme/build/build.public-component-vars.test.mjs,
    packages/cli/api/theme/build/build.adaptation-core-compat.test.mjs,
    packages/cli/api/theme/build/build.packed-old-core.test.mjs,
    packages/core/src/reset.test.ts,
    packages/core/src/reset.font.a11y.chromium.spec.ts,
  ]
deciding_specs:
  [
    spec:AST-006/DEC-2,
    spec:AST-006/DEC-4,
    spec:AST-012/DEC-3,
    spec:AST-012/DEC-4,
    spec:AST-087/DEC-2,
    spec:AST-087/DEC-9,
  ]
---

# Theme compilation

<!-- review-applicability:v1 -->

```json
{
  "scope": "global",
  "triggers": {
    "theming": [
      "INV2",
      "INV3",
      "INV4",
      "INV6",
      "INV9",
      "INV10",
      "INV15",
      "INV16"
    ]
  }
}
```

This record defines how one theme definition becomes usable styles.

## Purpose

A theme author defines a theme once. On the web, using the theme at runtime and
building it ahead of time must produce the same CSS behavior.

Other platforms may need different output. For example, a future native compiler
may produce style objects instead of CSS. It should still start from the same
theme definition.

## System model

The compiler receives a `DefinedTheme` from the theme-authoring system.

The current web compiler works like this:

1. `generateThemeRules` turns portable tokens, theme-local tokens, and component
   overrides into CSS rules.
2. Ordered adaptation rules compile to separate media blocks after root rules.
   Blocks preserve author order and are never merged or value-diffed; media-surface
   overrides compile after them.
3. The same code adds state rules, media-surface rules, scopes, and layers.
4. The `Theme` provider mounts those rules when a theme was not built ahead of
   time.
5. The CLI saves those rules into CSS and packages the related JavaScript and
   types.
6. A built theme preserves local-token ownership, effective width points,
   generative-axis metadata, and normalized ordered rules, and is marked so the
   provider does not compile or inject it again.
7. A built theme carries its function icon entries, `componentIcons` functions,
   and `iconVariants` list in its JavaScript, so built resolution returns the
   same nodes as the runtime theme. A function the build cannot carry fails the
   build.

For top-level declarations in base component target rules, the compiler preserves
generic CSS properties as written. When a guaranteed property needs to reach
internal painters, the checked registry additionally translates it into one or
more private variables and may replace the source declaration when applying it to
the target element would be wrong. Reviewed public semantic custom properties
pass through as direct author input. Direct private `--_*` input is prohibited by
the contract; current runtime, build, pseudo-rule, and media-surface conformance
gaps are listed below.

A future platform compiler may turn the same theme into a different output type.
Platform-specific details stay inside that compiler.

## Boundaries and invariants

- **INV1 — One definition can have many outputs.** Authors do not maintain
  separate definitions for the same shared theme intent.
- **INV2 — Web has one compiler.** Runtime and static builds call the same code to
  turn a theme into CSS.
- **INV3 — Mounting and saving do not change the rules.** The provider mounts
  compiled CSS. The CLI saves and packages it. Neither creates different theme
  behavior.
- **INV4 — Web uses one cascade contract.** Runtime and built CSS use the same
  scopes, `astryx-theme` layer, component overrides, and consumer precedence.
- **INV5 — Guaranteed properties remain observable.** The compiler preserves a
  guaranteed target property directly when that produces the promised effect. If
  internal structure prevents that, one checked registry entry may route,
  transform, or fan the public property out to one or more private component
  variables; the implementation choice cannot change the property's promised
  meaning.
- **INV6 — Private variables stay private.** Private `--_*` variables are
  compiler/component implementation details. Theme authors use the guaranteed
  property that owns them. Runtime and built authoring paths must reject direct
  private values rather than emitting them as plausible output.
- **INV7 — Public semantic variables pass through deliberately.** A reviewed
  public custom property is direct author input only when the component-theming
  contract admits it because no guaranteed CSS property expresses the need. The
  compiler must preserve it without turning private machinery into public API.
- **INV8 — Generic properties do not become promises by compiling.** The generic
  styling pipeline may emit properties outside a target's guaranteed set. Output
  alone does not make their effect or compatibility part of the public contract.
- **INV9 — Platform details stay out of shared authoring.** CSS selectors, layers,
  scopes, and custom properties belong to the web compiler. A native compiler
  may use native style objects.
- **INV10 — Shared intent keeps the same meaning.** A token or supported component
  override means the same thing across outputs. Platform-only features have an
  explicit support boundary.
- **INV11 — Theme-local names remain exact and prefix-independent.** For an enrolled
  theme, the compiler emits the normalized `localTokens` map beside portable
  declarations without rewriting names or values. A prefix neither grants nor
  restricts ownership. Exact references to effective enrolled declarations retain
  owner, lineage, collision, and cycle validation; non-exact references remain
  external. Runtime and static output use the same rules, and invalid enrolled input
  is rejected before either path writes partial CSS.
- **INV12 — Adaptation order is observable.** Root declarations emit first,
  adaptation blocks remain separate in authored order, and media-surface overrides
  emit last. Duplicate conditions and later root-restoring writes are preserved
  exactly; runtime and static output use the same blocks. A media surface
  re-declares every scheme-dependent value the theme root declares, under the
  base rules and under each adaptation's query, so it resolves under the
  surface's color scheme even when a consumer's bundler lowers `light-dark()`.
  In a re-declared value, a reference to a token the surface declares itself
  takes the theme's value of that token when that value depends on the
  scheme, and the token's root alias when it does not. Any other reference in a re-declared value, to a token
  the surface does not hold with a value of its own (its own tokens, or a
  re-declaration other than `inherit`), refers to the theme root's private
  alias of it (`--_theme-root-<name>`), with the reference's fallback, which
  the root resolves, so the surface reads the value every other descendant
  reads. Under a query where the surface inherits a token, a value that refers
  to it is restated with the alias. When the theme does not declare a token the surface declares itself, the surface does not re-declare a token that refers to it. A re-declared value that reaches such a token through another theme token reads that other token's root alias, so a lowering bundler gives it the page's scheme.
  A token that depends on the color scheme only through tokens the theme does
  not declare is not re-declared.
  Where two adaptation queries match together and a surface's re-declared
  value differs from the value the root resolves under both, the surface
  inherits that token there, so a lowering bundler gives it the page's scheme
  under both queries. With `light-dark()` kept, a value an app sets on the theme root, or on an element between it and a media surface, does not reach the tokens the surface re-declares or the scheme-dependent tokens the surface declares itself that they refer to. Every other color follows the app's value through the normal cascade, including a value that reads a token through its `--_theme-root-*` alias and a color that reads a scheme-independent `--color-on-dark`. `substituteVarReferences` in `declarationBoundary.ts` writes those
  values with the declaration scanner, so a comment or a string never counts as
  a reference.

- **INV13 — A declaration stays inside its boundary.** The web compiler rejects
  only an authored property name or value that would escape or invalidate its CSS
  declaration/rule boundary. It drops that declaration and continues generating the
  rest of the theme, including inherited and conditional surfaces. The boundary
  check preserves valid authored CSS bytes, including quoted semicolons/braces,
  data URLs, escapes, closed comments, nested functions, vendor-prefixed names, and
  `!important`. It is not a property-value grammar validator. Legacy unenrolled
  token values retain their historical string interpolation; this check must not
  introduce a crash for values such as `null`. Existing construction validation,
  including atomic enrolled local-token validation, remains separate and unchanged.
- **INV14 — Reporting does not change compilation.** Dropped declarations produce
  runtime warnings and appear in the existing static-build receipt's `warnings`.
  The existing `generateThemeRules`, `generateThemeRulesSplit`, `generateThemeCSS`,
  `generateOnMediaCSS`, and `generateAdaptationCSS` operations may accept one
  optional `warnings?: string[]` collector. Supplying it only appends warning text
  instead of writing that text to the console; it does not change generated CSS,
  clear existing array entries, change validation, or mutate the theme. Omission
  retains normal runtime warning behavior. This transport does not introduce a
  callback API, exported diagnostics/options types, theme metadata, or a structured
  diagnostics schema. A CLI paired with an older core retains that core's existing
  compilation behavior; it does not pretend to detect drops the older core cannot
  report.
- **INV15 — Built icon resolution matches runtime.** A built theme resolves every
  icon request and slot request to the same node as its runtime theme, and its
  public icon and slot exports are the same node-valued and static views. Build
  tooling that generates or subsets icon artwork enumerates a theme's requests as
  every entry's key with each of the four sizes and either no variant or one
  variant that entry can receive under `spec:AST-087` FR4; it never enumerates a
  variant the entry cannot receive, such as a name only a child theme lists for
  an entry it inherits.
- **INV16 — Generated compatibility roles preserve declaration locality and the
  CSS cascade.** When the web compiler derives a status role from another public
  token, the alias is emitted inside the theme scope where its semantic source is
  effective, including reachable adaptation and media combinations. A nested
  theme derives from its nearest provider rather than retaining its parent's alias.
  Authored destination roles, source order, `!important`, `inherit`, concrete
  values, and cycles retain their normal CSS meaning. Runtime and static output
  use the same derivation.
- **INV17 — Theme generation establishes every status role.** For each
  `architecture:theme-tokens` INV11 content or text role a theme does not set,
  the web compiler derives one in the theme's generated CSS, at runtime and in
  the theme build, so a theme that sets only its status fills still compiles to
  a complete status set. The normalized `DefinedTheme` keeps only the tokens
  the theme sets; non-CSS resolution (`architecture:theme-tokens` INV6) applies
  the same derivation. A role the theme inherits through `extends` counts as
  set; a role its parent only derived is derived again from the child's own
  colours:
  - `--color-on-<status>` is the theme's light or dark content colour
    (`--color-on-dark` or `--color-on-light`), whichever contrasts more with
    the theme's `--color-<status>`; when neither reaches 4.5:1 on it, it is
    pure white or black, whichever contrasts more.
  - `--color-text-<status>` is the fill's hue at the lightness that reaches
    4.5:1 against the theme's default page and card surfaces in each colour
    mode.
  - `--color-icon-<status>` and `--color-border-<status>` alias
    `--color-text-<status>`, so a theme's text value, set or derived, reaches
    them unless the theme sets them too.
  - `--color-on-<status>-muted` is the fill's hue at the lightness that reaches
    4.5:1 on the theme's pale status fill over the default surface.

  Fills are never derived: a `--color-<status>` or `--color-<status>-muted` the
  theme does not set is Core's. A role is derived again when the theme sets a
  colour it is measured against: the fill, the pale fill, the default page or
  card surface, or the light and dark content colours. When the fill is not
  chromatic, the text and pale-fill content take Core's own hue for that
  status, so derived text stays chromatic. When a colour these computations
  measure is not a concrete colour, such as an unresolved reference, it cannot
  be measured, so for that status the text and pale-fill content roles alias
  the theme's matching hue text token (`--color-text-blue`, `-green`,
  `-yellow`, or `-red`) and `--color-on-<status>` keeps the theme's or Core's
  value. Those aliases carry the theme's own values: they are not derived
  values, so INV11's floors bind them only in Core and first-party themes,
  which use concrete colours. A value the theme sets always wins over a derived
  one. A derived value is emitted in the scope where its source is set
  (INV16), and runtime and static output derive the same values.

- **INV18 — A color-mode block applies only in its mode.** The web compiler
  writes a component style key's `@light` or `@dark` block (properties,
  pseudo-class overrides, and pseudo-elements) as rules that match only where
  the element's color mode is that mode. Outside media surfaces the theme
  root's `data-theme` decides. Under a root mode other than `light` or `dark`
  and no Theme that forces one, a block follows the scheme the page root draws
  in: the root's `color-scheme`, else its `<meta name="color-scheme">`. A
  `color-scheme` set on `body` or on an element around the Theme does not
  count. When the page draws in one scheme, the root Theme names it on `<html>` in a
  private attribute (`architecture:public-component-api` INV23). Its owner is
  `privateAttributes/scheme.ts`, which the root Theme writes it through and the
  theme engine reads its selectors from; no existing owner module serves,
  since each names one attribute. A block
  applies where that scheme is its mode, whatever the reader prefers. While
  no scheme is named, a block applies where the reader's preference
  (`prefers-color-scheme`) is its mode: on a page that follows the reader,
  and at the first paint of a server-rendered page, before the root Theme
  mounts. So on a page that names no scheme, which draws light, once the
  root Theme has mounted the `@light` block applies for every reader and the
  `@dark` block for none. Under a Theme that forces a mode, a system root
  follows the reader's preference. Inside the theme's media
  surfaces the nearest surface decides: a block applies where the closest
  media surface around the element is of its mode, so a light surface inside
  a dark one takes only the light block. This holds for up to five surfaces
  of alternating modes nested one in another; deeper, the block writes
  nothing. The mode
  conditions sit on the style key's selector before any pseudo-class, press
  state, or pseudo-element, add no specificity, and add no scope proximity, so
  a block weighs the same on a surface as at the root. The rules follow the
  style key's own, so in its mode the block wins over the style key's values,
  and in the other mode it writes nothing: every other rule, including the
  base layer's rules in context, applies there as it would without the block.
  A block takes the same derived variables and container padding as the style
  key. On a media surface only the block of the surface's mode is written. A
  theme without color-mode blocks has no mode rules in its CSS, apart from
  INV21's dark-page surface rules.
- **INV19 — The body font token reaches text outside the theme root.** When a
  theme declares `--font-family-body`, the web compiler gives the theme's scope
  root `font-family: var(--font-family-body)`. Core's reset gives `html` the
  same declaration at zero specificity in the `reset` layer, with no fallback,
  and `body` inherits it. So text that a library adds to `body` outside the
  theme root, such as a span that measures a label, uses the font that the
  token names at the page root. A page where no stylesheet defines the token
  keeps the browser's default font. An app's own `html` or `body` font wins.
- **INV20 — Text inside a Theme that only inherits its size and line height
  takes the body size and body leading tokens.** Each `Theme` wrapper carries
  `font-size: var(--text-body-size)` and `line-height:
var(--text-body-leading)` for its own theme (`component:Theme` FR1), so text
  inside it that sets neither of its own (plain text in a card, a quote, a
  host's own table cell) draws at the theme's body size on the theme's body lines and
  follows a theme that changes them. The leading is a multiple of the text's
  own size, so text that sets only a size keeps the theme's proportion. Core's
  reset sets no font size on `html` or `body`, so installing Astryx leaves a
  host's own text outside a Theme at its own size; its line height outside a
  Theme stays the reset's. Text inside a Theme keeps another size or line
  height through a font-size or line-height on the app's own container inside
  the Theme, or through the theme's `--text-body-size` and
  `--text-body-leading`, which also set Core's own body text.
- **INV21 — A surface whose side depends on the page's mode is right at the
  first paint.** A component whose media surface takes one side on a light
  page and the other on a dark one, by a fill the theme sets, cannot know
  the side before a script runs on a system-mode page, because the scheme is
  the reader's. It renders its light-page side and names its dark-page side
  in a private attribute it owns (`architecture:public-component-api` INV23)
  until it knows the scheme. The web compiler writes the dark-page side's
  surface rules again for that attribute, after both sides' own, under the
  conditions that make the page dark: a dark root, a system root while the
  page root names dark, and the reader's preference while it names none.
  The surface still names its light-page side there, so that side's rules
  that the copy does not write again leave such a surface out on a dark
  page; the theme root's rules apply to it as they would without them. A
  root color-mode block follows the dark-page side inside the surface the
  same way. The compiler
  picks each side by the rule the painted surface is measured with, from the
  theme's tokens for each mode, and writes these rules only for a theme whose
  surfaces take different sides in the two page modes. Toast is the first
  user: its card's fill is `--color-background-inverted` or
  `--color-background-error-inverted`, and its attribute's owner is
  `privateAttributes/mediaDarkPage.ts`, which `theme/MediaThemeSurface` writes beside its own side when its caller names a dark-page side.
- **INV22 — Theme generation gives the control edge the theme's border.** When a
  theme sets `--color-border` and does not set `--color-border-control`, the web
  compiler derives `--color-border-control` as the theme's `--color-border` in
  the theme's generated CSS, at runtime and in the theme build; non-CSS
  resolution (`architecture:theme-tokens` INV6) applies the same derivation. A
  `--color-border-control` the theme sets always wins, including one inherited
  through `extends`. A theme generated from a color seed has a computed control
  edge, which yields to a `--color-border` the author sets, including one that a
  theme extending the seed theme sets. With neither token set, the control edge
  is the seed's computed edge for a seed theme, and Core's otherwise. The derived
  value is emitted in the scope, color mode, `onDark` or `onLight` media surface,
  and adaptation rule where `--color-border` is set (INV16, INV18), for seed and
  other themes alike: a border set in one mode only derives the control edge in
  that mode, the other mode keeps the control edge it would otherwise have, and
  a nested theme derives from its own border. A `--color-border` that refers to
  `--color-border-control` derives nothing, because the reference would be a
  cycle; the control edge stays the one the theme would otherwise have, the
  seed's or Core's. Each adaptation rule writes its own control edge. A rule that sets `--color-border`, or a token the border reads, derives the control edge from its border, unless that border could refer to `--color-border-control` through any value the theme root or any of its rules gives a token. Then the rule writes the theme root's control edge as a plain value wherever it matches: the root border's value with its references resolved through the theme root and then Core's defaults, the seed's computed edge, or the inherited edge when the root has neither. So a derived edge never refers to itself, and such a rule keeps the root's edge even when it matches alone.
- **INV23 — A built theme exports its custom component prop values.** Every
  single-theme built module exports `themeVariants` beside the theme object.
  The module's `.d.ts` declares this stable public export as
  `Readonly<Record<string, Readonly<Record<string, readonly string[]>>>>`.
  Each component key maps its extensible props to their custom values.
  These are the same component prop values that `.variants.d.ts` adds across
  the root, `onDark`, and `onLight`, including inherited values.
  `themeVariants` excludes the icon names that `IconVariantMap` adds.
  A theme without custom component prop values exports an empty object.
  A `--family` module neither exports nor declares `themeVariants`.
- **INV24 — A shared family target yields to a component's own target.** An
  element can carry a target its family owns beside the component's own target
  (`architecture:component-theming-surface` INV13). In each block of rules (the
  root rules, each adaptation, each media-surface override), the compiler writes
  the family target's rules before the component's own, in whatever order the
  theme, or a theme it extends, lists them. For one property:
  - at the same weight in one block, the component's own rule wins. A color-mode
    block has the weight of its style key (INV18), so the component's resting
    rule also wins over a shared `@light` or `@dark` value;
  - a prop or state rule, such as `status:error`, wins over an unconditional
    rule, whichever of the two targets it is on;
  - a later block still wins at the same weight, so an adaptation's rule on the
    family target wins over a root rule on the component's own target
    (`spec:AST-012` FR6).

- **INV25 — A Theme's color scheme is also in its theme's own stylesheet.** For
  a theme that uses `light-dark()` in any value it writes (a token, a local
  token, a component override or an adaptation), the web compiler writes, in the
  theme's scope, the color scheme each Theme wrapper of that theme declares
  (`component:Theme` FR2): `light` or `dark` on a wrapper that forces that mode,
  and `light dark` on a `system` wrapper inside an element, other than the page
  root, that carries a theme name and forces a mode: a Theme wrapper, or the
  toast fallback viewport's host, which carries the page's theme and mode. A
  host element's own `data-theme` does not count. A root `system` wrapper gets
  none, so it keeps the page's scheme (`spec:AST-066` FR16). A bundler that
  lowers `light-dark()` in the theme's stylesheet sets its switches where that
  stylesheet declares a color scheme, so it resolves the theme's tokens on each
  wrapper in that wrapper's own mode, a Theme nested in another included. With
  `light-dark()` kept, the rules repeat the wrapper's own color scheme, except
  on a `system` wrapper that sits inside such an element but is not a nested
  Theme in React, such as the Theme that draws a toast shown from a `system`
  Theme inside a forced one (`architecture:theme-application` INV3): it follows
  the reader's preference, as `component:Theme` FR2 states for its caller. A
  theme whose values do not depend on the scheme gets none of these rules.
  Runtime and built output write the same rules (INV2).

This record does not own:

- token names and defaults, including the meanings of theme-local names;
- `DefineThemeInput`, local-token enrollment and lineage, inheritance, or
  authoring precedence;
- which component parts and properties are public theme APIs; or
- provider nesting, root synchronization, and DOM observation after compilation.

## Change coupling

- Any change to how a web theme becomes CSS belongs in the shared compiler and
  is tested through both runtime mounting and CLI-built output. The Theme
  provider and CLI may mount or package compiled rules; they must not implement
  their own theme-to-CSS transformations.
- Adding or changing a guaranteed property path uses the target's exact
  `guaranteedProperties` declaration and adds representative compiler and runtime
  evidence that the property produces its promised effect on that target's
  anatomy part. Catalog membership alone is not a guarantee. If private expansion
  is needed, update the checked registry and component metadata in the same
  change.
- Adding or changing a public semantic custom property verifies direct runtime
  and built output, default/fallback behavior, and rejection of any private alias.
- Generic-property pass-through remains best effort and must not be documented or
  tested as a compatibility guarantee unless the component-theming record admits
  that property into the guaranteed set.
- Changing scope or layer output tests both source and distribution builds.
- Changing local-token emission or packaging verifies exact-name runtime/static
  parity, atomic failure, and preservation of built-theme lineage metadata.
- Changing adaptation output verifies authored block order, duplicate conditions,
  root-restoring writes, media-surface precedence, derived component lowering,
  and source/built extension parity.
- The CLI and core version independently, so a CLI that compiles adaptations
  against a core that does not is a supported pairing rather than a broken
  install. That pairing is bounded to the adaptation capability, not a general
  compatibility scheme for arbitrary older cores: a theme with no adaptation
  intent builds and emits the same CSS it always did, while valid rules, a custom
  width map, and present-but-malformed adaptation metadata all count as intent
  and fail with `ERR_CORE_INCOMPATIBLE` before any output is generated. A
  complete default width map with no rules is a no-op on both paths, because that
  is what core writes onto every resolved theme and every shipped built theme.
  Neither path may emit CSS with adaptation rules missing. Intent is read from
  resolved metadata when available; because a core that predates adaptations
  erases it, the build also records each raw `defineTheme()` input and associates
  it with the theme it produced. Only the selected theme's lineage decides, so an
  unused adaptive theme elsewhere in the graph does not fail a plain build. If
  that selected lineage contains an unobserved source package — whether the
  async fallback bypassed interception or CommonJS reached a core namespace that
  could not be wrapped — the build fails closed. Built package artifacts remain
  observable through their retained metadata. Captured raw typography, color,
  radius, and motion metadata is also retained when the old core omits `__axes`,
  so a current-core child extending the artifact resolves partial adaptation
  axes exactly as it would from source. Generated CSS is identical across the
  two cores for a theme with no adaptation intent; generated JavaScript and
  `@generated` provenance may differ because they record resolved metadata and
  the core version, so `--check` can legitimately report drift after an upgrade.
- Adding a platform compiler names the shared concepts it supports and tests
  that they keep the same meaning. Unsupported concepts fail clearly instead of
  disappearing.
- Declaration-boundary changes verify positive and negative scanner cases, local
  dropping with surviving neighbors, legacy token generation, and runtime/build
  parity across tokens, local tokens, variants, pseudo states, media surfaces,
  adaptations, inheritance, and Heading fallback rules. Collector tests verify
  append-only text, unchanged CSS with/without a collector, and build receipts.
- Build packaging may change without changing compiled theme behavior.

## Owning code

- `generateThemeRules.ts` owns the web compiler and canonical CSS output,
  including portable and theme-local declarations in the same scoped block.
  Every theme rule whose key contains `:hover`, compound keys included,
  compiles inside `@media (hover: hover)`, so a theme's hover applies only
  where the primary input can hover. A themed `:active` follows the press
  model (`spec:AST-094` FR11).
- `Theme.tsx` mounts compiled CSS for themes that were not built ahead of time.
- `derivedVarRegistry.ts` owns checked mappings from guaranteed public properties
  to private component variables. A style key's pseudo-class blocks (`:hover`)
  lower like its resting rule (derived variables, `replaces`, container
  padding) at the root, in adaptations and on media surfaces, after the
  boundary check (INV13) reads their declarations as authored; a
  pseudo-element block (`::before`) is another box and is written as authored.
- Component `.doc.mjs` `theming.derived[]` mirrors those mappings;
  `theming.vars[]` distinguishes reviewed public semantic variables from private
  implementation variables.
- `packages/cli/api/theme/build/build.mjs` saves and packages compiled CSS. Its
  private-variable diagnostic is currently non-blocking; rejecting that input is
  a named conformance gap, not existing enforcement. It also owns the
  adaptation-capability check for the installed core: baseline generation is
  required, and `generateAdaptationCSS` is demanded by valid or malformed
  adaptation intent in authored, resolved, or built input.
  `core-interception.mjs` owns capturing authored input and its generative axes:
  it hands the loading theme a core whose `defineTheme` is wrapped to record each
  raw input against the theme it returned, and reports loader paths it could not
  cover so erased intent never passes as clean.
- Future platform compilers consume the same `DefinedTheme` behind this boundary.

## Deciding specs

AST-006 decisions 2 and 4, as amended on 2026-09-12, establish
prefix-independent local-token names and atomic shared validation for enrolled themes.
AST-012 decisions 3 and 4 establish ordered adaptation blocks and source/built metadata
parity. AST-087 decisions 2 and 9 establish function icon entries and the finite,
theme-level variant list that built resolution and icon-artwork tooling use. The system owner separately selected one definition with platform-specific
outputs and the guaranteed, best-effort, public-semantic, and private implementation
tiers.

## Verification

| Invariant        | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Failure signal                                                                                                                                                                                                                                                                                                                                                                         |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| INV1, INV2, INV3 | Compiler imports and runtime/build comparison fixtures                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Runtime and build use different theme-to-CSS logic or produce different web rules                                                                                                                                                                                                                                                                                                      |
| INV4             | `generateThemeRules.test.ts` and source/distribution cascade tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Scope or layer order differs by output path                                                                                                                                                                                                                                                                                                                                            |
| INV5             | Existing per-property fixtures (partial; gap below)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | A guaranteed property compiles but does not produce its promised observable effect                                                                                                                                                                                                                                                                                                     |
| INV6, INV7       | Existing registry and CLI public-variable tests (partial)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Private variables become authorable, or a reviewed public semantic variable fails build/runtime                                                                                                                                                                                                                                                                                        |
| INV8             | Component target metadata and compatibility review                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Successful generic emission is treated as a guaranteed public behavior                                                                                                                                                                                                                                                                                                                 |
| INV9, INV10      | Platform compiler tests when another compiler ships                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | CSS details enter shared authoring, or shared theme intent silently disappears                                                                                                                                                                                                                                                                                                         |
| INV11            | `defineTheme.test.ts` and `build.test.mjs` local-token fixtures                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Runtime/static output rewrites a local name, disagrees, or leaves partial output after failure                                                                                                                                                                                                                                                                                         |
| INV12            | `themeAdaptations.test.ts` and CLI adaptation build fixtures                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Rule blocks merge/reorder/drop, surfaces lose precedence, or runtime/static CSS diverges                                                                                                                                                                                                                                                                                               |
| INV12            | `build.media-lowered-scheme.test.mjs` (every published theme built and lowered by lightningcss) and the `onMediaTokens.test.ts` scheme-dependent replay cases                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | A token inside a light or dark media surface keeps the page's scheme after `light-dark()` lowering, a re-declared value differs from the root's, or a reference to a surface token takes the surface's value                                                                                                                                                                           |
| INV18            | `colorModeBlocks.test.ts` output tests, `build-theme.color-mode-blocks.test.mjs` (CLI-built CSS), and `colorModeBlocks.a11y.chromium.spec.ts` (the ColorModeBlocks story: the Theme's mode, system preference, a mode that is neither, nested Theme, media surfaces one and more deep, explicit Text and Heading props alike at the root and on a surface, a press, Pagination's current page and a text field's status border kept in the other mode)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | A mode block applies in the other mode, overrides a base-layer rule there, or changes CSS for a theme without blocks beyond INV21's dark-page rules                                                                                                                                                                                                                                    |
| INV19            | `generateThemeRules.test.ts` (the scope-root font rule), `reset.test.ts` (the `html` font rule, no font on `body`), and `reset.font.a11y.chromium.spec.ts` (a label measured in a span in `body` has its drawn width in the theme root; a page with no token keeps its font)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Text measured or drawn in `body` uses a different font from the token at the page root, or a page with no token changes font                                                                                                                                                                                                                                                           |
| INV20            | `ThemeInheritedText.a11y.chromium.spec.ts` (inherited text draws at 14px under Core's default scale and at a theme's own body size), `Theme.test.tsx` (the wrapper's body leading) and `reset.test.ts` (no font size on `html` or `body`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Text inside a Theme with no size or line height of its own                                                                                                                                                                                                                                                                                                                             |
| INV21            | `generateThemeRules.test.ts` ("a media surface that flips with the page") and `Toast.mediaFallback.test.tsx` (server markup under a system, a forced and a non-flipping theme)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | A system-mode page's first paint draws a flipping surface on the wrong side, or a theme whose surfaces keep their side gains dark-page rules                                                                                                                                                                                                                                           |
| INV22            | `controlBorderFallback.test.tsx` (border only, control only, both, neither, `extends`, a Theme inside a Theme, an adaptation rule, an `onDark` surface, a border that refers to the control edge at the root and in an adaptation rule; for a color-seed theme: neither token, an authored root border, a border that refers to the control edge at the root and in a rule, an `onDark` surface border, a rule border, and a theme extending a seed theme; two adaptation rules that can match together: a later plain border after a rule that reads the edge, a rule before a later one that reads the edge, with a seed and with no root edge, and the root's edge kept, even alone, by a rule whose border could reach the edge through another rule: one that changes a token the border reads, one whose border reads a token another rule sets, and two rules that reach the edge only together) and `build-theme.control-border.test.mjs` (CLI-built: border only, control only, both, neither, a seed theme with an authored border) | A set control edge loses to the border, a derived edge escapes its scope, surface or rule, a seed theme's edge is lost where no border derives, or runtime and built output differ                                                                                                                                                                                                     |
| INV23            | `build-theme.variants.test.mjs` (root, onDark, onLight, inheritance, icon-only and empty themes, static import), `build.family.test.mjs` (family output)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | A single-theme module omits `themeVariants`, its entries differ from the component prop values that `.variants.d.ts` adds, or a family module exports or declares it                                                                                                                                                                                                                   |
| INV24            | Compiled-theme tests with a shared and an own rule in both orders, in an extended theme, in a color-mode block, and in an adaptation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | A shared rule wins over a component's own rule of the same weight in one block, or an adaptation's rule loses to a root rule of the same weight                                                                                                                                                                                                                                        |
| INV25            | `generateThemeRules.test.ts` ("color scheme rules for a build that lowers light-dark()"); `ThemeNestedColorValues.a11y.chromium.spec.ts` ("where a build lowers only the theme's stylesheet", the ListInput theme matrix and the ColorScheme stories, a light and a dark reader); `ThemeColorScheme.a11y.chromium.spec.ts` (a toast shown from a `system` Theme inside a forced one); partitions: a light, a dark and a light-in-dark wrapper, a `system` wrapper under a forced one, a root `system` wrapper, a root `system` wrapper inside a host element with `data-theme`, a theme with no scheme-dependent value, a theme whose `light-dark()` is only in a component override                                                                                                                                                                                                                                                                                                                                                          | A wrapper whose theme tokens resolve in the page's mode under lowering, a root `system` wrapper that gains a scheme, rules for a theme with no scheme-dependent value, no rules for a theme whose `light-dark()` is only in a component override, a root `system` wrapper inside a host element's `data-theme` that follows the reader, or a toast that keeps the page's scheme fails. |
| INV13, INV14     | Declaration scanner, generator, Theme mounting, CLI receipt tests, and the existing theme-family Chromium guard                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | One unsafe declaration corrupts neighbors, valid CSS changes, legacy token generation crashes, or reporting changes CSS                                                                                                                                                                                                                                                                |
| Built themes     | Theme and CLI build tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Runtime recompiles a built theme, or built output omits canonical rules                                                                                                                                                                                                                                                                                                                |
| INV15            | CLI build fixtures with function entries, slot functions, a variant list, and an inherited entry under a replaced list, compared with runtime resolution                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Built and runtime icons differ, a function is dropped silently, or tooling enumerates a variant an entry cannot receive                                                                                                                                                                                                                                                                |
| INV16            | Root, adaptation, media, nested-theme, and CLI-built status-alias fixtures                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | A generated role escapes its source scope, overrides an authored role, changes cascade meaning, cycles, or differs by output path                                                                                                                                                                                                                                                      |
| INV17            | A minimal custom theme that sets only its four status fills, compiled at runtime and through the CLI build, plus themes that set a light fill, a grey fill, an unresolved fill, an unresolved card surface, only a surface, only a hue text token, a fill only inside an adaptation rule, and one that `extends` a theme setting a status role, each also read through non-CSS resolution                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | A content or text role is missing, misses an INV11 floor in light or dark mode, is grey, ignores a value the theme set, or differs between runtime, build, and non-CSS resolution; an icon or border role does not follow the text role; a fill is derived; or an inherited role is derived again                                                                                      |

## Known conformance and verification gaps

Inside an `onDark`/`onLight` media surface, which sits on content the compiler
cannot measure, a status fill the theme sets there gets its derived content, but
its text and pale-fill content reach their roles as INV16 aliases rather than
derived values. Inside adaptation rules, each rule's derived
values combine the root with that rule alone, so rules that match together and
each set a measured colour do not yet derive from their combination.

Declaration-boundary enforcement and the warnings-array collector in INV13–INV14
are accepted but not yet shipped. Their verification obligations above describe
implementation acceptance, not existing enforcement.

Prefix-independent `localTokens` key acceptance is accepted but unshipped. The current
compiler still requires the original theme-derived prefix and uses that prefix to
classify local references. Until implementation lands, INV11's prefix-independent
clauses are current authority but not enforcement; exact-name emission and the existing
enrollment, owner, lineage, collision, cycle, and legacy-unenrolled behavior remain
shipped.

The remaining invariants above describe the approved current contract. The following
shipped behavior does not yet conform and must not be treated as enforcement:

- **Private author input is not rejected end to end.** `themeBuild` reports direct
  `--_*` values as errors in its receipt/log, but continues compiling and emits
  them. Its validation checks only the top-level declarations under
  `components`; nested pseudo declarations and media-surface components bypass
  it. Runtime `defineTheme` has no equivalent validation and accepts them. The
  follow-up must reject direct private variables recursively before CSS
  generation across both paths and prove runtime/static parity.
- **Guaranteed-property coverage is not machine-complete.** The shared catalog is
  normative, but the component-doc schema has no per-target
  `guaranteedProperties` declarations. CI therefore cannot prove that a target
  rationally supports its selected catalog subset or reviewed additions. The
  follow-up must add and migrate that metadata, then fail when a declared
  target/property pair lacks both output-path and observable runtime evidence.

These invariants are the approved rules governing implementation and review. The
nonconformities above are shipped defects against that contract, not proposed
behavior.
