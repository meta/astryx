# @astryxdesign/theme-neutral

# 0.7.37

---

# 0.7.36

---

# 0.7.35

#### New Features

- In Neutral, selected Item, ListItem, TreeList, and Command Palette labels change from regular (400) to semibold (600). Item and ListItem descriptions inherit the same weight. Checked CheckboxListItem and RadioListItem labels stay regular, including checkbox items used on their own in a List. The checkmark or radio dot shows the checked state. Selected task rows and rows with a separate checkbox still use semibold. The soft selected fill, Table, and other shipped themes are unchanged.
  Core exposes the `checkbox-list-item` theme target on built-in checkbox choice rows, including standalone rows. They keep the existing `item` and `list-item` targets.

  To keep the previous regular weight, extend `neutralTheme`. Set `fontWeight: 'var(--font-weight-normal)'` in `components.item.selected[':where(:not(.astryx-checkbox-list-item, .astryx-radio-list-item))']`, `components['tree-list-item-label'].selected`, and `components['command-palette-item'].selected`.

- Use semibold for the current page in Neutral Pagination
  In Neutral and its CLI template, numbered Pagination uses semibold instead of medium for the current page. The existing tint, other variants, and other themes are unchanged. To keep the previous weight in a theme that extends Neutral, set `components['pagination-item'].selected.fontWeight` to `var(--font-weight-medium)`.

#### Contributors

Thanks to everyone who contributed to this release:

- @rubyycheung

---

# 0.7.34

#### New Features

- In Neutral, enabled Calendar dates in a selected range, and a single selected date in a single-date Calendar or DateInput, use semibold instead of regular text. Enabled dates outside the selection use secondary instead of primary text at rest. With a hover-capable primary pointer, enabled non-endpoint dates use semibold primary text on hover. Enabled date presets gain text emphasis when selected or hovered without changing label width; hovered presets use primary text. Disabled controls, the Calendar band, and the endpoint circles keep their previous treatment.
  To retain the old look, use a custom theme based on the previous Neutral styles for Calendar days and date presets.

#### Fixes

- A theme's `:hover` styles now apply only where the primary input can hover, the same way a theme's `:active` styles already follow the press model. Where the primary input cannot hover, such as on phones and most tablets, a theme's hover style no longer stays on the last control a finger tapped, and a mouse, trackpad or pen attached to such a device no longer shows theme hover. Where the primary input can hover, theme hover is unchanged. Every theme rule whose key contains `:hover`, such as `:focus-visible:hover`, compiles inside `@media (hover: hover)`. `astryx theme build --family` shares a rule inside the hover query between family members, as it shares other rules. To keep a style on touch screens, put it on the resting style or another state instead of `:hover`.
- Theme CSS sets the page's color scheme again, to the modes the theme supports: `light dark` for a two-mode theme, as through 0.7.16, and the one mode for a light-only or dark-only theme such as Gothic. Apps that load a theme without `reset.css` get their menus, tooltips and cards back where their bundler lowers `light-dark()`. Who changes on upgrade: apps that load `reset.css` with a two-mode theme see no change. A page that draws light around Astryx and sets no scheme of its own now follows the reader's device; add `:where(html:not([data-theme])) { color-scheme: light; }` to keep it light. Hosts that set their scheme only with `<meta name="color-scheme" content="light">` follow the device too; the same line keeps them light. To follow the device on purpose, add `html { color-scheme: light dark }` or load `reset.css`. Gothic pages are now dark. A server-rendered page with a one-mode theme sets `data-astryx-theme` on `<html>` to start in its mode.

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang
- @rubyycheung

---

# 0.7.33

---

# 0.7.32

#### Fixes

- Dependency floors move to newer patch and minor releases:
  - `@astryxdesign/build`: `autoprefixer` `^10.7.1` and `browserslist` `^4.29.6`. Its `vite` peer stays `^8.1.3`.
  - `@astryxdesign/cli`: `postcss` `^8.5.35`, `postcss-selector-parser` `^7.2.1`, `ignore` `^7.0.17`, `globals` `17.15.0` and `@csstools/css-syntax-patches-for-csstree` `1.1.17`.
  - The butter, chocolate, gothic, matcha, neutral, stone and y2k themes: `lucide-react` `^1.91.0`.

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang

