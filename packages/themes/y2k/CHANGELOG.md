# @astryxdesign/theme-y2k

# 0.7.37

#### Documentation

- The Butter, Gothic, Matcha, Stone and Y2K READMEs say the CLI's theme bundle copies the theme's files when it is installed or packed, instead of asking you to keep a CLI copy in sync.

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang

---

# 0.7.36

---

# 0.7.35

---

# 0.7.34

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

---

# 0.7.28

---

# 0.7.27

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

- The Y2K description names its periwinkle, neon green and Crimson Text display serif. (#14653)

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
- The y2k theme exports `colorModes`: `['light', 'dark']`.

#### Fixes

- Each built-in theme ships its open-licensed fonts. `fonts.css` loads every face from a woff2 file in the package (licenses in `fonts/`), with `font-display: fallback` (served from the same machine or a fast connection, a face arrives before the text first draws, so there is no fallback flash; a face that takes more than about 3 s leaves that page in the fallback font), instead of a Google Fonts `@import` that held the page until the request answered (chocolate's Fraunces as its variable face, keeping its optical size), so an app or screenshot offline (a sandbox, CI) draws at once and shows the theme's real fonts.
- Coloured cards keep their pastel fill in dark mode and now draw dark primary text, secondary text and links on it. Inside them, a nested card, a field, inline code, an open menu, a selected segment, an input group addon, a step number, a banner and a striped table row draw the theme's own text again, and a transparent card keeps the card's ink. Secondary text on a selected row or a numbered citation, and code text on the page, step to the nearest stop that meets WCAG AA (4.5:1); inside a coloured card, up to two coloured cards deep, that secondary text takes a dark stop like the rest of the card's ink.
- Skeleton placeholders show on the light page: `--color-skeleton` takes a darker neutral stop, so the placeholder reads at its pulse peak against the page and every surface.
- A plain table's rows keep the text colour around them in Butter, Y2K and Gothic; only a striped table's even rows take the stripe's text. Inside a coloured card in dark mode, every second row of a plain table read white on the pastel card, at 1.15:1 to 2.12:1. Those themes' striped-row rule now reads the row's `striped` state, in their packages and in the copies the CLI bundles.

#### Contributors

Thanks to everyone who contributed to this release:

- @josephfarina
- @kentonquatman

---

# 0.7.16

#### Documentation

- Fix the theme README usage examples to import `Theme` from `@astryxdesign/core/theme` instead of the removed `XDSTheme` alias, and refresh the bundled theme lists in the package index and contributor guide. ([#11016](https://github.com/meta/astryx/pull/11016))

#### Contributors

Thanks to everyone who contributed to this release:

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

- Theme packages publish the declarations of their `./theme.css` export. The export pointed `types` at `theme.css.d.ts`, which the package didn't ship, so TypeScript found no types for `import '@astryxdesign/theme-<name>/theme.css'`. The export is unchanged; the file is now published. (#10903)
- Theme packages declare `"type": "module"`, so bundlers and Node read the `./built` entry as the ES module it is. Before, it was an ES module in a `.js` file in a package without a `type`, which tools that follow the package's `type` read as CommonJS. Every export subpath stays the same. The CommonJS build of the source entry is now `dist/source.cjs` behind the same `require` condition, with its own CommonJS declarations (`dist/source.d.cts`), so TypeScript types each condition in the format it loads. As before, `require('…/built')` loads an ES module, so it needs a Node version with `require(esm)` (22.12 or later). Deep imports that reach past `exports` into `dist/` change too: `dist/source.js` is now `dist/source.cjs`, and a `require` of `dist/<theme>.js` gets an ES module (`require(esm)`, Node 22.12 or later). (#10876)
- Matcha: light-mode secondary text is slightly darker (Neutral Light 30), so it meets 4.5:1 on the body (5.11:1, was 3.83:1), the surface and the card. (#10932)
  [fix] Y2K: light-mode secondary text is slightly darker (Neutral Light 35), so it meets 4.5:1 on the Periwinkle body (5.14:1, was 4.25:1). The CLI's Matcha and Y2K theme templates match.
- The Butter, Stone and Y2K themes set supporting text (`--text-supporting-size`) in rem instead of a fixed 12px, so it grows when a reader raises the browser's default font size, like the rest of the text. At the default size it is still 12px. The CLI's copies of these themes match. (#10320)

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang

---

# 0.7.11

---

# 0.7.10

---

# 0.7.9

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

#### New Features

- Keep Y2K's released `y2kPalettes` object byte-identical while moving the maintained Light/Dark theme to reviewed named palette stops. Periwinkle `#CCCFFA` and Neon Green `#C5E17A` remain exact; syntax becomes brighter, the dark code background moves from `#190F00` to `#0E0F1A`, and dark Gray background moves from `#EDE0D4` to `#DFE2F3`. The necessary dark input and unchecked-selection outline moves from the released `#3A3F5E` to Neutral Dark 45 `#636889`, raising contrast on the input surface from 1.71:1 to 3.23:1. Consumers that need the former appearance can extend `y2kTheme` and override the affected color, syntax, shadow, and component values with their previous values. The CLI template ships the same private palette request, receipt, and runtime-sized references. (#7675)

#### Contributors

Thanks to everyone who contributed to this release:

- @rubyycheung

---

# 0.7.3

#### Fixes

- The butter, stone, and y2k themes no longer show the secondary hover fill on a disabled `ComplexSelector` trigger, whether the trigger is natively disabled or exposes `aria-disabled="true"`, the focusable form every disabled control now uses. Before, the guard only recognized a natively disabled trigger. The themes `astryx theme eject` copies carry the same guard.

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang

---

# 0.7.2

---

# 0.7.1

#### Fixes

- Stone, Y2K, and Gothic set `CodeBlock`'s diff row slots in their own syntax palettes, so a reader of a diff on those themes gets added and removed rows whose code, line numbers, and `+`/`-` glyphs stay readable: every syntax token keeps at least 4.5:1 on the tinted rows in Stone (light and dark) and Y2K (light and dark), and in Gothic the rows take a deep green and a deep red at the background's own luminance, so every token keeps the contrast it has on the plain background. Line numbers and glyphs on changed rows use each theme's own green and red. The CLI's bundled copies of the three themes (`astryx theme eject`) carry the same palettes. (#7428)
- A `secondary` Selector, MultiSelector, or ComplexSelector now matches the theme's secondary Button: under butter, chocolate, gothic, stone, and y2k it takes that Button's border, fill, text color, and hover instead of the default borderless neutral fill, so a toolbar mixing secondary buttons and selectors reads as one set of controls. Disabled and read-only triggers keep a still fill on hover, as a disabled Button does, and a Selector or MultiSelector inside an InputGroup keeps the group's neutral fill and edges. The default theme is unchanged, the selector docs now say `secondary` follows the theme's secondary Button, and themes added with the CLI get the same parity. (#7548)

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang

---

# 0.7.0

#### Breaking Changes

- matcha's and y2k's spacing steps are rem (`--spacing-2: 0.75rem`), so their gaps and padding follow the reader's root font size like the core scale. Every step is the same pixel value at the default 16px root; a reader with a larger root font size now sees proportionally larger spacing on these themes. The CLI's copies of both theme templates and the annotated theme template's spacing example change the same way. (#7374)
  Migration: nothing to change to take the new behaviour. To keep fixed pixel spacing on one of these themes, extend it and override the steps in px, which is honoured as written: `defineTheme({name: 'app', extends: matchaTheme, tokens: {'--spacing-2': '12px'}})`.

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang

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

#### Contributors

Thanks to everyone who contributed to this release:

- @josephfarina

---

# 0.6.3

---

# 0.6.2

---

# 0.6.1

---

# 0.6.0

#### Breaking Changes

- Requires `@astryxdesign/core@0.6.0` as part of the coordinated stable release. Upgrade Core and this theme together.

---

# 0.5.4

---

# 0.5.3

#### Fixes

- Rename built-in syntax theme identifiers. (#5847)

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

- The `/built` entry now loads under Node ESM and externalized SSR (Vite `--ssr`, Remix / React Router v7): it imports `./icons.mjs` instead of the extensionless `./icons` Node cannot resolve.

#### Contributors

Thanks to everyone who contributed to this release:

- @AKnassa

---

# 0.4.2

---

# 0.4.1

---

# 0.4.0

---

# 0.3.0

---

# 0.2.0

---

# 0.1.9

---

# 0.1.8

---

# 0.1.7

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

#### New Features

- Rework Y2K dark-mode surfaces to a cool "night periwinkle" indigo palette
  Dark mode now echoes the light theme's periwinkle body instead of warm cream-derived browns: body `#0e0f1a`, surface/card `#16182b`, popover/muted `#1f2238`, with cool off-white text (`#EDEFFC`). Light mode and all categorical pop colors are unchanged.

#### Contributors

Thanks to everyone who contributed to this release:

- @rubyycheung

---

# 0.0.15

#### Changes

- Theme polish — color-token and type-scale refinements for visual consistency with the other themes. (#2856)
- Tracks `@astryxdesign/core@0.0.15` (bare-name migration + data-attribute selector surface).
