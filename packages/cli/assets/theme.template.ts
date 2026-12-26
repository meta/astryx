// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Astryx theme template — every `defineTheme` field, with a note on what it
 * does and when to reach for it.
 *
 * Only `name` is required. Most values here are examples that change the
 * theme; `radius` and the accent, on-accent, page-body and focus-ring tokens
 * repeat the built-in defaults. Delete every field you do not mean to set.
 *
 * Each section names the CLI command that prints the authoritative reference
 * for it. These comments are a map; the CLI is the territory — it reads the
 * same source the components do.  `astryx docs` lists every topic.
 *
 * ═══════════════════════════════════════════════════════════════════════
 * HOW A THEME IS CONSUMED
 * ═══════════════════════════════════════════════════════════════════════
 *
 * 1. WRAP THE APP. A theme does nothing until it is provided.
 *
 *      import {Theme} from '@astryxdesign/core/theme';
 *      import {myTheme} from './theme';
 *
 *      <Theme theme={myTheme} mode="system">   // 'system' | 'light' | 'dark'
 *        <App />
 *      </Theme>
 *
 *    `system` follows the OS. Nest a second `<Theme>` to give one region its
 *    own theme or mode — a dark sidebar inside a light page.
 *
 * 2. SHIP THE FONTS YOU NAME. Astryx sets the `--font-family-*` tokens; it
 *    never loads a font file, so use whatever typeface the design needs and
 *    load it yourself. Either add it to your app's <head>:
 *
 *      <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
 *      <link rel="stylesheet"
 *            href="https://fonts.googleapis.com/css2?family=Inter:wght@100..900&display=swap" />
 *
 *    or self-host it in your global CSS:
 *
 *      @font-face {
 *        font-family: 'Inter';
 *        src: url('/fonts/Inter.woff2') format('woff2');
 *        font-weight: 100 900;
 *        font-display: swap;
 *      }
 *
 *    Always give `fallbacks` as well. A named family with no file loads
 *    nothing and warns about nothing — the fallback silently becomes your
 *    theme.
 *
 * 3. BUILD IT FOR PRODUCTION.
 *
 *      astryx theme build src/theme.ts
 *
 *    writes `<name>.css` (tokens, component overrides and prose styles in
 *    `@scope` rules), `<name>.js` (the theme with `__built: true` and
 *    pre-resolved values), `<name>.d.ts`, and `<name>.variants.d.ts` when the
 *    theme adds custom prop values. Import the module and the CSS together:
 *
 *      import {myThemeTheme} from './theme/my-theme';
 *      import './theme/my-theme.css';
 *
 *    Unbuilt, `<Theme>` injects a <style> tag at hydration instead — fine for
 *    dev and client-only apps, but under SSR the component overrides flash on
 *    hydration. Build for Next.js and Remix. Run the build after every edit:
 *    it also validates the theme and regenerates the types for custom
 *    variants.
 *
 * 4. LOOK AT IT IN BOTH COLOUR MODES before you ship, including the states you
 *    did not write. Full guide: `astryx docs theme`.
 *
 * SYNC: this template mirrors the theme system. When you change one of these,
 * update it here — scripts/check-theme-template.test.mjs fails when they drift:
 * - /packages/core/src/theme/defineTheme.ts     (the fields)
 * - /packages/core/src/theme/tokens.stylex.ts   (the token families)
 * - /packages/core/src/theme/expandColorScale.ts
 * - /packages/core/src/theme/expandTypeScale.ts
 * - /packages/core/src/theme/expandRadiusScale.ts
 * - /packages/core/src/theme/expandMotionScale.ts
 */

import {defineTheme} from '@astryxdesign/core/theme';
// import {palette} from './palette.generated';
// import {themePalette} from '@astryxdesign/core/palette';
// import {dracula} from '@astryxdesign/core/theme/syntax';
// import {neutralTheme} from '@astryxdesign/theme-neutral';

