# Custom themes

Every Astryx component reads its colours, corner radii, spacing, type, shadows and motion from a theme. An app can ship
its own: take a built-in theme, change what it needs, and apply it at the root or to one subtree. This page covers the
theme object, the helpers that build one, runtime token changes, themes from an Astryx web app, component overrides,
light and dark, and how far a theme reaches the system's own chrome.

The live catalog shows one: the example app's Theme page, example "Custom theme" (a coral accent, rounder corners and a
primary-button override on a small screen with a header, a sheet and a tab bar, in light and dark).

Contents: [1. The theme object](#1-the-theme-object) · [2. Define a theme](#2-define-a-theme) ·
[3. Apply it](#3-apply-it) · [4. Change tokens at runtime](#4-change-tokens-at-runtime) ·
[5. From an Astryx web theme](#5-from-an-astryx-web-theme) · [6. Component overrides](#6-component-overrides) ·
[7. Light, dark and Increase Contrast](#7-light-dark-and-increase-contrast) ·
[8. What reaches the system chrome](#8-what-reaches-the-system-chrome) · [9. Limits](#9-limits)

## 1. The theme object

A theme is a `ThemeDefinition`: plain data, typed, exported from the package root with the token types (`Tokens`,
`ColorTokens`, `RadiusTokens`, `SpaceTokens`, `DeepPartial`). The built-in themes are `ASTRYX_THEMES` (Neutral, Stone,
Matcha, Gothic, Chocolate, Butter, Y2K, and iOS Default on iOS), each also exported by name (`stoneTheme`, …).

| Field               | What it holds                                                                                                                                      |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`              | the theme's name (pickers, persistence, the native appearance)                                                                                     |
| `light`, `dark`     | a complete `Tokens` set per mode: `color`, `space`, `radius`, `size`, `font`, `shadow`, `motion`, `focus`                                          |
| `adaptations`       | token layers applied while a condition holds (`{when: {widthBelow: 600}, light, dark}`, `{when: {platform: 'ios'}, light, dark}`)                  |
| `onDark`, `onLight` | token layers for content on a dark or light surface (`MediaTheme`: media overlays, toasts, scrims)                                                 |
| `local`             | theme-local values by name, read only by code written for that theme                                                                               |
| `components`        | optional: component override rules (section 6), the last style layer of each drawn component                                                       |
| `increasedContrast` | optional: token layers applied while the system's Increase Contrast setting is on (section 7)                                                      |
| `native`            | optional: the theme's native defaults (presentation, icon source and weight, text field and button shape, haptics, the platforms it is offered on) |
| `springs`           | optional: the theme's motion springs in (duration, bounce) form                                                                                    |

Every token set is complete, so the reliable way to make a theme is to start from a built-in one and change it.

## 2. Define a theme

`withTokenOverrides(theme, {light, dark})` lays partial token values over a theme's two token sets and returns a new
`ThemeDefinition` (everything else, components included, is the base theme's). Spread it to rename the theme, add
component rules and set the other fields:

<!-- example: define -->

```tsx
import {stoneTheme, withTokenOverrides} from '@astryxdesign/react-native';
import type {ThemeDefinition} from '@astryxdesign/react-native';

// Stone's tokens with a coral accent and rounder corners, in both modes.
const coralTokens = withTokenOverrides(stoneTheme, {
  light: {color: {accent: '#c2410c'}, radius: {container: 20, element: 12}},
  dark: {color: {accent: '#fb923c'}, radius: {container: 20, element: 12}},
});

export const coralTheme: ThemeDefinition = {
  ...coralTokens,
  name: 'coral',
  components: {
    ...stoneTheme.components,
    // Stone draws every button as a capsule; coral's primary button takes the element radius and bold words.
    Button: [
      ...(stoneTheme.components?.Button ?? []),
      {
        when: {variant: 'primary'},
        root: {borderRadius: '$radius.element'},
        text: {fontWeight: '$font.weight.bold'},
      },
    ],
  },
  // While Increase Contrast is on: a deeper accent. This layer is merged as given (no accent cascade), so it names
  // every accent token it changes.
  increasedContrast: {
    light: {
      color: {accent: '#9a3412', textAccent: '#9a3412', iconAccent: '#9a3412'},
      focus: {outlineColor: '#9a3412'},
    },
    dark: {
      color: {accent: '#fdba74', textAccent: '#fdba74', iconAccent: '#fdba74'},
      focus: {outlineColor: '#fdba74'},
    },
  },
};
```

What `withTokenOverrides` changes:

- **An accent carries.** A new `color.accent` also sets the tokens the base theme keeps equal to its accent
  (`textAccent`, `iconAccent`, `focus.outlineColor`), a translucent `accentMuted` (the new accent at the base theme's
  alpha) and `onAccent` (the base theme's on-accent colour, or its opposite when that reads better on the new accent).
  Tokens you name yourself win.
- **Every other token changes only itself.** A new `backgroundBody` does not move `backgroundSurface`, a new
  `radius.element` does not move `radius.inner`. Name each one the design changes.
- **An opaque `accentMuted` stays.** Stone, Matcha, Gothic, Chocolate, Butter and Y2K keep `accentMuted` translucent,
  so it follows a new accent; Neutral's is an opaque colour of its own, so a Neutral-based theme names `accentMuted`
  too (a development warning says so).
- Names the library has no token for are dropped. Values are React Native's: colours as `#rrggbb` / `#rrggbbaa`,
  lengths in dp, font weights as numbers.

A theme's font families are lists tried in order (`font.family.body`); each family needs faces the app registers:
the font files listed in `astryx.shell.fonts` (the generated shell registers them), or `fonts` on the provider
(`{Figtree: {400: 'Figtree-Regular', 600: 'Figtree-SemiBold'}}`). An unregistered family is skipped, and a list with no
match draws the system face.

## 3. Apply it

`AstryxAppRoot` (or `AstryxProvider`) takes the app's theme and mode; `Theme` re-themes a subtree:

<!-- example: apply -->

```tsx
import React from 'react';
import {
  AstryxAppRoot,
  Button,
  Card,
  Text,
  Theme,
  neutralTheme,
} from '@astryxdesign/react-native';
import {coralTheme} from './coral-theme';

export function App(): React.JSX.Element {
  return (
    <AstryxAppRoot theme={coralTheme} mode="system">
      <Card>
        <Text>Saved places</Text>
        <Button
          label="Get directions"
          variant="primary"
          onClick={() => undefined}
        />
      </Card>
      {/* A subtree in another theme and a fixed mode. */}
      <Theme theme={neutralTheme} mode="dark">
        <Button label="Share" variant="secondary" onClick={() => undefined} />
      </Theme>
    </AstryxAppRoot>
  );
}
```

- `mode` is `light`, `dark` or `system` (follows the device). `AstryxAppRoot` and `AstryxProvider` without a `mode`
  keep their parent's (else `system`); a `Theme` without one is `system`, whatever its parent says.
- `Theme` nests: a subtree may take another theme and mode, and only that subtree changes. It renders no view.
- Switching themes at runtime is a state change: pass another `ThemeDefinition` to `theme`. The router's bars, the
  status bar and the native controls follow (section 8).
- `AstryxAppRoot` takes `theme`, `components` and `mode`. For runtime token values (section 4), pass
  `withTokenOverrides(theme, tokens)` as its `theme`, or put an `AstryxProvider` with `tokens` inside it.

## 4. Change tokens at runtime

`AstryxProvider tokens={{light, dark}}` lays token values over the theme it provides (its own `theme`, or the one it
inherits), with the same rules as `withTokenOverrides`: a brand accent per tenant, a section in another colour, a
radius from a setting. Either mode may be left out.

<!-- example: tokens -->

```tsx
import React from 'react';
import {AstryxProvider, Button, neutralTheme} from '@astryxdesign/react-native';
import type {ThemeTokenOverrides} from '@astryxdesign/react-native';

// Neutral's accentMuted is an opaque colour of its own, so a new accent names it too.
const teal: ThemeTokenOverrides = {
  light: {color: {accent: '#0f766e', accentMuted: '#0f766e1f'}},
  dark: {color: {accent: '#5eead4', accentMuted: '#5eead41f'}},
};

export function CheckoutSection(): React.JSX.Element {
  return (
    <AstryxProvider theme={neutralTheme} tokens={teal}>
      <Button label="Pay now" variant="primary" onClick={() => undefined} />
    </AstryxProvider>
  );
}
```

`tokens` is also what the native controls' development warning reads: an override a system control cannot draw (a font
on a native date picker, say) is named once, in development, with what that control does take.

## 5. From an Astryx web theme

`tokenOverridesFromCssVariables(variables, mode)` reads the custom properties an Astryx web theme sets (names with or
without the leading `--`) into token overrides for one mode, so a web app's brand carries to the React Native app:

<!-- example: css-variables -->

```tsx
import {
  stoneTheme,
  tokenOverridesFromCssVariables,
  withTokenOverrides,
} from '@astryxdesign/react-native';
import type {ThemeDefinition} from '@astryxdesign/react-native';

// The custom properties the web app's Astryx theme sets, as name → value.
const brand = {
  '--color-accent': 'light-dark(#c2410c, #fb923c)',
  '--color-accent-muted':
    'color-mix(in srgb, var(--color-accent) 12%, transparent)',
  '--color-background-body': 'light-dark(#fff7ed, #1c1210)',
  '--radius-container': '20px',
  '--radius-element': '0.75rem',
  '--spacing-4': '1.25rem',
};

export const webBrandTheme: ThemeDefinition = {
  ...withTokenOverrides(stoneTheme, {
    light: tokenOverridesFromCssVariables(brand, 'light'),
    dark: tokenOverridesFromCssVariables(brand, 'dark'),
  }),
  name: 'web-brand',
};
```

- Read groups: colour (`--color-*`), radius (`--radius-*`), spacing (`--spacing-<n>`, also `--space-<n>`: `s` + the
  step, `--spacing-0-5` → `space.s0_5`) and size (`--size-*`). Names map to the token names (`--color-background-body` →
  `color.backgroundBody`).
- Values may use `var()` to other names in the same map (with a fallback), `light-dark(light, dark)` (resolved for
  `mode`) and `color-mix(in srgb | oklab | oklch, …)` (mixed in sRGB), plus hex, `rgb()` / `rgba()`, `oklch()`,
  `transparent`, `white` and `black`; lengths in `px`, `rem` / `em` (× 16) or bare numbers.
- A value it cannot read, and a name in those groups with no token here, are left out with a development warning.
  Font, shadow and motion properties are not read: set those tokens directly.

## 6. Component overrides

A component override restyles one component wherever it appears, as the last style layer over its own look (after its
variant and size styles). Rules live in a theme's `components` and in the provider's `components` prop:

<!-- example: components -->

```tsx
import React from 'react';
import {AstryxProvider, Badge, Card, Text} from '@astryxdesign/react-native';
import type {ThemeComponentOverrides} from '@astryxdesign/react-native';

const outlined: ThemeComponentOverrides = {
  // Every card: a 1 dp emphasized border (`when: {}` matches every selection).
  Card: [
    {when: {}, root: {borderWidth: 1, borderColor: '$color.borderEmphasized'}},
  ],
  // Blue badges only: a literal colour per mode.
  Badge: [
    {
      when: {variant: 'blue'},
      root: {backgroundColor: {light: '#dbeafe', dark: '#1e3a8a'}},
    },
  ],
};

export function OutlinedCards(): React.JSX.Element {
  return (
    <AstryxProvider components={outlined}>
      <Card>
        <Text>Harbour Café</Text>
        <Badge label="Open" variant="blue" />
      </Card>
    </AstryxProvider>
  );
}
```

- **Targets.** `COMPONENT_OVERRIDE_TARGETS` lists every component that reads rules (`Badge`, `Banner`, `Button` (also
  `IconButton`, `ToggleButton`), `Card`, `Field`, `Heading`, `InputGroup`, `ProgressBar`, `Section`,
  `SegmentedControl`, `Selector`, `Switch`, `Text`, `TextInput`, …); the type `ThemeComponentOverrides` accepts only
  those names.
- **`when`.** A rule applies when every member equals the component's selection: `variant`, `size`, `status`, `type`,
  and states as `'true'` / `'false'` (`selected`, `pressed`, `disabled`). `pressed` is a finger down, not a toggle's on
  state. `{}` matches every selection. Rules apply in order, later wins. In development, a rule on a member its component
  does not have warns once.
- **Slots.** `root` (fill, border colour, width, style and radius, padding, minimum height, shadow, iOS corner curve),
  `text` (colour, family, weight, size), `icon` (colour), `track` (progress tracks), `scope` (a token patch the
  component's children inherit).
- **Values.** A token reference (`'$color.borderEmphasized'`, `'$radius.element'`, `'$space.s3'`), resolved against the
  current tokens, so it follows the mode and every layer; a literal colour or length; a per-mode literal
  (`{light, dark}`); or the component's own word colour at an opacity (`{currentColor: 0.6}`).
- **Layers.** The theme's `components`, then the provider's `nativeTheme.components`, then the provider's `components`.
  To extend a built-in theme's rules, spread them first (section 2).
- **Disabled.** While a component is disabled, fill and word colours from overrides are not applied (its disabled
  colours stay); shape still applies.
- A component drawn by the system (`presentation: 'native'`) takes none of these (section 8).

## 7. Light, dark and Increase Contrast

- **Both modes, always.** A theme carries a complete `light` and `dark` set; give every override for both. Check each
  pair for contrast: the words on the accent (`onAccent`) and the accent on the page (`backgroundBody`) should stay at or
  above 4.5:1 for text in both modes.
- **Increase Contrast.** While the system setting is on, the theme's `increasedContrast` layer is merged over the
  current mode's tokens. It is merged as given (no accent carry), so name every token it changes, as the `define` example
  does. A theme with no layer of its own draws `color.border` with `color.borderEmphasized` there; the built-in themes
  carry none, iOS Default does.
- **Adaptations** (`adaptations`) are merged before Increase Contrast, in order, while their `when` holds. Every field
  a `when` names must hold: `pointer` (`'coarse'` always holds in an app; `'fine'` never does), `widthBelow` (the window
  is narrower) and `platform` (`'ios'`, `'android'` or `'web'`: the Astryx surface the bundle runs on; Safari on an
  iPhone is `'web'`). A later layer wins on the tokens both set, so put a platform layer after a width layer it refines.
  A platform layer holds at every width: give it every value the platform needs, including any a width-bound layer sets
  that should stay on a wide tablet (Neutral's iOS and Android layers carry its phone display roles, type scale and text
  roles, its control heights sm/md/lg 28/36/44, and on iOS Button's md height `size.buttonMd`, 34.333).
  The library's header and tab bar draw without platform layers (`CoreSizeScope`), at the phone values, at every width.
  A rule may also carry `components` (the theme's `components` shape); React Native accepts it but does not apply it
  yet, and in development the provider warns once per theme and rule while such a rule holds.
- **Your own tokens win.** `AstryxProvider tokens` (or `withTokenOverrides`) applies after every adaptation layer: a
  token you set stays yours on a phone, a tablet and under a platform layer.
- **Media surfaces.** Content on a dark or light surface (`MediaTheme`: video controls, toasts) uses the theme's
  `onDark` / `onLight` layers over the matching mode; set them when the brand needs a different accent there.

## 8. What reaches the system chrome

Everything the library draws takes the whole theme. A system control or bar draws its own chrome and takes only a few
named values: the mode, the accent (the one token colour that crosses to native components), and a radius where the control
has one.

| Surface                                                                                 | Follows the theme?                                                                                                                                                           | Notes                                                                                                                                                                                |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Library-drawn components (drawn header, tab bar, sheets, menus, lists, buttons, inputs) | yes: every token and component override                                                                                                                                      | the drawn `TabBar` marks the selected tab with a neutral `overlayPressed` pill and `iconPrimary`, not the accent (the system tab bar below uses the accent)                          |
| Status bar                                                                              | yes: light or dark glyphs from the page colour (`backgroundBody`) and mode                                                                                                   | the router's screens and modal windows set it                                                                                                                                        |
| Router tab bar, iOS (`render="system"`)                                                 | partly: the selected item's tint is `accent`; a badge's fill and words when the tab sets them                                                                                | iOS 26's glass bar draws unselected items in the label colour whatever `tabBarInactiveTintColor` says (an iOS limit; below iOS 26, `textSecondary`). The bar's glass is the system's |
| Router tab bar, Android                                                                 | yes: `accent` (selected), `textSecondary` (others), `backgroundSurface` (bar), `overlayPressed` (indicator), `error` / `onError` (default badge)                             | Material's metrics and label type                                                                                                                                                    |
| Router stack header, iOS                                                                | partly: `accent` (bar items, back button), `textPrimary` and the label / heading type (titles)                                                                               | the bar's material, metrics and transitions are UIKit's                                                                                                                              |
| Router stack header, Android                                                            | yes: `accent` (icons, text buttons), `textPrimary` and type (titles), `backgroundBody` at rest, `backgroundSurface` (plus a `border` hairline) once content scrolls under it | Material's metrics and lift                                                                                                                                                          |
| System sheets and modal routes, iOS                                                     | partly: light or dark; a route's `sheetCornerRadius`                                                                                                                         | the sheet's material, grabber and dimming are the system's; the content is drawn with the theme                                                                                      |
| System menus (`ContextMenu`, native `DropdownMenu`), iOS                                | light or dark only                                                                                                                                                           | no accent, font or radius; the icons follow the theme's icon source                                                                                                                  |
| Action sheet (native), iOS                                                              | no                                                                                                                                                                           | the system's alert chrome                                                                                                                                                            |
| Native button, text field, date picker (`presentation: 'native'`)                       | partly: mode, `accent`; `onAccent` and `radius.element` on the button; the iOS filled field's `neutral` and radius                                                           | fonts, spacing and component overrides do not reach them; a development warning names an override that cannot                                                                        |
| Material date and time dialogs, Android                                                 | no                                                                                                                                                                           | day / night follows the app configuration, colours are the package's                                                                                                                 |
| Glass and materials, iOS 26                                                             | light or dark, and a tint where a component passes one                                                                                                                       |                                                                                                                                                                                      |

The per-view list, token by token, is the "Theme tokens that reach the native components" table in `platform/README.md`.

## 9. Limits

- **Themes are objects, not CSS.** `theme` takes a `ThemeDefinition`. The web package's runtime `defineTheme()`
  objects, its built CSS and its stylesheets are not read; `tokenOverridesFromCssVariables` (section 5) carries colour,
  radius, spacing and size values only.
- **Fonts in an embedder.** A project opened in an embedder can use only the families in
  `ASTRYX_HOST_FONTS`; it cannot register its own typeface there (a theme naming another family draws the next one in
  its list, else the system face). A standalone build registers its own fonts (section 2).
- **Component overrides** apply to the drawn components in `COMPONENT_OVERRIDE_TARGETS` only. The built-in themes'
  hover-only web rules and values React Native cannot draw are left out (each generated theme lists them in
  `componentReport`).
- **System chrome** keeps its own look beyond the values in section 8: iOS 26's unselected tab items, the system
  sheet's material, menus, alerts and action sheets, and Android's Material dialogs.
- **Only the accent carries.** Every other token override changes that token alone; the Increase Contrast layer and
  hand-written token sets carry nothing.
- A simulator run shows a theme's look; it is not device, accessibility or performance
  qualification.
