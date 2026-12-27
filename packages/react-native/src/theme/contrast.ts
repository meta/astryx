// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Dark-mode edges that stay visible (visual audit VA-27–VA-30): token arithmetic only, no literal colour.
 *
 * In dark themes the core border tokens sit too close to the surface: `color.border` (Neutral dark: 10 % white) is
 * about 1.3:1 over `backgroundSurface`, `borderEmphasized` about 1.9:1, and the Switch's off track
 * (`backgroundGray`) about 1.2:1 against its own thumb (`backgroundSurface`). Two rules, light mode untouched (core's
 * look):
 * - `separatorColor`: a divider or a container edge (a List's dividers and frame, a CodeBlock's card frame) takes
 *   `borderEmphasized` in dark — opaque and a step stronger — and `a.border()` otherwise (which already moves to
 *   `borderEmphasized` under Increase Contrast).
 * - `boundaryColor`: a control's boundary that carries its state (a checkbox's unchecked outline, a switch's off
 *   track) is mixed from its token toward `textSecondary` just far enough to reach WCAG's 3:1 for non-text contrast
 *   (SC 1.4.11) over the colour it sits on, in dark; the token is kept when it already reaches it.
 * @position read by component style factories (createStyles), so the result follows the theme and the mode.
 */
import type {ColorValue} from 'react-native';
import type {ColorValue as TokenColor} from './generated/Tokens';
import type {Astryx} from './internal/state';

/** WCAG 2.2 SC 1.4.11: a UI component's boundary against what is next to it. */
export const NON_TEXT_CONTRAST = 3;

type RGBA = [number, number, number, number];

function parse(color: ColorValue): RGBA | null {
  if (typeof color !== 'string') {
    return null;
  }
  const match = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(color);
  if (!match) {
    return null;
  }
  const at = (value: string, index: number) =>
    parseInt(value.slice(index, index + 2), 16) / 255;
  return [
    at(match[1]!, 0),
    at(match[1]!, 2),
    at(match[1]!, 4),
    match[2] ? at(match[2], 0) : 1,
  ];
}

function over([r, g, b, alpha]: RGBA, [br, bg, bb]: RGBA): RGBA {
  return [
    r * alpha + br * (1 - alpha),
    g * alpha + bg * (1 - alpha),
    b * alpha + bb * (1 - alpha),
    1,
  ];
}

