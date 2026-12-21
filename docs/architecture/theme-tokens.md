---
schema_version: 1
template_version: 1
kind: architecture
id: architecture:theme-tokens
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-08-30
owners: [cixzhang, imdreamrunner]
applies_to:
  [
    packages/core/src/theme/tokens.stylex.ts,
    packages/core/src/theme/tokens.ts,
    packages/core/src/theme/statusRoleDefaults.ts,
    packages/core/src/theme/localTokens.ts,
    packages/core/src/theme/domainTokens/,
    packages/core/src/theme/syntax/,
    packages/cli/assets/theme.template.ts,
  ]
verified_by:
  [
    packages/core/src/theme/tokens.test.ts,
    packages/core/src/theme/contrast.test.ts,
    packages/core/src/theme/defineTheme.test.ts,
    scripts/check-theme-template.test.mjs,
    scripts/generate-token-docs.mjs,
    packages/core/src/theme/syntax/tokens.test.ts,
    packages/core/src/theme/__tests__/ThemeNestedSyntaxValues.a11y.chromium.spec.ts,
  ]
deciding_specs: [spec:AST-006/DEC-1, spec:AST-006/DEC-5]
---

# Theme token architecture

<!-- review-applicability:v1 -->

```json
{
  "scope": "global",
  "triggers": {
    "tokens": [
      "INV1",
      "INV3",
      "INV4",
      "INV6",
      "INV8",
      "INV9",
      "INV10",
      "INV11",
      "INV12",
      "INV19",
      "INV20",
      "INV21"
    ]
  }
}
```

This record defines the semantic token vocabulary that components, themes,
documentation, and non-CSS consumers share.

## Purpose

A theme author and a component author should refer to the same stable semantic
names. Changing a default theme, resolving a token in JavaScript, or generating
consumer documentation must not create a second token vocabulary.

## System model

Core tokens are declared as paired exports in `tokens.stylex.ts`:

- `*Defaults` objects hold default CSS values.
- `*Vars` objects are created from those defaults with `stylex.defineVars` and
  are what component styles consume.
- `defineTheme` combines the core defaults into the complete theme token type.
- `tokenVar`, `tokenVars`, `resolveThemeToken`, and `resolveThemeTokens` expose
  the same vocabulary to canvas, SVG, charts, tests, build tools, and other
  non-StyleX consumers.

Syntax-highlighting and data-visualization tokens are domain layers. They remain
separately importable so applications that do not use those domains do not need
their implementation modules, while `domainTokenDefaults` makes their names
available to theme validation and resolution. Built-in syntax tokens resolve
in each region whose Theme sets Core color tokens (`architecture:theme-application`,
`component:Theme` FR1); an explicit SyntaxTheme, outer or inner, still applies.
Gap: in a build that lowers `light-dark()`, CSS that reads one of the six
mode-dependent data tokens (`--color-data-neutral` and `--color-data-gray-1` to
`--color-data-gray-5`) inside a nested Theme gets the page's color mode, because
only the page root declares them. Charts resolve data colors in script from the
nearest Theme and its mode, so they are not affected.

The CLI theme template and generated token documentation are projections of
this vocabulary. They do not define additional tokens.

Theme-family-local tokens are a separate enrolled map. They may reuse the
existing token value shape, but they do not enter `TokenName`, defaults,
`tokenVar`, `tokenVars`, `resolveThemeToken`, `resolveThemeTokens`, generated
portable documentation, or Core component source. A name cannot be present in
both portable `tokens` and `localTokens` because CSS and non-CSS resolution would
then have contradictory winners.

## Boundaries and invariants

- **INV1 — `defineVars` declarations are canonical.** A core token name and its
  default originate in `tokens.stylex.ts`; projections do not introduce names.
- **INV2 — Defaults and typed variables move together.** Each core token family
  has one `*Defaults` object and matching `*Vars` export.
- **INV3 — Token names describe semantic roles.** Components consume purpose-led
  names such as text, surface, spacing, and motion roles rather than embedding a
  theme's raw palette choices.
- **INV4 — Mode-relative defaults remain one token.** A semantic role that varies
  by color mode uses a supported `light-dark()` or tuple value instead of
  creating unrelated light and dark token names.
- **INV5 — Domain layers are explicit.** Syntax and data tokens are available to
  theme authoring and resolution without being folded into the core component
  token module.
