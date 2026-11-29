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
      "INV12"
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
     edge of a form control (`--color-border-control`, INV13).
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
- **INV13 — A form control's edge meets 3:1.** `--color-border-control` is the
  edge of a field shell and of a checkbox or radio box, the edge that is the
  only cue to where the control is. It meets 3:1 against the default surface
  and the page body in light and dark mode in Core's defaults, and every
  Astryx theme template sets a value that does. A theme built from a colour
  scale gets a generated `--color-border-control` held at 3:1 or more against
  its own surface and body
  (`spec:AST-020` FR1; WCAG 2.2 SC 1.4.11). Other borders keep their own
  lighter roles (`--color-border` or `--color-border-emphasized`) (DEC-2).
- **INV14 — Secondary text reads on the stock palette tints.** In Core's
  defaults and in every theme built from a colour scale, `--color-text-secondary`
  meets 4.5:1 on each default `--color-background-<hue>` tint, painted over
  the default surface and over the page body, in light and dark mode. A value
  a hand-written theme sets is that theme's own. Core's light default,
  `#445564`, has the hue and chroma of `--color-icon-secondary` (`#4E606F`)
  and is the smallest drop in CIE L* that meets 4.5:1 on every default tint.
  The lowest pair is `--color-background-gray` over the page body (4.52:1).

- **INV15 — Hue text is page text.** `--color-text-<hue>` is coloured text
  on the default page and card surfaces, at 4.5:1 or more against them in each
  colour mode, and at 4.5:1 or more on its own `--color-background-<hue>` plate
  over those surfaces. It is not ink for a stronger plate. The floors bind
  Core's defaults and Astryx's first-party themes in light and dark mode; a
  value a third-party theme sets is that theme's own. A theme that needs ink
  for a plate stronger than its hue background defines a local token (INV8).
  Reported current gap: the dark values in the y2k, butter, and gothic themes
  are plate ink and fall below the page floor; bringing them to INV15 is a
  conformance follow-up, not part of this record change.

This record does not own:

- the `defineTheme` input shape, generated scales, or precedence;
- local-token names, meanings, enrollment, ownership, lineage, and emission;
- mounting, nesting, color-mode selection, or runtime theme observation;
- turning a normalized theme into scoped CSS and build files;
- component-specific targets, visual states, or private derived variables.

Those concerns belong to separate theming architecture records so a token change
does not silently change authoring, runtime, compiler, or component contracts.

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

A field's edge is often the only cue to where it is, so form controls take a
border role of their own, `--color-border-control`, held at 3:1 (INV13). Field
shells and checkbox and radio boxes use it. Cards, dividers and every other surface keep their own lighter edge
(`--color-border` or `--color-border-emphasized`), so in Core's
defaults and the theme templates only the controls darken. A theme built from
a colour scale gets a generated control edge held at 3:1 against its surface
and body.

Rejected: raising `--color-border-emphasized` to 3:1, because about twenty other
surfaces would darken with it.
Rejected: pointing fields at `--color-border-gray`, because it fails 3:1 in some
themes and ties fields to badge theming.

### DEC-3 — Hue text reads on the page

**Decider:** pending

A person reading coloured text, such as a field's status message, a syntax
token, or a schedule label, sees it on the page or a card. In some first-party
themes the dark value of `--color-text-<hue>` is ink for a strong plate, so it
is near-invisible on the page. The name's grammar (INV10) already says it is
text for the `text` paint property, so it follows the same floor as status
text (INV15). One value works on the page and on the translucent hue plate.

Rejected: reading `--color-text-<hue>` as plate ink and moving page text to
status roles, which renames the meaning of a released token and leaves every
current page use wrong.

### DEC-5 — A colour pair a theme breaks is reported, and accent content is derived

**Decider:** pending

A theme author who tunes one colour by hand, such as a darker dark-mode
accent, can silently drop the paired label below its floor. Nothing tells
them, and people see unreadable buttons. Theme generation already derives
status content when a theme sets only the fill
(`architecture:theme-compilation` INV17). It now derives `--color-on-accent`
the same way, and the compiler reports any pair below its floor
(`architecture:theme-compilation` INV22). The same applies on media
surfaces: unset accent text and icon colours there follow the surface's
content colour, so a theme that authors one accent value for both modes no
longer keeps it on a media band where it can fail contrast. A value the theme sets still wins,
and output does not change because of a report.

Rejected: documentation only, which leaves the failure invisible until someone
measures pixels. Rejected: rewriting a theme's own value to meet the floor,
which overrides the author's decision.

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
| INV13                        | `packages/core/src/theme/contrast.test.ts` resolves `--color-border-control` against the surface and the page body in light and dark for Core's defaults, each theme template and a colour-scale theme                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `--color-border-control` falls below 3:1 against the surface or the page body in either mode, for any of them, or a colour-scale theme emits no `--color-border-control`                                                                                                       |
| INV14                        | `packages/core/src/theme/contrast.test.ts` resolves `--color-text-secondary` on each default palette tint over the surface and the page body for Core's defaults; `expandColorScale.test.ts` does the same over the generated surface and body for each representative colour-scale config                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `--color-text-secondary` falls below 4.5:1 on a default palette tint over the surface or the page body in either mode                                                                                                                                                          |
| INV15                        | A contrast check over Core's defaults and every first-party theme in light and dark mode: each `--color-text-<hue>` against the default page and card surfaces and over its own `--color-background-<hue>` plate                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | A hue text value below 4.5:1 on the page, on a card, or on its plate                                                                                                                                                                                                           |
| Syntax token regions         | `syntax/tokens.test.ts` (selector and every token), `Theme.test.tsx` "marks only a wrapper whose theme sets Core color tokens, for the syntax token rule", and `ThemeNestedSyntaxValues.a11y.chromium.spec.ts` with the CodeTheme "Nested Themes" story, as shipped and lowered                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Code in a nested Theme that sets Core color tokens shows the page's syntax colors, or a components-only nested theme, a SyntaxTheme inside a Theme, or a SyntaxTheme around one loses its syntax colors                                                                        |
| Released token compatibility | Type checking plus representative package/source builds                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | A released CSS variable or typed token name disappears without an explicit migration decision                                                                                                                                                                                  |
| Visual defaults              | Real Chromium examples in light, dark, status, and high-contrast contexts                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | A changed default produces unreadable or semantically inconsistent output                                                                                                                                                                                                      |