function luminance([r, g, b]: RGBA): number {
  const linear = (v: number) =>
    v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** The contrast ratio of `fg` painted over the opaque `bg`, or null when either is not a hex token. */
export function contrastOf(fg: ColorValue, bg: ColorValue): number | null {
  const top = parse(fg);
  const bottom = parse(bg);
  if (!top || !bottom) {
    return null;
  }
  const [hi, lo] = [luminance(over(top, bottom)), luminance(bottom)].sort(
    (x, y) => y - x,
  ) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

function hex([r, g, b]: RGBA): string {
  const byte = (v: number) =>
    Math.round(Math.min(1, Math.max(0, v)) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${byte(r)}${byte(g)}${byte(b)}ff`;
}

/** A divider or container edge: `borderEmphasized` in dark, `a.border()` otherwise. */
export function separatorColor(a: Astryx): ColorValue {
  return a.mode === 'dark' ? a.tokens.color.borderEmphasized : a.border();
}

/** The nearest mix of `color` (composited over `surface`) toward `toward` that reaches 3:1 over `surface`, or `color`. */
function mixToContrast(
  color: ColorValue,
  surface: ColorValue,
  toward: ColorValue,
): ColorValue {
  const ratio = contrastOf(color, surface);
  const from = parse(color);
  const base = parse(surface);
  const to = parse(toward);
  if (ratio === null || ratio >= NON_TEXT_CONTRAST || !from || !base || !to) {
    return color;
  }
  const start = over(from, base);
  for (let step = 1; step <= 20; step += 1) {
    const t = step / 20;
    const mixed: RGBA = [0, 1, 2]
      .map(i => (start[i] as number) * (1 - t) + (to[i] as number) * t)
      .concat(1) as RGBA;
    const candidate = hex(mixed);
    if ((contrastOf(candidate, surface) ?? 0) >= NON_TEXT_CONTRAST) {
      return candidate;
    }
  }
  return toward;
}

/**
 * A state-carrying control boundary over `surface`: `color` in light mode, or wherever it already reaches 3:1; in dark,
 * the nearest mix of `color` (composited over `surface`) toward `textSecondary` that reaches it.
 */
export function boundaryColor(
  a: Astryx,
  color: ColorValue,
  surface: ColorValue = a.tokens.color.backgroundSurface,
): ColorValue {
  if (a.mode !== 'dark') {
    return color;
  }
  return mixToContrast(color, surface, a.tokens.color.textSecondary);
}

type ColorTokens = Astryx['tokens']['color'];
type ColorKey = keyof ColorTokens;

/** The control boundaries that use `boundaryColor`: the token and the surface it sits on. */
export const CONTROL_BOUNDARIES = {
  /** A checkbox's or radio's unchecked outline (CheckboxIndicator `indicatorPaint`). */
  choiceOutline: ['borderEmphasized', 'backgroundSurface'],
  /** The Switch's off track (its thumb is the surface colour). */
  switchOffTrack: ['backgroundGray', 'backgroundSurface'],
} as const satisfies Record<string, readonly [ColorKey, ColorKey]>;

/** A named control boundary for the current theme and mode. */
export function controlBoundary(
  a: Astryx,
  name: keyof typeof CONTROL_BOUNDARIES,
): ColorValue {
  const [token, surface] = CONTROL_BOUNDARIES[name];
  return boundaryColor(a, a.tokens.color[token], a.tokens.color[surface]);
}

/** Every dark-mode boundary colour a theme's colour tokens derive (for the literal-colour gate). */
export function controlBoundaryColors(dark: ColorTokens): ColorValue[] {
  return Object.values(CONTROL_BOUNDARIES).map(([token, surface]) =>
    mixToContrast(dark[token], dark[surface], dark.textSecondary),
  );
}

type IndicatorTokens = Pick<
  ColorTokens,
  'backgroundBody' | 'backgroundSurface' | 'textPrimary'
>;

/** RGB (0–1) to HSL (hue in degrees, saturation and lightness 0–1). */
export function toHsl([r, g, b]: readonly number[]): [number, number, number] {
  const max = Math.max(r!, g!, b!);
  const min = Math.min(r!, g!, b!);
  const l = (max + min) / 2;
  if (max === min) {
    return [0, 0, l];
  }
  const d = max - min;
  const sat = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const hue =
    max === r
      ? (g! - b!) / d + (g! < b! ? 6 : 0)
      : max === g
        ? (b! - r!) / d + 2
        : (r! - g!) / d + 4;
  return [hue * 60, sat, l];
}

function fromHsl(h: number, sat: number, l: number): RGBA {
  if (sat === 0) {
    return [l, l, l, 1];
  }
  const q = l < 0.5 ? l * (1 + sat) : l + sat - l * sat;
  const p = 2 * l - q;
  const channel = (offset: number) => {
    let t = h / 360 + offset;
    if (t < 0) {
      t += 1;
    }
    if (t > 1) {
      t -= 1;
    }
    if (t < 1 / 6) {
      return p + (q - p) * 6 * t;
    }
    if (t < 1 / 2) {
      return q;
    }
    if (t < 2 / 3) {
      return p + (q - p) * (2 / 3 - t) * 6;
    }
    return p;
  };
  return [channel(1 / 3), channel(0), channel(-1 / 3), 1];
}

/** The hue (degrees) and saturation of a hex colour, composited over `backdrop`; null when unreadable. */
export function hueOf(
  color: ColorValue,
  backdrop: ColorValue,
): [number, number] | null {
  const top = parse(color);
  const base = parse(backdrop);
  if (!top || !base) {
    return null;
  }
  const [h, sat] = toHsl(over(top, base));
  return [h, sat];
}

/**
 * A small non-text indicator's fill (a StatusDot), reaching 3:1 (SC 1.4.11) over both the page and the surface it may sit
 * on: `color` where it already does, else the same hue and saturation with its lightness stepped away from the
 * backdrops (darker on light ones) until it does — red stays red and amber amber (light themes' warning, about 1.3–1.8:1
 * on white, becomes a darker amber). `textPrimary` only if no lightness reaches it. The token itself is untouched.
 */
export function indicatorFillFor(
  tokens: IndicatorTokens,
  color: ColorValue,
): ColorValue {
  return stepToContrast(
    color,
    [tokens.backgroundSurface, tokens.backgroundBody],
    NON_TEXT_CONTRAST,
    tokens.textPrimary,
  );
}

/** WCAG 2.2 SC 1.4.3: body text against its background. */
export const TEXT_CONTRAST = 4.5;

/**
 * `color` where it reaches `ratio` against every backdrop, else the same hue and saturation with its lightness stepped
 * away from them (darker on light backdrops, lighter on dark ones; judged on the first backdrop) until it does;
 * `fallback` if no lightness reaches it. The shared rule behind the indicator fill and the destructive text colour: the
 * colour keeps its meaning (red stays red), only its lightness moves.
 */
export function stepToContrast(
  color: ColorValue,
  backdrops: readonly ColorValue[],
  ratio: number,
  fallback: ColorValue,
): ColorValue {
  const worst = (candidate: ColorValue) =>
    Math.min(
      ...backdrops.map(
        backdrop => contrastOf(candidate, backdrop) ?? Number.POSITIVE_INFINITY,
      ),
    );
  if (worst(color) >= ratio) {
    return color;
  }
  const from = parse(color);
  const base = parse(backdrops[0] ?? color);
  if (!from || !base) {
    return color;
  }
  const [h, sat, l] = toHsl(over(from, base));
  const step = luminance(base) > 0.18 ? -0.02 : 0.02;
  for (let next = l + step; next >= 0 && next <= 1; next += step) {
    const candidate = hex(fromHsl(h, sat, next));
    if (worst(candidate) >= ratio) {
      return candidate;
    }
  }
  return fallback;
}

type DestructiveTokens = Pick<
  ColorTokens,
  | 'error'
  | 'onError'
  | 'textError'
  | 'backgroundBody'
  | 'backgroundSurface'
  | 'backgroundPopover'
  | 'overlayPressed'
  | 'textPrimary'
>;

/**
 * Red destructive words (a destructive list row's label and leading icon, a destructive menu row, a destructive glass
 * glyph): the theme's text error colour (`textError`) where it reaches 4.5:1 (WCAG 1.4.3) against the surface, the page,
 * a popover and each pressed (overlayPressed over it), else the same hue at a lightness that does. Token untouched.
 */
export function destructiveTextFor(tokens: DestructiveTokens): TokenColor {
  const pressedOver = (backdrop: ColorValue): ColorValue => {
    const top = parse(tokens.overlayPressed);
    const base = parse(backdrop);
    return top && base ? (hex(over(top, base)) as ColorValue) : backdrop;
  };
  const grounds = [
    tokens.backgroundSurface,
    tokens.backgroundBody,
    tokens.backgroundPopover,
  ];
  return stepToContrast(
    tokens.textError,
    [...grounds, ...grounds.map(pressedOver)],
    TEXT_CONTRAST,
    tokens.textPrimary,
  ) as TokenColor;
}

/**
 * A destructive button's red fill: `error` where its `onError` words reach 4.5:1 on it, else the same hue at a lightness
 * that does (the words stay `onError`, the button stays recognisably red).
 */
export function destructiveFillFor(
  tokens: Pick<ColorTokens, 'error' | 'onError'>,
): TokenColor {
  return stepToContrast(
    tokens.error,
    [tokens.onError],
    TEXT_CONTRAST,
    tokens.error,
  ) as TokenColor;
}

/**
 * A segmented control's unselected words on its track (`neutral`, over the page or a surface): `textSecondary` where it
 * reaches 4.5:1 on every such ground, else `textPrimary` (title text keeps the text floor in every theme, light, dark and
 * increased contrast). Tokens only: no colour of its own. A theme of platform colours (iOS Default on a device: no hex to
 * measure) gets `textPrimary`, UIKit's own unselected title colour; its hex Jest fixture is measured instead.
 */
export function segmentedTextFor(
  tokens: Pick<
    ColorTokens,
    | 'neutral'
    | 'textSecondary'
    | 'textPrimary'
    | 'backgroundBody'
    | 'backgroundSurface'
  >,
): TokenColor {
  const track = parse(tokens.neutral);
  const grounds = [tokens.backgroundBody, tokens.backgroundSurface].map(
    ground => {
      const base = parse(ground);
      return track && base ? (hex(over(track, base)) as ColorValue) : null;
    },
  );
  const passes = grounds.every(
    ground =>
      ground !== null &&
      (contrastOf(tokens.textSecondary, ground) ?? 0) >= TEXT_CONTRAST,
  );
  return (passes ? tokens.textSecondary : tokens.textPrimary) as TokenColor;
}

/** `segmentedTextFor` with the current theme and mode. */
export function segmentedText(a: Astryx): TokenColor {
  return segmentedTextFor(a.tokens.color);
}

/** `destructiveFillFor` with the current theme and mode. */
export function destructiveFill(a: Astryx): TokenColor {
  return destructiveFillFor(a.tokens.color);
}

/** `destructiveTextFor` with the current theme and mode. */
export function destructiveText(a: Astryx): TokenColor {
  return destructiveTextFor(a.tokens.color);
}

/** Every destructive text colour a theme's tokens derive, both modes (for the literal-colour gate). */
export function destructiveTextColors(theme: {
  readonly light: {readonly color: ColorTokens};
  readonly dark: {readonly color: ColorTokens};
}): ColorValue[] {
  return [
    destructiveTextFor(theme.light.color),
    destructiveTextFor(theme.dark.color),
    destructiveFillFor(theme.light.color),
    destructiveFillFor(theme.dark.color),
  ];
}

/**
 * The ink for a glyph drawn on an indicator fill (a StatusDot with an icon): the variant's on-colour where it reaches 3:1
 * on `fill`, else whichever of `textPrimary` and `backgroundSurface` (the theme's dark and light ends) contrasts more with
 * it. Tokens only.
 */
export function indicatorInkFor(
  tokens: Pick<ColorTokens, 'textPrimary' | 'backgroundSurface'>,
  fill: ColorValue,
  onColor: ColorValue,
): ColorValue {
  if ((contrastOf(onColor, fill) ?? 0) >= NON_TEXT_CONTRAST) {
    return onColor;
  }
  const dark = contrastOf(tokens.textPrimary, fill) ?? 0;
  const light = contrastOf(tokens.backgroundSurface, fill) ?? 0;
  return dark >= light ? tokens.textPrimary : tokens.backgroundSurface;
}

/** `indicatorFillFor` with the current theme and mode. */
export function indicatorFill(a: Astryx, color: ColorValue): ColorValue {
  return indicatorFillFor(a.tokens.color, color);
}

/** The status colours a StatusDot fills with (`neutral`: iconSecondary). */
export const INDICATOR_COLORS = [
  'success',
  'warning',
  'error',
  'accent',
  'iconSecondary',
] as const satisfies readonly ColorKey[];

/** Every indicator fill a theme's colour tokens derive, both modes (for the literal-colour gate). */
export function indicatorFillColors(theme: {
  readonly light: {readonly color: ColorTokens};
  readonly dark: {readonly color: ColorTokens};
}): ColorValue[] {
  return [theme.light.color, theme.dark.color].flatMap(color =>
    INDICATOR_COLORS.map(key => indicatorFillFor(color, color[key])),
  );
}

/**
 * The lightness step (CIE L*) between a grouped card and the page under it on iOS's own grouped screens
 * (secondarySystemGroupedBackground on systemGroupedBackground: light white on #f2f2f7, dark #1c1c1e on black).
 */
export const GROUPED_PAGE_STEP: Readonly<Record<'light' | 'dark', number>> = {
  light: 4.4,
  dark: 10.3,
};

const lStar = (rgba: RGBA): number => {
  const y = luminance(rgba);
  return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y;
};

/**
 * The page a grouped screen sits on (iOS's systemGroupedBackground): the theme's `backgroundBody` where the card
 * (`backgroundSurface`) already stands at least iOS's own lightness step from it (iOS Default: exactly iOS's values),
 * else the body's hue stepped darker until it does (iOS's page is darker than its cards); under a card too dark for the
 * full step, the darkest page (black, as iOS's dark page) while the card has most of the step to give, and only under a
 * near-black card (Gothic dark) a lighter page. Cards stay borderless: the page separates them.
 */
export function groupedBackgroundFor(
  tokens: Pick<ColorTokens, 'backgroundSurface' | 'backgroundBody'>,
  mode: 'light' | 'dark',
): TokenColor {
  const card = parse(tokens.backgroundSurface);
  const body = parse(tokens.backgroundBody);
  if (!card || !body) {
    return tokens.backgroundBody;
  }
  const target = GROUPED_PAGE_STEP[mode] - 0.05;
  const cardL = lStar(over(card, [255, 255, 255, 1]));
  if (Math.abs(lStar(over(body, card)) - cardL) >= target) {
    return tokens.backgroundBody;
  }
  const [h, sat, l] = toHsl(over(body, card));
  // Darker first, as iOS's page is darker than its cards.
  for (let next = l - 0.005; next >= 0; next -= 0.005) {
    const candidate = fromHsl(h, sat, next);
    if (cardL - lStar(candidate) >= target) {
      return hex(candidate) as TokenColor;
    }
  }
  // A card too dark for the full step below it: the darkest page still separates it well enough when the card has most
  // of the step to give (black under a dark card, as iOS's own dark page); only a near-black card gets a lighter page.
  if (cardL >= 0.6 * target) {
    return hex(fromHsl(h, sat, 0)) as TokenColor;
  }
  for (let next = l + 0.005; next <= 1; next += 0.005) {
    const candidate = fromHsl(h, sat, next);
    if (lStar(candidate) - cardL >= target) {
      return hex(candidate) as TokenColor;
    }
  }
  return tokens.backgroundBody;
}

/**
 * The card of a grouped screen (iOS's secondarySystemGroupedBackground): the theme's `backgroundSurface` (iOS Default:
 * exactly iOS's #1c1c1e dark / white light). The pair with `groupedBackgroundFor` always separates: the page is the one
 * derived to stand iOS's step from this card.
 */
export function groupedCardFor(
  tokens: Pick<ColorTokens, 'backgroundSurface'>,
): TokenColor {
  return tokens.backgroundSurface;
}

/** `groupedCardFor` with the current theme. */
export function groupedCard(a: Astryx): TokenColor {
  return groupedCardFor(a.tokens.color);
}

/** `groupedBackgroundFor` with the current theme and mode. */
export function groupedBackground(a: Astryx): TokenColor {
  return groupedBackgroundFor(a.tokens.color, a.mode);
}

/** Every grouped page colour a theme's tokens derive, both modes (for the literal-colour gate). */
export function groupedBackgroundColors(theme: {
  readonly light: {readonly color: ColorTokens};
  readonly dark: {readonly color: ColorTokens};
}): ColorValue[] {
  return [
    groupedBackgroundFor(theme.light.color, 'light'),
    groupedBackgroundFor(theme.dark.color, 'dark'),
    groupedCardFor(theme.light.color),
    groupedCardFor(theme.dark.color),
  ];
}

type SelectionRingTokens = Pick<
  ColorTokens,
  | 'accent'
  | 'backgroundPopover'
  | 'backgroundSurface'
  | 'backgroundBody'
  | 'textPrimary'
>;

/**
 * The ring that marks a selected cell (a checked reaction in a menu's row section): `accent` where it reaches 3:1
 * (SC 1.4.11, a selected/unselected cue) against a popover, the surface and the page, else the same hue at a lightness
 * that does (a pastel accent darkens on light themes); `textPrimary` only if no lightness reaches it. Token untouched.
 */
export function selectionRingFor(tokens: SelectionRingTokens): TokenColor {
  return stepToContrast(
    tokens.accent,
    [tokens.backgroundPopover, tokens.backgroundSurface, tokens.backgroundBody],
    NON_TEXT_CONTRAST,
    tokens.textPrimary,
  ) as TokenColor;
}

export function selectionRing(a: Astryx): TokenColor {
  return selectionRingFor(a.tokens.color);
}

/** Every selection ring colour a theme's tokens derive, both modes (for the literal-colour gate). */
export function selectionRingColors(theme: {
  readonly light: {readonly color: ColorTokens};
  readonly dark: {readonly color: ColorTokens};
}): ColorValue[] {
  return [
    selectionRingFor(theme.light.color),
    selectionRingFor(theme.dark.color),
  ];
}