- **INV6 — Non-CSS consumers resolve the same graph.** JavaScript helpers follow
  token references and supported color expressions instead of maintaining a
  second set of resolved values.
- **INV7 — Projections cannot drift silently.** Theme-template inventory and
  generated token docs change with the canonical family or fail validation.
- **INV8 — Theme-local names stay non-portable.** Enrolled local declarations
  remain outside the canonical vocabulary, typed helpers, generated portable
  documentation, and Core component dependencies.
- **INV9 — Spacing tokens are rem.** The core `--spacing-*` defaults are `rem`
  values (`--spacing-N` is `N × 0.25rem`; `--spacing-4` is `1rem`, 16px at the
  default root), so gaps, padding, and margins built from them follow the
  reader's root font size the way the type scale does. One rule covers every
  surface: a spacing step is `rem` unless a theme documents that step as a
  `px` exception. A theme that overrides steps writes `rem`; a generator of
  spacing steps (the CLI theme templates, which copy a first-party theme
  verbatim, and the docsite playground theme editor's ramp) emits `rem`, and
  reproduces a theme's documented `px` exception only because the theme
  declares it. Values an author writes in a custom theme are honoured as
  written, never converted. Non-CSS consumers (`useTheme().token()`,
  `resolveThemeToken()`, `tokenDefaults`) return the token's value with its
  unit; code that needs pixels resolves the value against the root font size
  instead of parsing a number.
- **INV10 — Astryx's colour token names follow one grammar.** The grammar
  governs only the colour tokens Astryx defines: the Core `colorDefaults`, the
  domain-layer defaults, and the tokens Astryx's first-party themes set from
  that vocabulary. It does not govern names Astryx does not define, such as a
  product's or application's own CSS variables, a theme author's extensions or
  local tokens (INV8), or another design system's tokens. Every colour token
  Astryx defines takes one of five shapes:
  1. `--color-<property>-<role>`: a colour for one paint property. The property
     is `text`, `icon`, `background`, or `border`. The role is an emphasis
     (`primary`, `secondary`, `disabled`, `emphasized`), an intent
     (`--color-text-accent`), a surface (`surface`, `body`, `card`, `popover`,
     `muted`, `inverted`), a hue (`--color-text-green`), or `control`, the
     edge of a form control (`--color-border-control`; see its guidance under
     Boundaries and invariants).
  2. `--color-<intent>`: the intent's own colour. The intents are `accent`,
     `neutral`, `info`, `success`, `warning`, and `error`.
  3. A shape-1 or shape-2 name with one variant suffix: `-muted` (the pale
     form), `-emphasized` (the strong form), `-hover` or `-pressed` (an
     interaction state), or `-inverted` (for an inverted surface).
  4. `--color-on-<fill>`: content placed on a fill, where `<fill>` is a shape-2
     or shape-3 intent name, `dark`, or `light`. `--color-on-<intent>` is
     content on the intent's own colour; a `-muted` fill pairs with its own
     `--color-on-<intent>-muted`.
  5. `--color-<domain>-…` for a domain layer under INV5: `--color-data-*` and
     `--color-syntax-*`.

  The role-less utility names `--color-border`, `--color-overlay` (with its
  `-hover` and `-pressed` states), `--color-shadow`, `--color-skeleton`,
  `--color-track`, and `--color-tint-hover` keep their names. A new name adds
  no group segment (such as `status`), no other property word (such as
  `foreground`), and no property suffix (such as `-text`). Tailwind keys are a
  projection outside this grammar: a key may alias a token under a shorter or
  utility-specific name, such as `text-status-<status>` for
  `--color-text-<status>`, and it never adds a CSS variable.

- **INV11 — Semantic status roles are surface-specific.** Each status (`info`,
  `success`, `warning`, `error`) has these roles on three surfaces, named under INV10:
  - `--color-<status>` is the strong status fill. Content on it uses
    `--color-on-<status>`, at 4.5:1 or more; that content may be light or dark.
  - `--color-<status>-muted` is the pale status fill. Content on it uses
    `--color-on-<status>-muted`, at 4.5:1 or more where the fill sits on the
    default surface.
  - `--color-text-<status>` is status text on the default page and card
    surfaces, at 4.5:1 or more against them. `--color-icon-<status>` and
    `--color-border-<status>` are status icons and status borders on those
    surfaces. Each defaults to `--color-text-<status>`; an Astryx theme that
    sets its own keeps it at 3:1 or more against the same surfaces. A strong
    fill is not status text: on the page, components use the text role.

  Info is a status like the others and is independent of the accent: no Info
  role defaults to an accent token. `--color-info`, `--color-info-muted`, and
  their content roles are new names; the v0.0.8 upgrade transform still
  rewrites pre-v0.0.8 uses of `--color-info` and `--color-info-muted` to the
  purple hue tokens that replaced them, which affects only projects upgrading
  from before v0.0.8.

  Every status fill and status text colour is chromatic: no Core default,
  first-party theme, or value derived under `architecture:theme-compilation`
  INV17 paints one in a neutral grey, near-black, or near-white. The contrast
  floors and the chromatic rule bind Core's defaults, Astryx's first-party
  themes, and derived values in light and dark mode; a value a third-party
  theme sets is that theme's own. Components select the role from the surface
  instead of using one colour for every job. When a theme does not set a
  content or text role, theme generation derives it
  (`architecture:theme-compilation` INV17). The generated token documentation
  describes each status role in one line: the surface it serves and the token
  it pairs with.

  In forced-colors mode the browser's system colours replace every status role:
  status text, icons, and content on a fill render in `CanvasText`, and fills
  render in `Canvas`. Status therefore never depends on colour there. Each
  status keeps its non-colour cue (a label, an icon, or text), and a strong or
  pale status fill keeps a visible `CanvasText` border so its shape survives.

  Tailwind projects each status by paint property: text-like utilities
  (`text-`, `decoration-`, `placeholder-`, `caret-<status>`) read the status text
  role, line-like utilities (`border-`, `divide-`, `outline-`, `ring-<status>`)
  read the status border role, and fill-like utilities (`bg-`, `accent-`,
  `fill-`, `stroke-<status>`, shadow colours, and gradients) are the strong
  fill. Tailwind also projects `bg-<status>-muted`, `text-on-<status>`,
  `text-on-<status>-muted`, and `text-status-<status>`, kept as an alias of the
  status text role; like every Tailwind key, these alias the tokens and add no
  CSS variable.

- **INV12 — The stock accent pair meets 4.5:1.** `--color-on-accent` on
  `--color-accent` meets 4.5:1 in light and dark mode in Core's defaults.
- **`--color-border-control` guidance.** This is guidance, not an
  invariant. `--color-border-control` is the fallback resting edge for field
  shells and checkbox and radio boxes. Whether a rendered control needs a 3:1
  edge is decided per control, in context, by `design:non-text-contrast` DR3
  and DR6. A theme author should check each control's identifying cue, not the
  token alone. Other borders keep their lighter roles (`--color-border` or
  `--color-border-emphasized`) (DEC-2).
- **INV14 — Secondary text reads on the stock palette tints.** In Core's
  defaults and in every theme built from a colour scale, `--color-text-secondary`
  meets 4.5:1 on each default `--color-background-<hue>` tint, painted over
  the default surface and over the page body, in light and dark mode. A value
  a hand-written theme sets is that theme's own. Core's light default,
  `#445564`, has the hue and chroma of `--color-icon-secondary` (`#4E606F`)
  and is the smallest drop in CIE L* that meets 4.5:1 on every default tint.
  The lowest pair is `--color-background-gray` over the page body (4.52:1).

This record does not own:

- the `defineTheme` input shape, generated scales, or precedence;
- local-token names, meanings, enrollment, ownership, lineage, and emission;
- mounting, nesting, color-mode selection, or runtime theme observation;
- turning a normalized theme into scoped CSS and build files;
- component-specific targets, visual states, or private derived variables.

Those concerns belong to separate theming architecture records so a token change
does not silently change authoring, runtime, compiler, or component contracts.

- **INV19 — Core styles pick from tokens.** A Core component style uses a token
  for every color, space, size, radius, shadow, type, and motion value; it
  writes no hard-coded value, except component-local geometry that
  `architecture:component-style-authoring` allows as a named component design
  decision, and except a value another current record keeps out of theme
  control, such as the reduced-motion caps of `design:reduced-motion` DR2 and
  DR4. Each use names the semantically correct role for that part (INV3), so a
  theme built on Core knows which token it sets. INV19 gap: Core styles still
  write literal animation and transition durations, delays and easings, and the
  sortable Table header and the chat composer input write a literal font size or
  line height.
- **INV20 — A semantic token's meaning is stable.** Adding, removing, or
  renaming a semantic token, or changing what it means, can break the themes built
  on Core. Such a change needs an engineering owner's review (DEC-9). A Core
  component may move a part to another existing token when the new token's meaning
  fits that part (INV19).
- **INV21 — A theme sets any value.** A theme package sets values and overrides
  for any token as it chooses, within INV9 (rem spacing) and INV11 (chromatic
  status roles). That is a design-only change (DEC-9).

## Change coupling

- Adding, removing, or renaming a core `*Defaults` family updates its `*Vars`
  export, the combined `TokenName`/defaults surface, the CLI template inventory,
  generated token docs, and drift tests together.
- Adding or changing a domain token updates that domain's defaults and exported
  name type; the aggregate domain map remains the validation bridge.
- Renaming or removing a released token is a compatibility decision, not a
  mechanical cleanup. Consumers may use its CSS custom-property name directly.
- Changing a default value is a visual behavior change and requires real-browser
  evidence for representative light/dark, status, and high-contrast surfaces.
- Changes to JavaScript resolution preserve CSS cascade semantics for supported
  references and color expressions; unsupported expressions remain intact
  rather than being guessed.
- Adding a portable colour token chooses its name under INV10; a role the
  grammar cannot name changes INV10 first.
- Adding a theme-local name does not update portable defaults, name types,
  helpers, or generated token docs. Authoring validation rejects a duplicate
  across `tokens` and `localTokens` before the compiler or helpers can disagree.

## Owning code

- `packages/core/src/theme/tokens.stylex.ts` owns core token names, defaults, and
  StyleX variables.
- `packages/core/src/theme/domainTokens/` and
  `packages/core/src/theme/syntax/tokens.ts` own domain vocabularies. The
  syntax vocabulary is nineteen slots: thirteen token colours, the code
  background, the three diff row paints, and the two diff marker colours.
  `--color-syntax-added` and `--color-syntax-removed` default to
  `--color-success-muted` and `--color-error-muted` at 25% strength
  (`color-mix` with transparent); `--color-syntax-diff-header` defaults to
  `--color-background-muted` in the default syntax theme and, in a defined
  syntax theme that leaves it unset, to `transparent` (the header row sits on
  that theme's own syntax background with its `punctuation` text); `--color-syntax-added-marker` and
  `--color-syntax-removed-marker` (the line number and the glyph of a
  changed row) default to `--color-text-green` and `--color-text-red` in the
  default syntax theme, and in a defined syntax theme that leaves them unset
  they take that theme's `--color-syntax-punctuation`. The added and removed
  row paints keep their defaults in every theme that does not set them.
- `packages/core/src/theme/defineTheme.ts` aggregates token types/defaults for
  validation and authoring; it does not become a second token source.
- `packages/core/src/theme/tokens.ts` owns server-safe references and resolution.
- `packages/core/src/theme/localTokens.ts` enforces the boundary between the
  portable and enrolled local maps; it does not add local names to this
  vocabulary.
- `packages/cli/assets/theme.template.ts` and generated token docs are checked
  projections for theme authors and consumers.

## Deciding specs

AST-006 decisions 1 and 5 establish that theme-local names are additive,
theme-family contracts rather than portable Astryx tokens. The existing portable
vocabulary and helper architecture remain unchanged.

### DEC-1 — Spacing follows the root font size

**Decider:** `cixzhang`, `2026-10-12`

Spacing tokens are `rem`. A reader who raises the browser's root font size gets
proportionally larger gaps and padding, so text does not tighten inside boxes
that stay in pixels; at the default 16px root each step is `4px × step`.
`defineTheme` has no spacing base unit: it takes spacing only as per-step token
overrides (`architecture:theme-authoring-contract` owns that input). Two
surfaces generate spacing steps and both emit `rem` under INV9's one rule: the
CLI's theme templates, which copy a first-party theme's steps verbatim, and the
docsite playground's theme editor, which derives a ramp from a base step and
exports it as `defineTheme` source. The visual gate's probe theme pins
`--spacing-4` in `px` on purpose, to prove a token value flows through; it is a
test fixture, not a generator, and keeps its pin. Theme authors keep control: a
theme may pin a step in `px` as its documented exception, and author-written
values are never rewritten. Costs accepted with the decision: fixed-width table columns lose
room to larger padding at very large roots; a theme whose pinned `px` steps are
its documented exception does not follow the root for those steps; and code
that parses a spacing token as a pixel number reads the wrong value, which no
codemod can find.

Rejected: keeping spacing in `px` while type is `rem` (text grows into fixed
boxes); converting author-written `px` in custom themes (a theme's own
decision).

### DEC-2 — Form controls get their own border role

**Decider:** `cixzhang`, `2026-11-13`

> "New control-border role" — Owner decision, 2026-11-13 (Cindy)

A field shell and a checkbox or radio box use their own border role,
`--color-border-control`. A component's rendered resting edge may differ from
the fallback; its necessity and any independent-cue exemption follow
`design:non-text-contrast`. The token role
does not declare that an edge is always necessary. Cards, dividers and other
surfaces keep their lighter roles (`--color-border` or
`--color-border-emphasized`).

Rejected: raising `--color-border-emphasized` to 3:1, because about twenty other
surfaces would darken with it.
Rejected: pointing fields at `--color-border-gray`, because it ties fields to
badge theming and does not reliably provide the contrasting control-edge
fallback.

Amended `2026-12-16` (Cindy): "we probably dont need that test at all. Control
broder colors probably shoild just have some guidance attached". No contrast
floor binds the token itself; the `--color-border-control` guidance under
Boundaries and invariants replaces the former INV13.

### DEC-9 — Design owners change design within the token heuristics

**Reference:** `architecture:theme-tokens/DEC-9`
**Decider:** `cixzhang`, `2026-12-21`

> "What i want for design is they should be able to self merge any design only
> updates. If [a design owner] wants to adjust what colors are used thats fine.
> Theres just some standard design heuristics id like them to follow: no hard
> coded values, always pick from tokens, at the core layer tokens used should be
> semantically correct so themes built on top of core have a clear
> understanding of what token to use there — semantic whould be reasonably
> stable and changing it could be breaking so be careful here, at the theme
> level they can set values and overrides however they like and that's safe."
> — Owner direction, 2026-12-21 09:57 PT (Cindy)

> "Any doc updates and example updates are low risk and ok for codebunny to
> approve design owners so they can self merge" — Owner direction,
> 2026-12-21 09:57 PT (Cindy)

A design owner may change a theme's values and overrides, Core's default token
values while each token keeps its meaning, which existing token a Core component
uses for a part when that token's meaning fits, design and theme records, and
docs, stories, and examples, without an engineering owner's review, except for
what `architecture:knowledge-contracts` DEC-14 keeps with an engineering owner.
INV19 to INV21 are the heuristics. A change to a semantic token's set or meaning
stays an engineering-owner review (INV20). The component-local geometry rule in
`architecture:component-style-authoring` is unchanged, and INV9 and INV11 still
bind themes.

## Verification

| Invariant                    | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Failure signal                                                                                                                                                                                                                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| INV1, INV2, INV7             | `scripts/check-theme-template.test.mjs` and token-doc generation check                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | A token family exists without a matching author-facing inventory or generated documentation                                                                                                                                                                                    |
| INV5                         | Domain-token exports and theme-generation tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Domain names disappear from validation or require importing unused domain implementation                                                                                                                                                                                       |
| INV6                         | `packages/core/src/theme/tokens.test.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | JavaScript resolution disagrees with defaults, mode selection, references, or supported color expressions                                                                                                                                                                      |
| INV8                         | `defineTheme.test.ts`, template checks, and token-doc generation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | A local name enters portable helpers/docs or can conflict with a portable declaration                                                                                                                                                                                          |
| INV9                         | `tokens.test.ts` (core defaults), `SpacingRootFontSize.a11y.chromium.spec.ts` (real-Chromium root font size), each overriding theme's `*Theme.spacing.test.ts`, `check-cli-theme-bundle.test.mjs` (bundled copies byte-equal to the packages), `theme-concentricity.test.ts` (playground ramp read in rem)                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | A spacing step in `px` that no theme documents as its exception: a core default, a theme override, a bundled copy, or a generated ramp step                                                                                                                                    |
| INV10                        | `tokens.test.ts` name check over Astryx's own `colorDefaults` and `domainTokenDefaults` only                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | A colour token Astryx defines fits none of the five shapes                                                                                                                                                                                                                     |
| INV11                        | `scripts/check-muted-status-contrast.test.mjs` (resolves global and Banner pale-surface role pairs), `scripts/check-badge-contrast.test.mjs` (resolves Core Badge defaults plus theme overrides), `scripts/check-status-text-contrast.test.mjs` (resolves `--color-on-<status>` on each strong fill, and `--color-text-<status>`, `--color-icon-<status>`, and `--color-border-<status>` against the surface and card tokens and checks that each status fill and text colour is chromatic in every first-party theme), `neutralTheme.test.ts` (pins reviewed role values and pairings), `tailwind-theme.test.ts` (pins the status utilities, including the released base ones), forced-colors assertions in the Badge, StatusDot, and Banner tests, and theme alias-generation tests | A status role is missing, mispaired, grey, routed to the wrong public utility, or falls below its contrast threshold in light or dark mode, a status fill loses its border in forced-colors mode, or a released status fill or utility changes value without a recorded reason |
| INV12                        | `packages/core/src/theme/contrast.test.ts` "the stock accent pair meets 4.5:1 in the light/dark theme" (current values: light `#0064E0`, dark `#0171E3`, label `#FFFFFF`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | The stock `--color-on-accent` on `--color-accent` falls below 4.5:1 in light or dark mode                                                                                                                                                                                      |
| INV14                        | `packages/core/src/theme/contrast.test.ts` resolves `--color-text-secondary` on each default palette tint over the surface and the page body for Core's defaults; `expandColorScale.test.ts` does the same over the generated surface and body for each representative colour-scale config                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `--color-text-secondary` falls below 4.5:1 on a default palette tint over the surface or the page body in either mode                                                                                                                                                          |
| INV19                        | In strict CI, `@astryx/no-hardcoded-styles` (an error) flags a top-level px or rem literal for `padding`, `margin`, their `Top`, `Right`, `Bottom`, `Left`, `Block`, and `Inline` forms, `gap`, or `borderRadius`; a px, rem, or em `fontSize`; a `lineHeight` that is a plain number with an optional px, rem, or em unit; a three-digit `fontWeight`; and a hex or `rgb()` `color`, `backgroundColor`, or `borderColor`. `@astryx/no-raw-color` (a warning) flags a raw hex or functional colour anywhere in Core source outside the theme folder. Every other value (em or conditional lengths, `Start`/`End` longhands, size, shadow, motion, named colours) is checked in review                                                                                                 | A Core component style writes a literal colour, space, size, radius, shadow, type, or motion value instead of a token, other than component-local geometry that `architecture:component-style-authoring` allows or a value another current record keeps out of theme control   |
| INV20                        | The token inventory and theme-template projection (INV7: `scripts/check-theme-template.test.mjs` and the token-doc generation check) show any added, removed, or renamed semantic token; review confirms an engineering owner reviewed it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | A semantic token is added, removed, renamed, or given a new meaning without an engineering owner's review                                                                                                                                                                      |
| INV21                        | INV21 grants a theme freedom within INV9 and INV11, which have their own rows; INV7's theme-template projection is its only other guard                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | None beyond INV9 and INV11                                                                                                                                                                                                                                                     |
| Syntax token regions         | `syntax/tokens.test.ts` (selector and every token), `Theme.test.tsx` "marks only a wrapper whose theme sets Core color tokens, for the syntax token rule", and `ThemeNestedSyntaxValues.a11y.chromium.spec.ts` with the CodeTheme "Nested Themes" story, as shipped and lowered                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Code in a nested Theme that sets Core color tokens shows the page's syntax colors, or a components-only nested theme, a SyntaxTheme inside a Theme, or a SyntaxTheme around one loses its syntax colors                                                                        |
| Released token compatibility | Type checking plus representative package/source builds                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | A released CSS variable or typed token name disappears without an explicit migration decision                                                                                                                                                                                  |
| Visual defaults              | Real Chromium examples in light, dark, status, and high-contrast contexts                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | A changed default produces unreadable or semantically inconsistent output                                                                                                                                                                                                      |
