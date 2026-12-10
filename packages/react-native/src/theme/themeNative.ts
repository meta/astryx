// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A theme's own native defaults (ThemeDefinition `native`). Published Astryx themes carry none; a hand-written theme
 * written for one platform (iOS Default) sets them:
 * - `presentation`: the native-presentation default for controls (platform/presentation), applied below the
 *   AstryxCapabilitiesProvider's `nativePresentation` and a component's own `presentation`, above the component's default.
 * - `iconSource`: `platform` draws icons with the Symbols engine (SF Symbols) where it has a glyph, the theme's vector
 *   glyphs elsewhere; read by Icon as if the capabilities provider had said it for this theme.
 * - `iconWeight`: how heavy the vector icons' strokes draw (`regular` — Lucide's — `medium`, `bold`); an Icon's own
 *   `weight` prop wins.
 * - `platforms`: where the theme is offered (pickers, deep links); omitted means every platform. Elsewhere a stored or
 *   linked name resolves to the fallback theme (theme/offered.ts).
 * - `textField`: how the native text field draws its box. `bordered` (omitted): the system's own (UITextField's rounded
 *   rect, Material's outlined field). `filled` (iOS Default): no border, the theme's fill and element radius, as the
 *   theme's drawn field boxes, so a form never mixes two field styles. iOS only; Android keeps Material's field.
 * - `textFieldFill`: the filled field's fill. `theme` (omitted): the theme's `neutral` colour, sent to the native field
 *   (a token colour that still crosses the bridge; platform README, "Appearance across the bridge"). `system` (iOS
 *   Default): no colour is sent, and the field draws UIKit's own `tertiarySystemFillColor`, dynamic across mode and
 *   Increase Contrast.
 * - `buttonShape`: the native button's corners. `theme` (omitted): the theme's element radius (`radius.element`, sent as
 *   the appearance's radius: a fixed corner style on iOS, MaterialButton's cornerRadius on Android). `system` (iOS
 *   Default): no radius is sent, and the button keeps the system's own shape (UIKit's dynamic corners, Material's
 *   shape). The filled text field keeps the theme's radius either way (platform README, "Theme tokens that reach the
 *   native views").
 * - `haptics`: the theme's semantic haptic tokens — which feedback each of the library's moments plays (README,
 *   "Haptics"). Omitted tokens keep the library's native-matching table (`HAPTIC_TOKEN_DEFAULTS`); `'none'` silences one.
 *   iOS plays the UIKit kind; Android plays the kind's `HapticFeedbackConstants` chain when the token changes the kind,
 *   else the moment's own chain.
 * - `searchFieldOnElevated` (iOS Default): SearchField's `auto` fill on a sheet, dialog or popover when the platform's glass
 *   paints it (iOS 26+, no Reduce Transparency or Increase Contrast): a literal `fill` lighter than the glass sheet and a
 *   1 pt `rim` around the capsule, per mode, as Apple's own sheet search field (Maps, iOS 26.2) draws. Omitted (every
 *   Astryx theme): the translucent `overlayPressed` model (SearchField/internal/fill.ts). iOS only.
 * Exploration code, not a stable API.
 */
export type ThemePlatform = 'ios' | 'android';

/**
 * A theme's presentation default, in the capabilities provider's `nativePresentation` shape (platform/presentation),
 * restated here so the generated Tokens.ts imports nothing beyond the theme folder: `'all'`, `'none'`, or a per-control
 * map whose values may also be the date family's own surfaces (`popover`, `bottom-sheet`, …: SeamPresentation).
 */
export type ThemeNativePresentation =
  | 'all'
  | 'none'
  | Readonly<
      Partial<
        Record<
          string,
          | 'default'
          | 'native'
          | 'adaptive-native'
          | 'text-input'
          | 'popover'
          | 'bottom-sheet'
          | 'adaptive-bottom-sheet'
        >
      >
    >;

/** UIKit's nine feedback kinds (the platform's `HapticKind`, restated so generated themes import only this folder). */
export type ThemeHapticKind =
  | 'selection'
  | 'impactLight'
  | 'impactMedium'
  | 'impactHeavy'
  | 'impactSoft'
  | 'impactRigid'
  | 'notificationSuccess'
  | 'notificationWarning'
  | 'notificationError';

/**
 * The semantic haptic tokens: one per moment and detail the library plays (README, "Haptics"). `select`: a value
 * changed step by step (segment, tab, picker, detent); `toggle`: a switch or toggle button changed; `edge`: a drag reached
 * a hard end; `thresholdArm` / `thresholdDisarm`: a drag crossed into or back out of its commit point; `commit`: a gesture
 * committed; `open`: a long press opened a menu; `outcomeSuccess` / `outcomeWarning` / `outcomeError`: a result appeared.
 */
export type ThemeHapticToken =
  | 'select'
  | 'toggle'
  | 'edge'
  | 'thresholdArm'
  | 'thresholdDisarm'
  | 'commit'
  | 'open'
  | 'outcomeSuccess'
  | 'outcomeWarning'
  | 'outcomeError';

export type ThemeHaptics = Readonly<
  Partial<Record<ThemeHapticToken, ThemeHapticKind | 'none'>>
>;

/**
 * Literal elevated background levels for presented content in dark mode (iOS; `theme/elevated.ts`): `[level 1, level 2]`
 * (level 1: sheets, popovers, menus, dialogs over the page; level 2: content nested in them). Omitted: derived from the
 * theme's `backgroundBody` with UIKit's elevated lightness steps.
 */
export interface ThemeElevated {
  readonly dark?: readonly [string, string];
}

export interface ThemeNativeDefaults {
  readonly presentation?: ThemeNativePresentation;
  readonly iconSource?: 'theme' | 'platform';
  /** How heavy the vector icons' strokes draw (`Icon` `weight` wins): Lucide's `regular` when omitted. */
  readonly iconWeight?: 'regular' | 'medium' | 'bold';
  readonly platforms?: readonly ThemePlatform[];
  readonly textField?: 'bordered' | 'filled';
  readonly textFieldFill?: 'theme' | 'system';
  readonly buttonShape?: 'theme' | 'system';
  readonly haptics?: ThemeHaptics;
  readonly elevated?: ThemeElevated;
  readonly searchFieldOnElevated?: {
    readonly fill: Readonly<Record<'light' | 'dark', string>>;
    readonly rim: Readonly<Record<'light' | 'dark', string>>;
  };
}