---

# 0.7.31

---

# 0.7.30

---

# 0.7.29

#### New Features

- Neutral uses softer control outlines and selection fills. The shared control border changes from `#848484` to `#D4D4D4` in light mode and from `#777777` to `#525252` in dark mode. The muted accent changes from `#D4D4D4` to translucent black (`#0000000E`) in light mode and from `#474747` to translucent white (`#FFFFFF0C`) in dark mode. The tint blends with the background: it looks like `#F1F1F1` on white and `#262626` on the dark page background (`#1B1B1B`). To keep the earlier look in a custom theme, extend `neutralTheme` and set `--color-border-control` to `#848484` in light mode and `#777777` in dark mode, and `--color-accent-muted` to `#D4D4D4` in light mode and `#474747` in dark mode.

#### Contributors

Thanks to everyone who contributed to this release:

- @rubyycheung

---

# 0.7.28

---

# 0.7.27

#### New Features

- Neutral uses its own palette for chart colors, inverted backgrounds, and tracks instead of inheriting Core's values. The existing token names stay the same. `neutralPalettes` includes brown and indigo, and palette generation uses Neutral's seeds for both. To keep Core's earlier colors in a Neutral-based theme, extend `neutralTheme` and set the affected tokens to Core's values.

#### Contributors

Thanks to everyone who contributed to this release:

- @rubyycheung

---

# 0.7.26

---

# 0.7.25

---

# 0.7.24

---

# 0.7.23

#### Fixes

- Theme docs: the theme READMEs, Core's Quick Start and `astryx docs use-a-theme` now say that the module `astryx theme add` generates already imports the theme's `theme.css` and `fonts.css`. Import them in your own stylesheet only when you wire the theme by hand, or when your toolchain cannot import CSS from a JavaScript module. An app that did both registered each font face twice.

#### Documentation

- The Neutral description says true-neutral grays, not warm grays. (#14653)

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang
- @imdreamrunner

---

# 0.7.22

---

# 0.7.21

---

# 0.7.20

---

# 0.7.19

---

# 0.7.18

#### New Features

- Icon gains the `drag` semantic name, a six-dot grip by default. The reorder handle of a reorderable List row is now that grip alone, at the `sm` size (16px) in the secondary icon color, instead of three lines in a 28px box. A mouse hits it anywhere in an invisible square of at least 24px round the grip, the WCAG 2.5.8 minimum; the focus ring's outer edge is that square's edge, and reorder mode fills the square with rounded corners. A finger keeps its 44px target: under a coarse pointer the handle stays clear of its row's end, so the list never cuts that target. With a mouse, ListInput's Remove moves 8px toward the record's end, and TransferList's 4px toward the row's end. Under a coarse pointer, where a finger's target keeps more room, each moves 2px toward the start.
  The grip resolves through the new `list-reorder-handle` component icon slot. A theme replaces the grip for the handle alone with `defineTheme({componentIcons: {'list-reorder-handle': …}})`, or everywhere with `defineTheme({icons: {drag}})` or `registerIcons({drag})`. The slot's `size` changes only the icon, centred on the handle's 1rem box; the handle's target and the room rows keep for it stay the same. The bundled themes map `drag` to Lucide's `GripVertical`.

  A complete `IconRegistry` may still omit `drag` in this release (DEP-0018). 0.8.0 makes it required, so add a `drag` entry to any registry you type as `IconRegistry`.

- Text fields and checkbox and radio boxes now have an edge people can find. A new theme role, `--color-border-control`, is the edge of a field shell and of a checkbox or radio box, at 3:1 or more against the surface and the page body (WCAG 2.2 non-text contrast). Before, these edges used `--color-border-emphasized`, which reached only 1.4–2.2:1 in Core's default theme, and the field surface differs from the page by only about 1.1:1, so the edge was the only cue.
  What changes on screen:

  - Core's default control edge is `#878D95` (light) and `#666A70` (dark), instead of `#CCD3DB` and `#494D53`.
  - Every field built on the shared field shell uses it: TextInput, TextArea, NumberInput, DateInput, DateRangeInput, DateTimeInput, TimeInput, FileInput, Selector, MultiSelector, ComplexSelector, Typeahead, Tokenizer, PanelSearchInput, PowerSearch, RichTextEditor, and InputGroupText inside an InputGroup. The field shell's hover ring is mixed from the same edge; FileInput keeps its accent hover ring.
  - Unchecked CheckboxInput, CheckboxList, RadioList, and DropdownMenu checkbox and radio boxes use it. Checked and disabled boxes are unchanged.
  - A flat ChatComposer (`elevation="none"`) uses it too, because its edge is the only cue to where you type. The raised default keeps its shadow and draws no border.
  - Every first-party theme sets its own value at 3:1 or more against its own surface and page body, and generated themes (`defineTheme({color})`) derive one.
  - Cards, dividers, and every other use of `--color-border-emphasized` keep their lighter edge.

  Custom themes: a theme that doesn't set `--color-border-control` gets Core's default. A custom theme that set only `--color-border-emphasized` for its field edges now gets Core's default control edge; set `--color-border-control` to a value that suits your palette and reaches 3:1 against your surface and page body.

  This builds on rubyycheung's contrast work in #7662 and #7766.

#### Fixes

- A SegmentedControl's segments grow with their labels when the text size grows past their height (iOS Dynamic Type at its accessibility sizes, or a browser's larger text), instead of holding a fixed height that the label runs out of. At the default text size every segment keeps its height, on a desktop and on a phone.

