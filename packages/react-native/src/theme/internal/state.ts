// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Theme state shared by AstryxProvider, Theme, MediaTheme and useAstryx (private to the library).
 *
 * A provider holds `AstryxInputs` — the theme definition, the requested and system modes, the on-media side,
 * the window width, the text scale, the registries and the system settings — and the `Astryx` value derived
 * from them. Nested providers start from their parent's inputs and replace only what they set, so a nested
 * Theme re-themes its subtree (theme-environment E5) and a MediaTheme flips only the surface side.
 */
import {createContext, useContext, useSyncExternalStore} from 'react';
import {Appearance, Dimensions, I18nManager, Platform} from 'react-native';
import {createIconResolver} from '../../icons/resolver';
import {isAndroid, isIOS} from '../../platform/constants';
import type {
  IconAssetRegistry,
  IconResolver,
  NativeTheme,
} from '../../icons/registry';
import type {SystemSettings} from '../../platform/useSystemSettings';
import {
  createFontResolver,
  type FontRegistry,
  type FontResolver,
} from '../fonts';
import type {ThemeComponentOverrides} from '../componentOverrideTypes';
import {defaultTheme} from '../generated/defaultTheme';
import type {
  ColorValue,
  DeepPartial,
  ThemeDefinition,
  Tokens,
} from '../generated/Tokens';

export type ModePreference = 'system' | 'light' | 'dark';
export type MediaSide = 'dark' | 'light';

export interface Astryx {
  /** Tokens for the current mode with the adaptation layers that hold and any on-media overrides applied. */
  readonly tokens: Tokens;
  /** The side the tokens were resolved for (a MediaTheme side wins over the provider mode). */
  readonly mode: 'light' | 'dark';
  readonly themeName: string;
  /** The text-size setting (`useWindowDimensions().fontScale`), or the provider's test/doc-site override. `scaled()` uses it. */
  readonly textScale: number;
  /**
   * The factor `textStyle()` applies to type itself: the provider's `textScaleOverride`, else 1. React Native already
   * grows type with the system text size (allowFontScaling), so an override compounds with that setting; no caps.
   */
  readonly typeScale: number;
  /** `I18nManager.isRTL`, or the direction of the nearest InternationalizationProvider. */
  readonly isRTL: boolean;
  readonly isReduceMotion: boolean;
  readonly isReduceTransparency: boolean;
  readonly isIncreaseContrast: boolean;
  readonly isBoldText: boolean;
  /** Reduce Motion's Prefer Cross-Fade Transitions (iOS): morphs become cross-fades. */
  readonly prefersCrossFadeTransitions: boolean;
  /** Reduce Bright Effects (iOS 26.4+): a drawn glass button in a dark appearance dims when pressed instead of brightening. */
  readonly isReduceBrightEffects: boolean;
  /** Show Borders (iOS 26.1+; Button Shapes before): interactive drawn glass draws the system's glass outline; drawn text bar buttons underline their words. */
  readonly isShowBorders: boolean;
  readonly icons: IconResolver;
  readonly fonts: FontResolver;
  /** The theme's pinned dark elevated levels (`native.elevated.dark`; `theme/elevated.ts`), when it pins them. */
  readonly elevatedDark?: readonly [string, string];
  /** A metric beside text, grown with the text-size setting. Never for layout spacing. */
  scaled(dp: number): number;
  /**
   * `color.borderEmphasized` under Increase Contrast, else `color.border`. A theme with its own `increasedContrast` layer
   * (iOS Default) keeps `color.border` there: its layer already says what each border is under Increase Contrast.
   */
  border(): ColorValue;
}

export interface AstryxInputs {
  readonly theme: ThemeDefinition;
  readonly modePreference: ModePreference;
  readonly systemMode: 'light' | 'dark';
  readonly media: MediaSide | null;
  readonly width: number;
  readonly textScale: number;
  readonly textScaleOverride: number | undefined;
  readonly fonts: FontRegistry | undefined;
  readonly icons: IconAssetRegistry | undefined;
  readonly nativeTheme: NativeTheme | undefined;
  /** The provider's component-override layer, applied after the theme's and the native theme's (DECISIONS I13). */
  readonly components: ThemeComponentOverrides | undefined;
  /**
   * The token paths the providers above laid over the theme (`AstryxProvider tokens={{light: {color: {accent}}}}` →
   * `color.accent`), outermost first, each once: what a native control's theme adapter checks against the tokens the
   * system control can take (platform/presentation/tokenReach.ts). Empty: no token override.
   */
  readonly tokenOverridePaths: readonly string[];
  readonly settings: SystemSettings;
  readonly isRTL: boolean;
}

