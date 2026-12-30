// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The web-parity report's native presentation section (report.ts): the inline controls that can draw the operating
 * system's control (src/platform/presentation) sit outside the token audit — a native control has no `use…Styles` hook
 * to fingerprint — so their vocabulary alignment with core and their deliberate divergences are written here.
 */

export function nativePresentationSection(): string[] {
  return [
    '## Native presentation (outside the token audit)',
    '',
    "Button, TextInput, Switch and the date family can draw the operating system's own control instead of the Astryx one (`src/platform/presentation`; the platform package's README \"Native controls\"). **Astryx draws by default** (upstream-gaps G70): the OS control shows only where a theme asks (`native.presentation`, iOS Default's `'all'`), the app's provider opts in (`nativePresentation`) or a component's `presentation` asks. The token rows above compare the default (Astryx) presentation only; a native control's appearance is the platform's and **does not match web, deliberately** (upstream-gaps G46).",
    '',
    '### Vocabulary alignment with core',
    '',
    "Core's `presentation` names a surface: menus and selectors take `popover | bottom-sheet | adaptive`, and DateInput, DateTimeInput and TimeInput take AST-043's `popover | bottom-sheet | native | adaptive-bottom-sheet | adaptive-native` (TimeInput adds `text-input`). React Native DateInput takes only `popover | bottom-sheet | adaptive-bottom-sheet`: it always draws the Astryx picker. The library reuses that vocabulary: `native` and `adaptive-native` mean what they mean in core, with core's coarse-pointer test read as \"the platform host is present\" (every React Native target is touch).",
    '',
    '| Value or prop | Core | React Native library | RN-only |',
    '|---|---|---|---|',
    '| `native` | DateInput/DateTimeInput/TimeInput: the browser or OS picker on every pointer (not offered by React Native DateInput) | the OS control always; the default control with one development warning where no native host exists | no |',
    "| `adaptive-native` | the OS picker on a coarse pointer, Astryx's popover on a fine one (core's date-input default) | the OS control where the platform host is present, else the default control, silently | no |",
    "| `popover`, `bottom-sheet`, `adaptive-bottom-sheet`, `text-input` | the component's Astryx surfaces | read by the seam as the component's own surface (`default`) | no |",
    "| date family default (omitted `presentation`) | `adaptive-native` (core's DEFAULT_INPUT_PRESENTATION) | `adaptive-bottom-sheet` (contract `libraryDefaults`): the Astryx picker, unless a theme or the provider opts in to native | yes |",
    "| Switch | — (core's Switch is always drawn) | the token-drawn track and thumb by default; React Native's `Switch` (UISwitch / Material switch) under a theme or provider opt-in (`{Switch: 'adaptive-native'}`) on a pill radius; no `presentation` prop | yes |",
    '| `default` (value) | — (core names each Astryx surface instead) | the Astryx-drawn control, for controls with no core `presentation` and no surfaces to name | yes |',
    "| Button `presentation` | — (core Button has no `presentation`) | `'default' \\| 'native' \\| 'adaptive-native'`, library addition (`libraryProps`) | yes |",
    "| TextInput `presentation` | — (core TextInput has no `presentation`) | `'default' \\| 'native' \\| 'adaptive-native'`, library addition (`libraryProps`) | yes |",
    '| provider `nativePresentation` | — (core has no provider default for `presentation`) | on `AstryxCapabilitiesProvider` / `AstryxNativeProvider`: the value an omitted `presentation` takes, per control | yes |',
    '| `nativePresentation="all"` | — | every control `adaptive-native` | yes |',
    '| `nativePresentation="none"` | — | every control `default`, over a component\'s own default too | yes |',
    '| BottomSheet `presentation` `auto \\| native \\| drawn` (iOS) | — | predates this alignment (upstream-gaps G44); kept, not in the inline-control seam | yes |',
    '',
    '### Deliberate divergences of the native presentation',
    '',
    '| Control | What differs from web |',
    '|---|---|',
    "| Button, iOS | UIButton.Configuration: `.filled()` / `.tinted()` / `.plain()` shapes, system type and padding, `buttonSize` small/medium/large instead of `size.element*`, tint = `color.accent` with system-derived tinted fills, destructive in `systemRed` (`UIButtonRoleDestructive`), Liquid Glass for floating buttons on iOS 26+, system activity indicator, UIKit's disabled look, SF Symbol icons |",
    '| Button, Android | Material 3 MaterialButton: filled / tonal / text / elevated types, Material type scale and heights (32/40/48 dp), accent-derived container colours instead of `color.neutral`, Material disabled colours (on-surface 12 % / 38 %), destructive in `color.error`; no icon |',
    '| Button, both | No tooltip bubble (the words stay the hint), no theme component overrides, no press shrink, no drawn focus ring, one floating style for every `elevation`; inside ButtonGroup/InputGroup the default button is kept |',
    "| TextInput box, iOS | UITextField `.roundedRect`: system border, radius and fill, system type by size (subheadline/body/title3), UIKit's clear button, status as a 1 pt border in the status icon colour (error also tints the caret), no status icon in the box, SF Symbol start icon, system spinner |",
    "| TextInput box, Android | Material 3 outlined TextInputLayout: outline and radius, 40/48/56 dp boxes, Material's clear and password-visibility end icons, status as the outline colour, no status icon; no start icon |",
    "| Switch, system (opt-in only) | UISwitch / Material switch: platform metrics (`size` sets the row rhythm only), the system thumb on iOS (white; glass on iOS 26), UIKit's own colours under iOS Default, the system green where the white thumb would vanish (G59), the platform's own dim when disabled and its own flick haptic; Y2K's square switch stays drawn |",
    "| TextInput, both | The label above and the description and status message below stay Astryx's (the message is always detached); inside InputGroup the default field is kept |",
    '',
  ];
}