#### Documentation

- Each package's CHANGELOG now starts with that package's own name, and older entries name packages by their current `@astryxdesign/*` names.

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang
- @ernestt
- @rubyycheung

---

# 0.7.17

#### New Features

- Chat surfaces now default to the container radius: `--radius-chat` defaults to `var(--radius-container)` instead of `28px`, a theme that sets `--radius-container` but not `--radius-chat` declares the alias at its root, and a radius scale no longer sets `--radius-chat` (it set the page step), so chat follows the theme's container, also where the theme sets its container over the scale. This changes the corners of ChatComposer, its drawer and status bar, and ChatMessageBubble, and the buttons inside the composer take their normal corners. The send button stays circular inside a composer, as it is outside one: a theme whose composer corner made the send button a rounded square (controls taller than 32px, or a chat corner under 28px) now draws a circle, unless it sets the `chat-send-button` radius. Butter, Chocolate, Gothic, Matcha, Neutral and Stone set `--radius-chat: 28px`, and Butter keeps its 16px send-button corner, so they look the same; Y2K sets `--radius-chat: 0px` and stays square. A theme that extends one of them keeps that chat radius. To keep the 28px chat corners in another theme, add `--radius-chat: 28px` to its tokens. Set the token in the theme rather than on an ancestor such as `:root`: a theme scope that declares it now replaces an inherited value.
- The neutral theme exports `colorModes`: `['light', 'dark']`.

#### Fixes