/**
 * The inputs that do not depend on the mode (everything but the requested and system modes). A provider keeps one stem
 * while only the mode changes, and its resolved values per mode with it (`resolvedThemes`): a Light/Dark flip swaps
 * references instead of rebuilding the Astryx value, its resolvers and the style trees keyed on them.
 */
export type AstryxStem = Omit<AstryxInputs, 'modePreference' | 'systemMode'>;

export interface AstryxContextValue {
  readonly inputs: AstryxInputs;
  readonly astryx: Astryx;
  /** The mode-independent part of `inputs`: the same object for every mode of one provider (what nested providers key on). */
  readonly stem: AstryxStem;
}

export const AstryxContext = createContext<AstryxContextValue | null>(null);
AstryxContext.displayName = 'AstryxContext';

export const NO_SETTINGS: SystemSettings = {
  isReduceMotion: false,
  isReduceTransparency: false,
  isIncreaseContrast: false,
  isBoldText: false,
  prefersCrossFadeTransitions: false,
  isReduceBrightEffects: false,
  isShowBorders: false,
};

type Mergeable = Record<string, unknown>;
const isPlainObject = (value: unknown): value is Mergeable =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Applies a DeepPartial over a complete tree; arrays and leaves replace. */
export function deepMerge<T>(base: T, patch: DeepPartial<T> | undefined): T {
  if (!patch) {
    return base;
  }
  const out: Mergeable = {...(base as Mergeable)};
  for (const [key, value] of Object.entries(patch as Mergeable)) {
    out[key] =
      isPlainObject(value) && isPlainObject(out[key])
        ? deepMerge(out[key], value as DeepPartial<unknown>)
        : value;
  }
  return out as T;
}

/** The Astryx surface the bundle runs on, as an adaptation's `platform` names it; `other` matches no platform rule. */
export type AdaptationPlatform = 'ios' | 'android' | 'web' | 'other';

/** The platform the bundle runs on, as an adaptation's `platform` names it (read at call time: tests switch it). */
export function adaptationPlatform(): AdaptationPlatform {
  return isIOS()
    ? 'ios'
    : isAndroid()
      ? 'android'
      : Platform.OS === 'web'
        ? 'web'
        : 'other';
}

/**
 * Whether an adaptation condition holds on this device. Every field it names must hold (they AND together): a
 * phone/tablet is always a coarse pointer; `platform` holds on that platform only; `widthBelow` holds below that width.
 */
export function adaptationHolds(
  when: ThemeDefinition['adaptations'][number]['when'],
  width: number,
  platform: AdaptationPlatform = adaptationPlatform(),
): boolean {
  if (when.pointer === 'fine') {
    return false;
  }
  if (when.platform !== undefined && when.platform !== platform) {
    return false;
  }
  if (when.widthBelow !== undefined && !(width < when.widthBelow)) {
    return false;
  }
  return true;
}

const tokenCache = new WeakMap<ThemeDefinition, Map<string, Tokens>>();
const warnedComponentRules = new WeakMap<ThemeDefinition, Set<number>>();

/**
 * Development only: a holding adaptation rule that carries `components` gets one warning per theme and rule. The
 * runtime applies a rule's tokens; its component overrides are accepted but not applied yet.
 */
function warnUnappliedComponents(
  theme: ThemeDefinition,
  holding: readonly boolean[],
): void {
  if (!__DEV__) {
    return;
  }
  theme.adaptations.forEach((rule, index) => {
    if (!holding[index]) {
      return;
    }
    const targets = Object.keys(rule.components ?? {});
    if (targets.length === 0) {
      return;
    }
    let warned = warnedComponentRules.get(theme);
    if (!warned) {
      warned = new Set();
      warnedComponentRules.set(theme, warned);
    }
    if (warned.has(index)) {
      return;
    }
    warned.add(index);
    console.warn(
      `Astryx: theme "${theme.name}" adaptation rule ${index} (when ${JSON.stringify(rule.when)}) sets components ` +
        `for ${targets.join(', ')}; React Native does not apply a rule's components yet, only its tokens.`,
    );
  });
}