export const myTheme = defineTheme({
  /** Required. Becomes the `data-astryx-theme` attribute and the registry key. */
  name: 'my-theme',

  /**
   * Start from another theme instead of the defaults. Tokens are copied then
   * overridden, `components` deep-merge, `icons` shallow-merge — but the
   * typography, radius and color scale configs below REPLACE the base's rather
   * than merging, because they are inputs to a generator, not values. `motion`
   * inherits field by field: `fast`, `medium` and `ratio` regenerate the fast
   * and medium durations, and a `slow` or `easing` left unset keeps the base's.
   *
   * Reference: `astryx theme list` (themes you can install and extend).
   */
  // extends: neutralTheme,

  // ───────────────────────────────────────────────────────────────────────
  // Scale configs — concise inputs for typography, radius, and motion.
  // The color scale remains supported for existing themes, but it is not the
  // recommended starting point for a new palette; see its note below.
  // ───────────────────────────────────────────────────────────────────────

  /**
   * Supported compatibility path for existing themes. This expands one accent
   * seed into the neutral ramp, surfaces, text, icons, borders, muted fills,
   * hover and pressed overlays — light and dark both. It is not an accent-only
   * edit.
   *
   * For a new complete palette, run:
   *
   *   astryx theme palette generate palette.config.json --out palette.generated.ts
   *
   * Review the generated candidate, then commit the palette module and receipt.
   * Uncomment the `palette` import above and reference its stops from semantic
   * tokens below. Regenerating an accepted palette then updates every mapped
   * token that keeps those references. Generation does not rewrite the theme.
   *
   *   accent        seed hex, or a [light, dark] pair to seed each scheme's
   *                 palette from its own colour; omit to keep the default
   *                 accent and re-tone only the neutrals
   *   neutralStyle  'warm' | 'cool' | 'neutral' — the temperature of the greys
   *   contrast      'standard' | 'high' — 'high' widens the text/surface tone
   *                 gap, for dense data UI or bright and clinical screens
   *
   * Whatever seed you pass, generated text holds >= 4.5:1 against its surface
   * and --color-border-emphasized >= 3:1 against its surface. Two limits on
   * that guarantee:
   *
   *   - It covers what this config generates. Write one side of a pair by hand
   *     in `tokens` below — an accent without its --color-on-accent, a surface
   *     without its text — and you own the contrast for that pair.
   *   - Status colours (success, warning, error) and the categorical data hues
   *     are not derived from the accent. They keep their defaults, which are
   *     tuned for the default surfaces; check them against yours.
   *
   * The generator also tone-bumps --color-border-control (the edge of a field
   * or a checkbox or radio box) toward 3:1 against its surface and page body
   * today. That is not a guarantee: whether a rendered control needs a 3:1 edge
   * is decided per control, in context (design:non-text-contrast DR3, DR6), so
   * check each control's identifying cue, not the token alone. A
   * --color-border you set below replaces that generated edge: the control
   * edge then follows your border, unless you also set --color-border-control
   * or your border refers to var(--color-border-control).
   *
   * Either way the check is the same: resolve the pair in BOTH modes and
   * measure it. `useTheme()` and `resolveThemeTokens()` return the resolved
   * values, and the rendered DOM is the final word.
   *
   * Reference: `astryx docs color` for what each semantic role means,
   * `astryx docs tokens/tokens-color` for every colour token and its light/dark
   * default.
   */
  // color: {accent: '#0064E0', neutralStyle: 'cool', contrast: 'standard'},

  /**
   * Or take the color tokens from a few seeds: `themePalette()` from
   * `@astryxdesign/core/palette` maps them to the color tokens for surfaces,
   * text, borders, icons, the accent and the status colors, and explicit
   * `tokens` still win, token by token. Name the
   * recipe: a palette with none runs the first one, `astryx-oklch-v1`.
   */
  // palette: themePalette({accent: '#0064E0', recipe: 'astryx-oklch-v2'}),

  /**
   * Type scale and the three font roles.
   *   scale.base   body size in px; scale.ratio  step between sizes
   *                (1.125 tight/dense · 1.2 default · 1.333 dramatic)
   *   body / heading / code: {family, fallbacks, weight, weights}
   *   heading without a family of its own uses body's full list; given a
   *   family, it keeps just its own fallbacks (fallbacks alone do nothing).
   *   `weights` sets per-level weight for headings 1–6.
   *
   * See §2 above — naming a family here does not load it.
   *
   * Reference: `astryx docs typography`.
   */
  typography: {
    scale: {base: 16, ratio: 1.2},
    body: {family: 'Inter', fallbacks: '-apple-system, system-ui, sans-serif'},
    heading: {weight: 'semibold', weights: {1: 'bold', 2: 'bold'}},
    code: {
      family: 'Geist Mono',
      fallbacks: '"SF Mono", ui-monospace, monospace',
    },
  },

  /**
   * Radius scale. `base` is the unit in px; `multiplier` scales every step
   * (0 = square and brutalist, 2 = very soft). --radius-none, --radius-full
   * and --radius-data-key are fixed and never scaled.
   *
   * Reference: `astryx docs shape`.
   */
  radius: {base: 4, multiplier: 1},

  /**
   * Motion. Two knobs set how it feels. tempo also times the touch springs;
   * character sets only the CSS curves for now:
   *   tempo — 1 is Astryx's own; 0.75 the quickest, 1.5 the slowest.
   *   character — 'crisp' | 'standard' | 'expressive': the entrance and move
   *     curves (--ease-entrance, --ease-move). --ease-exit, the curve for
   *     something leaving, is the same at every character; exits and fades
   *     never overshoot.
   *   e.g. motion: {tempo: 0.85, character: 'crisp'}
   * Finger tracking, momentum, the rubber band, the on-screen keyboard,
   * hover-intent delays, gesture thresholds, the press's onset delay, cancel
   * distance and tap flash, and busy loops never follow them; the press
   * release fade follows tempo, up to the 200 ms Reduce Motion cap.
   *
   * A duration scale in ms wins over tempo for the durations it sets. Each of
   * fast/medium/slow also gets a -min and -max sibling computed with `ratio`
   * (min = base × ratio, max = base ÷ ratio), so a component can pick a longer
   * or shorter variant of the same tempo.
   *   Snappy {fast: 100, medium: 250} · Default {fast: 175, medium: 410, slow: 975}
   *   Cinematic {fast: 200, medium: 500, slow: 1200}
   * `easing` overrides --ease-standard. Explicit `tokens` win over both.
   *
   * Reference: `astryx docs motion`.
   */
  motion: {fast: 175, medium: 410, slow: 975, ratio: 0.75},

  // ───────────────────────────────────────────────────────────────────────
  // tokens — explicit overrides, which beat anything the scales generated.
  // A string applies to both colour modes; a [light, dark] tuple compiles to
  // CSS light-dark(). List only what you want to change.
  //
  // `astryx docs tokens/tokens-color` PRINTS THE WHOLE TABLE — every colour token
  // with its light and dark default (`astryx docs tokens` lists every category). Read it before hand-writing colours: most of what you
  // want already has a semantic name, and the defaults tell you what you are
  // moving away from.
  //
  // The families, so you know what exists:
  //   --color-*        accent, on-accent · background-{body,surface,card,popover,
  //                    muted,inverted} · text-* · icon-* · border,
  //                    border-emphasized, border-control ·
  //                    overlay{,-hover,-pressed} ·
  //                    success/warning/error (+ -muted, on-*) · skeleton, track,
  //                    shadow, tint-hover · categorical {blue,cyan,gray,green,
  //                    orange,pink,purple,red,teal,yellow} ×
  //                    {background,border,icon,text}
  //   --spacing-*      0 · 0-5 · 1 … 12
  //   --size-element-* sm · md · lg (control heights)
  //   --focus-outline-* width · style · color · offset
  //   --border-width   hairline thickness shared by bordered surfaces
  //   --radius-*       none · inner · element · container · page · chat · full
  //                    · data-key (chat defaults to container; data-key is the
  //                    fixed corner of a chart legend or tooltip key)
  //   --shadow-*       low/med/high + inset-{hover,selected,success,warning,error}
  //   --duration-*     {fast,medium,slow} × {-min, base, -max} · exit
  //                    (dismissal; defaults to fast)
  //   --ease-*         standard (state) · entrance (arriving) · move (on
  //                    screen) · exit (leaving)
  //   --font-family-*  body · heading · code
  //   --font-size-*    4xs … 5xl
  //   --font-weight-*  normal · medium · semibold · bold
  //   --text-*         {heading-1…6, body, large, label, code, supporting,
  //                    display-1…3} × {-size, -weight, -leading}
  //   --color-syntax-* code highlighting · --color-data-* charts
  // ───────────────────────────────────────────────────────────────────────
  tokens: {
    // Keep generated roles connected to the accepted palette. Uncomment the
    // import above, then map each reviewed semantic role this way.
    // '--color-background-surface': [
    //   palette.neutral.light[100],
    //   palette.neutral.dark[15],
    // ],
    '--color-accent': ['#0064E0', '#0171E3'],
    // Changing an accent means owning its on-colour: this is the label that
    // sits on top of the fill above, in each mode.
    '--color-on-accent': ['#FFFFFF', '#FFFFFF'],
    '--color-background-body': ['#F1F4F7', '#111112'],
    '--focus-outline-color': 'var(--color-accent)',
    '--shadow-low': '0 1px 2px light-dark(#0000001A, #00000066)',
  },

  /** Optional theme-family-local roles accept any valid CSS custom-property name;
   *  prefixes do not establish ownership. */
  // localTokens: {},

  // ───────────────────────────────────────────────────────────────────────
  // components — per-component CSS, emitted inside
  // `@scope ([data-astryx-theme="my-theme"])`, so it only touches your theme.
  //
  // Keys are the component's stable class minus the `astryx-` prefix
  // (`astryx-button` → `button`, `astryx-side-nav-item` → `side-nav-item`),
  // including inner parts like `progress-bar-fill`.
  //
  // `astryx component <Name> --detail full` IS THE REFERENCE HERE. It prints
  // that component's theming targets, the visual props and states you can key on,
  // its public CSS variables with defaults, and which standard CSS properties
  // it expands. `astryx component --list` names every component, and
  // `astryx docs styling` covers the escape hatches outside a theme.
  //
  // Style-key forms:
  //   'base'                    every instance
  //   'variant:ghost'           one prop value (any visual prop, not just variant)
  //   'variant:ghost+size:sm'   intersection of two
  //   'checked'                 a state the component reflects
  //   ':hover' / ':focus-visible' / ':disabled' — nested inside any of the above
  //   '@light' / '@dark'        a block inside any of the above that applies
  //                             only in that color mode (properties and
  //                             ':hover' etc. as above); the other mode is
  //                             left as written
  //
  // Write ordinary CSS properties: `borderRadius` and `padding` expand into
  // the component's internal vars for you, concentric radius math included.
  // Set a public CSS var directly when no standard property reaches it — take
  // the name from `astryx component <Name> --detail full`, since a var no
  // component defines compiles to CSS that never applies. Never set a private
  // `--_`-prefixed var; the build rejects it.
  // ───────────────────────────────────────────────────────────────────────
  components: {
    button: {
      base: {
        borderRadius: 'var(--radius-full)',
        fontWeight: 'var(--font-weight-semibold)',
        // A public var from `astryx component Button --detail full` — no
        // CSS-property equivalent exists for it.
        '--button-focus-offset': '2px',
        // Interaction states live inside the same block.
        ':hover': {transform: 'translateY(-1px)'},
        ':active': {transform: 'translateY(0)'},
        // A value for one color mode only — any property, not just a colour:
        // '@dark': {fontWeight: 'var(--font-weight-medium)'},
      },
      'variant:ghost': {borderWidth: '1px', borderStyle: 'solid'},
      'variant:destructive+size:sm': {letterSpacing: '0.02em'},
      // A value that is not built in becomes a NEW variant: `astryx theme
      // build` writes the module augmentation, so <Button variant="quiet" />
      // typechecks wherever this theme is active. Add one only where the
      // product will render it — an unused variant is invisible work.
      'variant:quiet': {
        backgroundColor: 'var(--color-background-muted)',
        color: 'var(--color-text-secondary)',
      },
    },
    // Container components take `padding` too; it expands to their layout tokens.
    card: {
      base: {
        borderRadius: 'var(--radius-container)',
        padding: 'var(--spacing-6)',
      },
    },
    // The same mechanism adds custom Text types: <Text type="hero" />.
    text: {'type:hero': {fontSize: 'var(--font-size-4xl)', lineHeight: '1.05'}},
  },

  // ───────────────────────────────────────────────────────────────────────
  // Everything below takes React values, so it needs a .tsx file or an
  // imported module. Commented out for that reason.
  // ───────────────────────────────────────────────────────────────────────

  /**
   * Swap the artwork behind semantic icon names — every component that asks
   * for `check`, `close`, `chevron-down` gets yours. An entry may also be a
   * pure function of `{size, variant}` that picks artwork for the size Icon
   * renders at.
   * Reference: `astryx docs icons` lists the names.
   */
  // icons: {check: <MyCheck />, info: ({size}) => <MyInfo bold={size === 'sm'} />},

  /**
   * The icon variant names this theme supports, listed once for the whole
   * theme. An icon entry function receives `variant` typed as these names.
   * A theme that sets the list replaces the one it would inherit; omit it to
   * inherit the base's list.
   * Reference: `astryx docs icons`.
   */
  // iconVariants: ['outline', 'filled'],

  /**
   * Choose which shared icon a component's own icon role uses, by slot, such
   * as `code-block-copy` for CodeBlock's copy button. A value is an icon name,
   * `null` to hide the icon, a partial `{icon, variant, size}` request, or a
   * pure function of the slot's state that returns one.
   * Keep a slot function in its own module and import it, so a built theme
   * can import it too. Here `copySlot` is
   * `({copied}) => ({icon: copied ? 'checkDouble' : 'copy'})`.
   * Reference: `astryx docs icons`; each component's docs list its slots.
   */
  // componentIcons: {'code-block-copy': copySlot},

  /**
   * Replace the small components that DRAW control state — the checkbox box,
   * the radio dot, the mark on a chosen option — by indicator name rather than
   * per call site. Replacing `check` re-skins every single-selection mark in
   * the app at once.
   * Reference: `astryx component Indicator`.
   */
  // indicators: {check: RadioIndicator},

  /**
   * Code highlighting: sets the --color-syntax-* tokens. Presets live in
   * `@astryxdesign/core/theme/syntax`.
   */
  // syntax: dracula,

  /**
   * Content sitting on an inverted surface — a dark toast in light mode, a
   * light popover in dark mode. Same shape as the theme itself (tokens and
   * components). Sensible values are generated if you say nothing, so override
   * only where your palette needs it.
   * Reference: `astryx component MediaTheme`, which reads these.
   */
  // onDark: {tokens: {'--color-accent': '#90CAF9'}, components: {button: {'variant:ghost': {borderWidth: '1px'}}}},
  // onLight: {tokens: {'--color-accent': '#0B5FCC'}},

  // ───────────────────────────────────────────────────────────────────────
  // Theme adaptations
  // ───────────────────────────────────────────────────────────────────────

  /**
   * Opt-in values for reviewed environmental conditions. Width points use the
   * fixed names `sm`, `md`, `lg`, `xl`, and `2xl`; overriding the map alone
   * emits no CSS. Fields inside `when` are ANDed, and matching rules cascade in
   * authored order so later writes win.
   *
   * `from` includes its point; `below` excludes it. The other supported axes
   * are primary-pointer precision, contrast preference, and motion preference.
   * Component writes in a rule are validated exactly like root `components`.
   * The one addition: a custom value that is valid only because a theme
   * enrolls it must be declared at the root first, since generated type
   * augmentation is unconditional; a rule may then restyle it.
   */
  // Adaptations are opt-in. Uncomment and edit the example below when the
  // theme needs environmental values.
  // adaptations: {
  //   widthBreakpoints: {
  //     sm: 640,
  //     md: 768,
  //     lg: 1024,
  //     xl: 1280,
  //     '2xl': 1536,
  //   },
  //   rules: [
  //     {
  //       // Narrow at every pointer precision.
  //       when: {width: {below: 'md'}},
  //       value: {tokens: {'--spacing-4': '0.75rem'}},
  //     },
  //     {
  //       // Taller controls under a finger or stylus at every width.
  //       when: {pointer: 'coarse'},
  //       value: {
  //         tokens: {
  //           '--size-element-sm': '36px',
  //           '--size-element-md': '40px',
  //           '--size-element-lg': '44px',
  //         },
  //       },
  //     },
  //     // Combined conditions are peers, not nested syntax:
  //     // {
  //     //   when: {
  //     //     width: {from: 'lg', below: 'xl'},
  //     //     pointer: 'coarse',
  //     //     contrast: 'more',
  //     //     motion: 'reduce',
  //     //   },
  //     //   value: {components: {card: {base: {borderWidth: '2px'}}}},
  //     // },
  //   ],
  // },
});