- ProgressBar and CircularProgress fills reach 3:1 against their track (WCAG 2.2 SC 1.4.11, non-text contrast). ProgressBar's status fills take the status text colors, and its neutral fill, like CircularProgress's, takes the secondary text color instead of the disabled one, which is the bar's track color in dark mode in Theme Neutral and Theme Stone and under 3:1 on the bar's track in every bundled theme in light mode. A disabled bar takes the same fill and dims its track and fill to half opacity, as a disabled Slider or Switch track does, and a disabled ring dims as a whole, center content included, so each reads quieter than a neutral one. A mark on any fill but accent takes the surface color; in Theme Butter and Theme Stone, a mark on a status fill takes that status's on-color. CircularProgress draws every variant on the muted background track, ProgressBar's base track, because some themes' status muted colors are the status color itself. In Theme Neutral, Theme Butter and Theme Stone a dark neutral or disabled fill takes a lighter neutral stop, Butter's and Stone's status fills take the theme's status colors, Stone's accent fill takes a blue stop that reaches 3:1, and the CLI's bundled theme templates match.
- Each built-in theme ships its open-licensed fonts. `fonts.css` loads every face from a woff2 file in the package (licenses in `fonts/`), with `font-display: fallback` (served from the same machine or a fast connection, a face arrives before the text first draws, so there is no fallback flash; a face that takes more than about 3 s leaves that page in the fallback font), instead of a Google Fonts `@import` that held the page until the request answered (chocolate's Fraunces as its variable face, keeping its optical size), so an app or screenshot offline (a sandbox, CI) draws at once and shows the theme's real fonts.
- Secondary text on coloured cards reads in dark mode: those cards step it to the nearest neutral stop that meets WCAG AA (4.5:1) on their fill, and under a hover.
- Skeleton placeholders show on the light page: `--color-skeleton` takes a darker neutral stop, so the placeholder reads at its pulse peak against the page and every surface.

#### Contributors

Thanks to everyone who contributed to this release:

- @josephfarina
- @kentonquatman
- @nynexman4464

---

# 0.7.16

#### Documentation

- Fix the theme README usage examples to import `Theme` from `@astryxdesign/core/theme` instead of the removed `XDSTheme` alias, and refresh the bundled theme lists in the package index and contributor guide. ([#11016](https://github.com/meta/astryx/pull/11016))

#### Contributors

Thanks to everyone who contributed to this release:

- @josephfarina
- @karlmoriaty

---

# 0.7.15

---

# 0.7.14

---

# 0.7.13

#### Fixes

- dependency floors move to current releases: the build package needs autoprefixer 10.6.2, browserslist 4.29.5 and lightningcss 1.33.0; the CLI needs ignore 7.0.14, jscodeshift 17.4.0, linkedom 0.18.15, zod 4.6.7 and @stylexjs/babel-plugin 0.19.1; each theme needs lucide-react 1.66.0. Peer ranges do not change. (#10709)

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang

---

# 0.7.12

#### Fixes

- Neutral: an unselected SegmentedControl label meets 4.5:1 in dark mode on AppShell's surface. The track is translucent, so it lightens the surface under the label: `#9e9e9e` on `#3c3c3c` measured 4.11:1. The label now takes `neutral.dark[80]` (6.46:1), the same lift Neutral already gives secondary text on its selected rows and pills. Light mode is unchanged, and the CLI's Neutral theme template matches. (#10881)
- Theme packages publish the declarations of their `./theme.css` export. The export pointed `types` at `theme.css.d.ts`, which the package didn't ship, so TypeScript found no types for `import '@astryxdesign/theme-<name>/theme.css'`. The export is unchanged; the file is now published. (#10903)
- Theme packages declare `"type": "module"`, so bundlers and Node read the `./built` entry as the ES module it is. Before, it was an ES module in a `.js` file in a package without a `type`, which tools that follow the package's `type` read as CommonJS. Every export subpath stays the same. The CommonJS build of the source entry is now `dist/source.cjs` behind the same `require` condition, with its own CommonJS declarations (`dist/source.d.cts`), so TypeScript types each condition in the format it loads. As before, `require('…/built')` loads an ES module, so it needs a Node version with `require(esm)` (22.12 or later). Deep imports that reach past `exports` into `dist/` change too: `dist/source.js` is now `dist/source.cjs`, and a `require` of `dist/<theme>.js` gets an ES module (`require(esm)`, Node 22.12 or later). (#10876)

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang

---

# 0.7.11

---

# 0.7.10

---

# 0.7.9

#### Fixes

- Under the Neutral theme, a selected row, a calendar range and the other selected fills on Neutral's surfaces are visible again, and highlighted code lines are stronger. `--color-accent-muted` matched the surface in dark mode and barely differed from the hover tint in light mode; it is now `#d4d4d4` in light and `#474747` in dark. In dark mode a selected Item, TreeListItem or checked CheckboxListItem row, a numbered Citation and a FileInput dropzone lift their secondary text so it stays readable on the fill; a dropzone's hint is slightly lighter at rest too. Neutral's code comments, operators and punctuation are slightly less muted so they stay readable on a highlighted line. The CLI's Neutral theme template carries the same values.

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang

---

# 0.7.8

---

# 0.7.7

---

# 0.7.6

#### Fixes

- Published packages no longer include repository test and benchmark files, reducing install size without changing exports. (#9153)

#### Contributors

Thanks to everyone who contributed to this release:

- @parinith-web

---

# 0.7.5

#### New Features

- Status colors are readable everywhere they appear, and Info is a status of its own. Each status (info, success, warning, error) now has a strong fill (`--color-<status>`) with content on it (`--color-on-<status>`, at least 4.5:1), a pale fill (`--color-<status>-muted`) with its content (`--color-on-<status>-muted`), and readable text for the page and cards (`--color-text-<status>`). Status icons (`--color-icon-<status>`) and borders (`--color-border-<status>`) default to the readable text color. The Info roles (`--color-info`, `--color-on-info`, `--color-info-muted`, …) are new and no longer borrow your accent color.

  `--color-success`, `--color-warning`, and `--color-error` and `bg-<status>` keep their meaning as the strong fills. In Tailwind, `bg-info`, `bg-info-muted`, `text-on-<status>`, `text-on-<status>-muted`, and `text-status-<status>` are new; `text-`, `decoration-`, `placeholder-`, and `caret-<status>` now use the readable text shade, and `border-`, `divide-`, `outline-`, and `ring-<status>` use the border shade, while `bg-`, `accent-`, `fill-`, `stroke-<status>`, shadows, and gradients keep the strong fill. For example, Core's light `text-warning` is now `#753F07` instead of `#E9AF08`. To keep the fill color on text, write `text-[var(--color-warning)]`.

  What changes on screen:

  - Core's dark Error content (`--color-on-error`) is now `#0A1317` instead of white, so text on dark-mode error fills reaches 4.5:1. Core's Info Badge uses `#0064E0` instead of the accent (`#2694FE` in dark mode).
  - Status icons (Icon `color="info|success|warning|error"`), Stepper status glyphs, and Chat tool-call status icons use the readable shades. Core's light success icon is now `#09441F` instead of `#0D8626`.
  - Input and FileInput status borders use the border shades. Core's light warning border is now `#753F07` instead of `#E9AF08`, and Butter's light success and warning input borders reach 3:1.
  - Banner draws its title, description, icon, and controls in the on-muted colors, and fills Info with `--color-info-muted`.
  - Status fills keep a visible edge in forced-colors mode.
  - Content on Chocolate and Matcha success and error fills, and on Stone success, warning, and error fills, now reaches 4.5:1.
  - Every first-party theme sets a blue Info. Chocolate and Matcha Info Badges move from the accent to that blue; Butter keeps its own Info Badge colors.
  - Neutral's `--color-success`, `--color-warning`, and `--color-error` are now the fills its Badges already showed, and its `--color-info` is `#0074E2` (`#6D9CFE` in dark mode). Its Badges, StatusDots, progress fills, and Stepper badges look the same; its accent ProgressBar, StatusDot, and Stepper now use Neutral's accent instead of blue.
  - Neutral no longer defines its undocumented local status tokens. Use the standard roles instead: `--astryx-theme-neutral-color-status-fill-success`, `-status-fill-warning`, and `-status-fill-error` → `--color-success`, `--color-warning`, `--color-error`; `-status-muted-accent` → `--color-info-muted`; `-on-tint-neutral` → `--color-neutral`; the `-on-tint-overlay-*` and `-destructive-overlay-*` tokens → `--color-overlay-hover` and `--color-overlay-pressed`. `--astryx-theme-neutral-color-status-fill-accent` keeps its value but is deprecated.

  Custom themes get the content and text roles they don't set: they are derived from the theme's status fills. To keep a component's previous color, set the matching role, for example `--color-icon-success` to your old `--color-success`.

#### Documentation

- Package links now point to the project's GitHub home, `meta/astryx`.

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang
- @rubyycheung

---

# 0.7.4

---

# 0.7.3

---

# 0.7.2

---

# 0.7.1

---

# 0.7.0

#### Breaking Changes

- On touch devices narrower than the `lg` breakpoint (`(width < 1024px) and (pointer: coarse)`), the 14px-base first-party themes now floor their type base to 16px and re-derive the ratio so Display 1 keeps its desktop size: neutral and chocolate (base 14, ratio 1.2 → 1.1736) and butter and stone (base 14, ratio 1.25 → 1.2225). On phones, body, label and code text rise from 14px to 16px; supporting text, the headings and Display 2 and 3 grow by 1–2px; only Display 1 holds its desktop size. Desktop sizes are unchanged. gothic, matcha and y2k already use a 16px base and need no rule. The CLI's theme templates carry the same rule, so a newly scaffolded theme gets it too. (#6699)
  An app theme that extends one of these four themes and sets its own `typography.scale` or type-size tokens inherits this rule, and on touch + narrow screens the rule replaces those values (a base-18 child drops to a 16px body and a 42px Display 1). Append your own rule for the same condition with the values you want; a later rule for the same condition wins.

  Migration: nothing to change to take the new phone scale. To keep the previous 14px phone scale in an app, extend the theme and append a later rule for the same condition: `defineTheme({name: 'app', extends: neutralTheme, adaptations: {rules: [{when: {pointer: 'coarse', width: {below: 'lg'}}, value: {typography: {scale: {base: 14, ratio: 1.2}}}}]}})`. For butter and stone use `ratio: 1.25` and also set `tokens: {'--text-supporting-size': '12px'}` in that rule's value, because those themes pin supporting text at 12px rather than the 11px the scale alone gives. This cannot be rewritten by a codemod: whether an app wants the floor is a product choice.

#### Fixes

- Generate Neutral's runtime palette references from the stops its theme uses, and fail verification when the package or CLI template copy drifts. (#7255)

#### Contributors

Thanks to everyone who contributed to this release:

- @imdreamrunner
- @rubyycheung

---

# 0.6.8

---

# 0.6.7

#### New Features

- Each theme package now exports `/fonts.css` beside `/built` and `/theme.css`. Import it when the theme uses non-system fonts.

#### Contributors

Thanks to everyone who contributed to this release:

- @josephfarina

---

# 0.6.6

#### New Features

- Add a shared `upload` icon, and use it for FileInput's upload affordance instead of the directional `arrowUp`
  Themes draw `upload` through `icons.upload`, separately from `arrowUp`, so sort arrows and every other `arrowUp` use stay unchanged. Every bundled theme and theme template draws `upload` in its own icon style. FileInput keeps its icon size, placement, color, and accessibility in both modes; a theme with no `upload` artwork shows the default upload-into-tray glyph there.

  A complete `IconRegistry` may still omit `upload` in this release. The next minor makes it required, so add an `upload` entry to any registry you type as `IconRegistry`.

#### Contributors

Thanks to everyone who contributed to this release:

- @rubyycheung

---

# 0.6.5

---

# 0.6.4

#### New Features

- Ship a typed `ThemeDoc` descriptor beside each first-party theme source. (#6498)

#### Documentation

- Describe Neutral as Figtree typography and add the font-loading snippet; the README claimed system fonts while the theme declares Figtree. (#5991)

#### Contributors

Thanks to everyone who contributed to this release:

- @AKnassa
- @josephfarina

---

# 0.6.3

---

# 0.6.2

---

# 0.6.1

#### Fixes

- Prefer canonical component target names in maintained themes and new examples while preserving deprecated runtime aliases and released bare prop/state selector classes through the 0.7.0 removal window. Theme discovery labels deprecated targets, theme build warns with each exact canonical replacement, and `astryx upgrade --apply` provides the forward-compatible bare-selector migration. (#6126)

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang

---

# 0.6.0

#### Breaking Changes

- Requires `@astryxdesign/core@0.6.0` as part of the coordinated stable release. Upgrade Core and this theme together.

#### New Features

- Add an authoring-time OKLCH palette generator with a pure API, terminal and HTML previews, typed palette output, custom stops, deterministic receipts, and overwrite protection.
  [feat] Expose exact solid black and white values as `neutralPalettes.black` and `neutralPalettes.white` for use in semantic theme tokens.

#### Fixes

- Align Neutral light-mode foreground colors to darker palette stops.

#### Contributors

Thanks to everyone who contributed to this release:

- @rubyycheung

---

# 0.5.4

---

# 0.5.3

#### New Components

- Reuse Neutral-owned local tokens for semantic status fills across badges, status dots, step indicators, and progress bars. (#5854)
- Add Neutral's reproducible, theme-owned OKLCH palette without changing
  its runtime token mappings. The request, receipt, generated result, and CLI template artifacts are committed together for review. (#5987)

#### New Features

- Mute the low-tone edge of Neutral's dark chromatic palette while preserving its light and neutral ramps. (#6069)

#### Fixes

- Correct Neutral Banner interaction tints so light mode uses translucent light overlays and dark mode uses translucent dark overlays. (#5936)
- Use palette-backed red interaction overlays for Neutral destructive
  buttons, solid dark-palette tone-25 backgrounds (tone 20 for gray), and calmer dark-mode text colors. Use a palette-backed muted blue tint for dark info banners while preserving the existing light-mode non-semantic color mappings. (#6049)
- Give Neutral segmented controls a roomier inset while preserving their outside height. (#5851)
- Rename built-in syntax theme identifiers. (#5847)
- Remap Neutral's semantic, syntax, and categorical color tokens to the
  reviewed theme-owned palette through named stop references. Keep the maintained CLI template synchronized. (#6034)

#### Contributors

Thanks to everyone who contributed to this release:

- @rubyycheung

---

# 0.5.2

---

# 0.5.1

#### Fixes

- Theme packages no longer ship an unused CommonJS `icons.js` artifact. Their root entry keeps its advertised CommonJS and ESM outputs, while the standalone icon companion used by `/built` is emitted only as `icons.mjs`. (#5512)

#### Contributors

Thanks to everyone who contributed to this release:

- @jiunshinn

---

# 0.5.0

#### Fixes

- neutral theme: darken the light-mode error red from `#e33f4a` to `#c9303a` so the filled `Badge variant="error"` label clears WCAG 2.1 AA. White on `#e33f4a` is 4.14:1 and the badge label is 12px/weight 500, so the 4.5:1 normal-text threshold applies rather than the 3:1 large-text allowance; `#c9303a` gives 5.29:1 while holding the hue (OKLCH H 21.9 -> 22.8, C 0.200 -> 0.189). StatusDot and the ProgressBar `--color-error` rebinding move with it — both are documented as tracking the badge fill so the dot and its badge read as one status language. Dark mode is untouched (dark text on `#ff705d`, 6.60:1). Adds `scripts/check-badge-contrast.test.mjs`, which resolves every theme's badge label/fill pair through `light-dark()`, `var()` indirection and alpha compositing, and holds all of them to 4.5:1 (#4446).

#### Contributors

Thanks to everyone who contributed to this release:

- @AKnassa

---

# 0.4.7

---

# 0.4.6

---

# 0.4.5

---

# 0.4.4

---

# 0.4.3

#### Fixes

- Banner: a dismissed banner no longer drops focus, a custom status no longer loses its ARIA role, and the info banner paints again under the neutral theme.
  Dismissing unmounted the focused dismiss button, so focus landed on `<body>` and a keyboard user lost their place in the page. Banner now records where focus entered from and returns it there, the same handoff `ToastViewport` makes for a dismissed toast. Measured in Chromium: `document.activeElement` was `BODY`, and is now the control the user tabbed in from.

  `BannerStatusMap` is documented as augmentable, but all four status lookups were closed `Record<BannerStatus, ...>` maps. Adding the augmentation the docs show produced four TypeScript errors inside `Banner.tsx` itself, which a consumer cannot fix, and at runtime an unknown status resolved to `undefined` for its icon, its background and its ARIA role, so the banner stopped being a live region at all. The lookups are partial now: an unrecognized status renders with no status fill, no default glyph and `role="status"`.

  A theme could not reach the banner's radius. `--_banner-radius` was declared in the doc file and in `derivedVarRegistry.ts`, but no rule read it, so a theme's `borderRadius` on the `banner` target expanded into a variable nothing consumed. The four card-silhouette radii read it now, falling back to `--radius-container`.

  Under `@astryxdesign/theme-neutral` the info banner had no background at all, light or dark: the override set `background-color` directly and forced `--color-accent-muted` to `transparent`, and a plain CSS property written by a theme lands in `@layer astryx-theme`, which StyleX's `@layer priority4` outranks. Info now goes through `--color-accent-muted` like the other three statuses and like the stone theme already did.

  Also in this change: `children={false}` (the ordinary `{cond && <ul/>}` idiom) no longer produces an expand toggle that opens an empty box, and `description=""` no longer leaves an empty 20px row, both via `isRenderable`; a long unbroken word in the title or description no longer forces the page into horizontal scrolling at a 320px viewport, measured at `document.scrollWidth` 529px before; and the content area's bottom border uses logical `border-block-end` alongside its inline siblings.

- The `/built` entry now loads under Node ESM and externalized SSR (Vite `--ssr`, Remix / React Router v7): it imports `./icons.mjs` instead of the extensionless `./icons` Node cannot resolve.

#### Contributors

Thanks to everyone who contributed to this release:

- @AKnassa
- @cixzhang

---

# 0.4.2

---

# 0.4.1

---

# 0.4.0

#### Fixes

- `--radius-none` no longer overrides to `0.25rem`. `--radius-none` and `--radius-full` are documented as always fixed (never scaled by a theme), matching `@astryxdesign/core`'s own defaults — this theme's radius group bump swept `--radius-none` along with it by mistake. Anything opting out of rounding via `--radius-none` under this theme now renders with a true `0px` radius again, instead of a silent 4px. (#4856)

#### Contributors

Thanks to everyone who contributed to this release:

- @HelloOjasMutreja

---

# 0.3.0

#### Fixes

- neutral theme: darken light-mode `--color-text-secondary` from neutral-500 (#737373) to neutral-600 (#525252). 500 only reached 4.19:1 on the T95 body background (#f1f1f1), just under WCAG AA 1.4.3 (4.5:1); 600 clears it. Dark mode is unchanged.

#### Contributors

Thanks to everyone who contributed to this release:

- @humbertovirtudes

---

# 0.2.0

#### Fixes

- Neutral theme: express the light `--color-border` as `#00000014` (translucent black) instead of the opaque `#ebebeb`. Same rendered color over a white surface, but it now blends over any background — matching the translucent dark-mode value.

#### Contributors

Thanks to everyone who contributed to this release:

- @kentonquatman

---

# 0.1.9

---

# 0.1.8

---

# 0.1.7

#### Fixes

- StatusDot now uses the same vivid fills as the filled Badge in the neutral theme. Previously the dots mapped to the dark text/icon stops (dark green, maroon, brown), which read muddy in light mode; success/warning/error/accent now match their badge counterparts so a dot and its badge share one status color.

#### Contributors

Thanks to everyone who contributed to this release:

- @ernestt

---

# 0.1.6

---

# 0.1.5

---

# 0.1.4

---

# 0.1.3

---

# 0.1.2

---

# 0.1.1

---

# 0.1.0

---

# 0.0.15

#### Changes

- Tracks `@astryxdesign/core@0.0.15` (bare-name migration + data-attribute selector surface).

# 0.0.13

#### Changes

- Icon renames: `checkCircle`/`xCircle` → `success`/`error` (#1503)

#### Patch Changes

- Updated dependencies
  - the earlier scope's `core@0.0.13`

---

# 0.0.5

#### Changes

- Updated token names to match naming audit (shadow, radius, elevation renames)
- Motion token primitives: duration and easing values
- Dynamic radius and type scale support via `defineTheme` config

#### Patch Changes

- Updated dependencies
  - the earlier scope's `core@0.0.5`

---

# 0.0.4

#### Patch Changes

- Updated dependencies — aligned with the earlier scope's `core@0.0.4`

---

# 0.0.3

#### Patch Changes

- Fix theme package to produce proper JS/TS module output via tsup (#541)

---

# 0.0.2

#### Changes

- Migrated to CSS-based theming with `defineTheme()`

---

# 0.0.1

- Initial release — neutral theme with Lucide icons