/** Referentially stable tokens per (theme, side, media, holding adaptations). */
export function tokensFor(
  theme: ThemeDefinition,
  mode: 'light' | 'dark',
  media: MediaSide | null,
  width: number,
  increaseContrast: boolean = false,
): Tokens {
  const side = media ?? mode;
  const platform = adaptationPlatform();
  const holding = theme.adaptations.map(rule =>
    adaptationHolds(rule.when, width, platform),
  );
  // Increase Contrast applies the theme's higher-contrast layer (only themes that carry one: iOS Default).
  const contrast = increaseContrast && theme.increasedContrast !== undefined;
  warnUnappliedComponents(theme, holding);
  const key = `${side}|${media ?? '-'}|${holding.map(Number).join('')}|${contrast ? 'c' : '-'}`;
  let perTheme = tokenCache.get(theme);
  if (!perTheme) {
    perTheme = new Map();
    tokenCache.set(theme, perTheme);
  }
  const cached = perTheme.get(key);
  if (cached) {
    return cached;
  }
  let tokens = theme[side];
  theme.adaptations.forEach((rule, index) => {
    if (holding[index]) {
      tokens = deepMerge(tokens, rule[side]);
    }
  });
  if (contrast) {
    tokens = deepMerge(tokens, theme.increasedContrast?.[side]);
  }
  if (media === 'dark') {
    tokens = deepMerge(tokens, theme.onDark);
  }
  if (media === 'light') {
    tokens = deepMerge(tokens, theme.onLight);
  }
  perTheme.set(key, tokens);
  return tokens;
}

export function effectiveMode(
  inputs: Pick<AstryxInputs, 'modePreference' | 'systemMode'>,
): 'light' | 'dark' {
  return inputs.modePreference === 'system'
    ? inputs.systemMode
    : inputs.modePreference;
}

const roundScaled = (n: number) => Math.round(n * 100) / 100;

export function createAstryx(inputs: AstryxInputs): Astryx {
  return createAstryxWith(
    inputs,
    createIconResolver({
      icons: inputs.icons,
      nativeTheme: inputs.nativeTheme,
      themeName: inputs.theme.name,
    }),
    createFontResolver(inputs.fonts),
  );
}

/** createAstryx with the resolvers given: they depend only on the stem, so every mode of one provider shares them. */
function createAstryxWith(
  inputs: AstryxInputs,
  icons: IconResolver,
  fonts: FontResolver,
): Astryx {
  const mode = effectiveMode(inputs);
  const tokens = tokensFor(
    inputs.theme,
    mode,
    inputs.media,
    inputs.width,
    inputs.settings.isIncreaseContrast,
  );
  const {settings, textScale} = inputs;
  return {
    tokens,
    mode: inputs.media ?? mode,
    themeName: inputs.theme.name,
    textScale,
    typeScale: inputs.textScaleOverride ?? 1,
    isRTL: inputs.isRTL,
    isReduceMotion: settings.isReduceMotion,
    isReduceTransparency: settings.isReduceTransparency,
    isIncreaseContrast: settings.isIncreaseContrast,
    isBoldText: settings.isBoldText,
    prefersCrossFadeTransitions: settings.prefersCrossFadeTransitions,
    isReduceBrightEffects: settings.isReduceBrightEffects,
    isShowBorders: settings.isShowBorders,
    icons,
    fonts,
    ...(inputs.theme.native?.elevated?.dark !== undefined
      ? {elevatedDark: inputs.theme.native.elevated.dark}
      : null),
    scaled: (dp: number) => roundScaled(dp * textScale),
    // Increase Contrast swaps ordinary borders for the strong one, unless the theme carries its own contrast layer (iOS
    // Default: UIKit keeps the separator, so its `border` stays and only the strong role draws systemGray).
    border: () =>
      settings.isIncreaseContrast &&
      inputs.theme.increasedContrast === undefined
        ? tokens.color.borderEmphasized
        : tokens.color.border,
  };
}

/** A provider's resolved values for one stem: the context value per (requested, system) mode, the Astryx value per side. */
export interface ResolvedThemes {
  readonly stem: AstryxStem;
  /** The context value for these modes: the same object for the same modes, its `astryx` the same for the same side. */
  value(
    modePreference: ModePreference,
    systemMode: 'light' | 'dark',
  ): AstryxContextValue;
}

/**
 * The values one stem resolves to, built on first use and kept for the stem's life (at most two Astryx values, light and
 * dark, and one context value per requested mode — per system scheme for System). `useAstryx()` therefore keeps its identity per (theme
 * inputs, side): flipping back to a mode returns the very object that mode had, so createStyles' trees keyed on its
 * tokens and resolvers are reused instead of rebuilt.
 */
