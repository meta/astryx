// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Runtime token overrides (LIBRARY ADDITION; demo-board gap: a core that ships its own theme as CSS variables). The web
 * lays a theme's custom properties over Astryx's at runtime; here a provider lays typed token values over its theme
 * (`AstryxProvider tokens={{light: {color: {accent: '#…'}}, dark: {…}}}`) and keeps everything else (adaptations,
 * component overrides, fonts) the theme's own; a token it sets also wins where an adaptation layer sets that token (a
 * phone's coarse-pointer type, Neutral's platform sizes and type). `tokenOverridesFromCssVariables` reads core's custom-property names and
 * values (`color-background-body`, `radius-container: 12px`, `var()`, `light-dark()`, `color-mix()`) into that shape.
 *
 * Derived tokens: the generated themes are flat values (a theme's `accentMuted` holds a colour, not a link to `accent`),
 * so on the web an overridden `--color-accent` cascades through `var()` and here it would not. An overridden `accent`
 * therefore carries to the tokens a theme keeps equal to it (`textAccent`, `iconAccent`, `focus.outlineColor`), to a
 * translucent `accentMuted` (the new accent at the same alpha), and to `onAccent` (the theme's on-accent colour, or its
 * opposite when that reads better on the new accent). Tokens given in the override win. Other bases (status colours,
 * backgrounds) change only the named token; a development warning says when an `accentMuted` could not be derived.
 */
import type {DeepPartial, ThemeDefinition, Tokens} from './generated/Tokens';
import {
  alphaOf,
  cssColor,
  cssLength,
  luminance,
  resolveLightDark,
  sameRgb,
  substituteVars,
  withAlpha,
} from './cssValues';
import {defaultTheme} from './generated/defaultTheme';

/** Token values laid over a theme, per mode; either side may be left out. */
export interface ThemeTokenOverrides {
  readonly light?: DeepPartial<Tokens>;
  readonly dark?: DeepPartial<Tokens>;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** `over` laid onto `base`: nested objects merge, everything else (numbers, strings, arrays) replaces. Unknown keys are dropped. */
function overlay<T>(base: T, over: unknown): T {
  if (!isPlainObject(over) || !isPlainObject(base)) {
    return base;
  }
  const out: Record<string, unknown> = {...base};
  for (const [key, value] of Object.entries(over)) {
    if (!(key in base) || value === undefined) {
      continue;
    }
    const current = (base as Record<string, unknown>)[key];
    out[key] =
      isPlainObject(current) && isPlainObject(value)
        ? overlay(current, value)
        : value;
  }
  return out as T;
}

/**
 * `layer` (an adaptation's partial tokens) with the leaves `over` also names taken from `over`, so a token the app sets
 * wins over the theme's adaptation layers (the coarse-pointer type, Neutral's platform sizes and type) as it wins over the
 * theme's sides; leaves the layer does not name are not added.
 */
function pinLayer<T>(layer: T, over: unknown): T {
  if (!isPlainObject(over) || !isPlainObject(layer)) {
    return layer;
  }
  let out: Record<string, unknown> | null = null;
  for (const [key, value] of Object.entries(layer)) {
    if (!(key in over) || over[key] === undefined) {
      continue;
    }
    const next = isPlainObject(value) ? pinLayer(value, over[key]) : over[key];
    if (next === value) {
      continue;
    }
    out ??= {...layer};
    out[key] = next;
  }
  return (out ?? layer) as T;
}

const warned = new Set<string>();
function warnOnce(message: string): void {
  if (!__DEV__ || warned.has(message)) {
    return;
  }
  warned.add(message);
  console.warn(`Astryx: ${message}`);
}

/** Contrast ratio (WCAG) between two colours. */
function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** The accent family carried from an overridden accent (see the file comment). */
function deriveAccent(
  base: Tokens,
  over: DeepPartial<Tokens> | undefined,
  mode: 'light' | 'dark',
): DeepPartial<Tokens> | undefined {
  const accent = over?.color?.accent;
  if (typeof accent !== 'string') {
    return over;
  }
  const given = over?.color ?? {};
  const color: Record<string, unknown> = {...given};
  const baseAccent = String(base.color.accent);
  for (const name of ['textAccent', 'iconAccent'] as const) {
    if (
      given[name] === undefined &&
      sameRgb(String(base.color[name]), baseAccent)
    ) {
      color[name] = accent;
    }
  }
  if (given.accentMuted === undefined) {
    const muted = String(base.color.accentMuted);
    // A translucent accentMuted is a tint of the accent (core: color-mix of the accent with transparent): same alpha.
    if (alphaOf(muted) < 1) {
      color.accentMuted = withAlpha(accent, alphaOf(muted));
    } else {
      warnOnce(
        `tokens.${mode}.color.accent is overridden but accentMuted is not, and this theme's accentMuted is an opaque colour of its own; it keeps its value. Give accentMuted too.`,
      );
    }
  }
  if (given.onAccent === undefined) {
    const on = String(base.color.onAccent);
    const opposite = luminance(on) > 0.5 ? '#111111ff' : '#ffffffff';
    color.onAccent =
      contrast(on, accent) >= contrast(opposite, accent) ? on : opposite;
  }
  const out: Record<string, unknown> = {...over, color};
  if (
    over?.focus?.outlineColor === undefined &&
    sameRgb(String(base.focus.outlineColor), baseAccent)
  ) {
    out.focus = {...over?.focus, outlineColor: accent};
  }
  return out as DeepPartial<Tokens>;
}

// Memo: the same overrides object reuses its result (a provider re-rendering with one `tokens` value); otherwise a
// small most-recent list keyed by content, so an animated accent cannot grow it without bound.
const byIdentity = new WeakMap<
  ThemeDefinition,
  WeakMap<ThemeTokenOverrides, ThemeDefinition>
>();
const recent: Array<{
  theme: ThemeDefinition;
  key: string;
  result: ThemeDefinition;
}> = [];
const RECENT_MAX = 8;

/** The theme with the token overrides laid over its light and dark tokens (memoized; see above). */
export function withTokenOverrides(
  theme: ThemeDefinition,
  tokens: ThemeTokenOverrides | undefined,
): ThemeDefinition {
  if (
    tokens === undefined ||
    (tokens.light === undefined && tokens.dark === undefined)
  ) {
    return theme;
  }
  let identity = byIdentity.get(theme);
  if (identity === undefined) {
    byIdentity.set(theme, (identity = new WeakMap()));
  }
  const same = identity.get(tokens);
  if (same !== undefined) {
    return same;
  }
  const key = JSON.stringify(tokens);
  const hit = recent.find(entry => entry.theme === theme && entry.key === key);
  if (hit !== undefined) {
    identity.set(tokens, hit.result);
    return hit.result;
  }
  const light = deriveAccent(theme.light, tokens.light, 'light');
  const dark = deriveAccent(theme.dark, tokens.dark, 'dark');
  const next: ThemeDefinition = {
    ...theme,
    light: overlay(theme.light, light),
    dark: overlay(theme.dark, dark),
    adaptations: theme.adaptations.map(rule => {
      const pinned = {
        ...rule,
        light: pinLayer(rule.light, light),
        dark: pinLayer(rule.dark, dark),
      };
      return pinned.light === rule.light && pinned.dark === rule.dark
        ? rule
        : pinned;
    }),
  };
  identity.set(tokens, next);
  recent.unshift({theme, key, result: next});
  recent.length = Math.min(recent.length, RECENT_MAX);
  return next;
}

const camel = (name: string) =>
  name.replace(/-([a-z0-9])/g, (_m, c: string) => c.toUpperCase());
type Group = 'color' | 'radius' | 'space' | 'size';
/**
 * Core's custom-property prefixes per token group. Core names spacing `--spacing-<n>` (`--spacing-0-5`); `space-` is read
 * the same way (`--space-4`, `--space-s4`). Spacing keys are `s` + the step with `-` → `_` (SpaceTokens: `s4`, `s0_5`).
 */
const PREFIXES: ReadonlyArray<readonly [string, Group]> = [
  ['color-', 'color'],
  ['radius-', 'radius'],
  ['spacing-', 'space'],
  ['space-', 'space'],
  ['size-', 'size'],
];
const tokenKey = (group: Group, rest: string) =>
  group === 'space'
    ? `s${rest.replace(/^s(?=\d)/, '').replace(/-/g, '_')}`
    : camel(rest);
/** The token names each read group has (the core defaults' own, which every theme shares). */
const KNOWN: Readonly<Record<Group, ReadonlySet<string>>> = {
  color: new Set(Object.keys(defaultTheme.light.color)),
  radius: new Set(Object.keys(defaultTheme.light.radius)),
  space: new Set(Object.keys(defaultTheme.light.space)),
  size: new Set(Object.keys(defaultTheme.light.size)),
};

/**
 * Core custom-property names and values (`{'color-accent': '#4b6bfb', 'radius-container': '12px', 'spacing-4': '16px'}`,
 * with or without the leading `--`) as token overrides for one mode. Values may use `var()` to other names in the same
 * map, `light-dark()` (resolved for `mode`) and `color-mix()`; lengths may be px/rem/em or bare numbers. Only the colour,
 * radius, spacing and size groups are read. A value that cannot be read, and a name in those groups the library has no
 * token for, are left out with a development warning.
 */
export function tokenOverridesFromCssVariables(
  variables: Readonly<Record<string, string | number>>,
  mode: 'light' | 'dark' = 'light',
): DeepPartial<Tokens> {
  const out: Record<string, Record<string, string | number>> = {};
  const unread: string[] = [];
  const unknown: string[] = [];
  for (const [rawName, value] of Object.entries(variables)) {
    const name = rawName.replace(/^--/, '');
    const prefix = PREFIXES.find(([start]) => name.startsWith(start));
    if (prefix === undefined) {
      continue;
    }
    const [start, group] = prefix;
    const token = tokenKey(group, name.slice(start.length));
    if (!KNOWN[group].has(token)) {
      unknown.push(name);
      continue;
    }
    try {
      const text =
        typeof value === 'number'
          ? value
          : resolveLightDark(substituteVars(String(value), variables), mode);
      (out[group] ??= {})[token] =
        group === 'color' ? cssColor(String(text)) : cssLength(text);
    } catch {
      unread.push(name);
    }
  }
  if (unknown.length > 0) {
    warnOnce(
      `tokenOverridesFromCssVariables left out names that have no token here: ${unknown.join(', ')}.`,
    );
  }
  if (unread.length > 0) {
    warnOnce(
      `tokenOverridesFromCssVariables left out values it cannot read: ${unread.join(', ')}.`,
    );
  }
  return out as DeepPartial<Tokens>;
}