export function resolvedThemes(stem: AstryxStem): ResolvedThemes {
  const icons = createIconResolver({
    icons: stem.icons,
    nativeTheme: stem.nativeTheme,
    themeName: stem.theme.name,
  });
  const fonts = createFontResolver(stem.fonts);
  const bySide = new Map<'light' | 'dark', Astryx>();
  const byModes = new Map<string, AstryxContextValue>();
  return {
    stem,
    value(modePreference, systemMode) {
      // A requested Light or Dark ignores the system's scheme: one value for it, whatever the system says (`systemMode` is
      // read only while following the system: effectiveMode, navigation/chrome/colorScheme.ts). Applying the request to
      // the window (AstryxAppearance.setOverride) changes the scheme React Native reports a moment after the flip; keyed
      // on it, that echo handed every consumer a new value and re-rendered the whole tree with nothing to change.
      const key =
        modePreference === 'system' ? `system|${systemMode}` : modePreference;
      const known = byModes.get(key);
      if (known !== undefined) {
        return known;
      }
      const inputs: AstryxInputs = {...stem, modePreference, systemMode};
      const side = effectiveMode(inputs);
      let astryx = bySide.get(side);
      if (astryx === undefined) {
        bySide.set(side, (astryx = createAstryxWith(inputs, icons, fonts)));
      }
      const value: AstryxContextValue = {inputs, astryx, stem};
      byModes.set(key, value);
      return value;
    },
  };
}

/** The last no-provider value and the window inputs it was built for. */
let lastFallback: {
  systemMode: 'light' | 'dark';
  width: number;
  fontScale: number;
  isRTL: boolean;
  value: AstryxContextValue;
} | null = null;

/**
 * The no-provider value for these window inputs: one object shared by every component outside a provider (so their
 * resolvers, and the style trees createStyles keys on them, are shared too), rebuilt only when an input changes.
 */
function fallbackValue(
  systemMode: 'light' | 'dark',
  width: number,
  fontScale: number,
): AstryxContextValue {
  const isRTL = I18nManager.isRTL;
  const last = lastFallback;
  if (
    last !== null &&
    last.systemMode === systemMode &&
    last.width === width &&
    last.fontScale === fontScale &&
    last.isRTL === isRTL
  ) {
    return last.value;
  }
  const inputs: AstryxInputs = {
    theme: defaultTheme,
    modePreference: 'system',
    systemMode,
    media: null,
    width,
    textScale: fontScale,
    textScaleOverride: undefined,
    fonts: undefined,
    icons: undefined,
    nativeTheme: undefined,
    components: undefined,
    tokenOverridePaths: [],
    settings: NO_SETTINGS,
    isRTL,
  };
  const {
    theme,
    media,
    textScale,
    textScaleOverride,
    fonts,
    icons,
    nativeTheme,
    components,
    tokenOverridePaths,
    settings,
  } = inputs;
  const stem: AstryxStem = {
    theme,
    media,
    width,
    textScale,
    textScaleOverride,
    fonts,
    icons,
    nativeTheme,
    components,
    tokenOverridePaths,
    settings,
    isRTL,
  };
  const value: AstryxContextValue = {
    inputs,
    astryx: createAstryx(inputs),
    stem,
  };
  lastFallback = {systemMode, width, fontScale, isRTL, value};
  return value;
}

/** The no-provider value now (the window's colour scheme and dimensions read when asked; the same object while they hold). */
function systemFallback(): AstryxContextValue {
  const {width, fontScale} = Dimensions.get('window');
  return fallbackValue(
    Appearance.getColorScheme() === 'dark' ? 'dark' : 'light',
    width,
    fontScale,
  );
}

/** One subscription per component outside a provider: the colour scheme and the window's dimensions. */
function subscribeSystem(onChange: () => void): () => void {
  const appearance = Appearance.addChangeListener(onChange);
  const dimensions = Dimensions.addEventListener('change', onChange);
  return () => {
    appearance.remove();
    dimensions.remove();
  };
}

const subscribeNothing = (): (() => void) => () => undefined;
const noFallback = (): null => null;

/**
 * The current provider's inputs, or the no-provider defaults (core default theme, system mode, settings off). Inside a
 * provider (every app) it is one context read: the window's scheme and dimensions are the provider's to follow, so a
 * component does not subscribe to them itself (a dimensions listener and a colour-scheme store per useAstryx would be
 * the bulk of a list cell's mount); outside one it follows them through one external store.
 */
export function useAstryxContextValue(): AstryxContextValue {
  const context = useContext(AstryxContext);
  const fallback = useSyncExternalStore(
    context ? subscribeNothing : subscribeSystem,
    context ? noFallback : systemFallback,
  );
  return context ?? (fallback as AstryxContextValue);
}
