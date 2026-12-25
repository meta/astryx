// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Theme fixtures and the two-theme gate (rn-library.md section 3.9; AST-093 FR4/FR5). `y2k` is the second
 * theme (DECISIONS B5): square corners, a different family, a different accent, so a hard-coded value that
 * happens to match Neutral shows up as "equal under both themes".
 */
import type React from 'react';
import {StyleSheet} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {MIN_TOUCH_TARGET} from '../src/platform/constants';
import {syntaxThemes} from '../src/theme/generated/syntaxPresets';
import {defaultTheme as coreDefaults} from '../src/theme/generated/defaultTheme';
import {ASTRYX_THEMES} from '../src/theme/generated/themes';
import type {ThemeDefinition, Tokens} from '../src/theme/generated/Tokens';
import {deepMerge} from '../src/theme/internal/state';
import {renderWithTheme, type FixtureThemeName} from './render';

/** Every published theme by name (src/theme/generated/themes.ts), then `coreDefaults` (the internal base layer). */
export const themeFixtures: Readonly<
  Record<FixtureThemeName, ThemeDefinition>
> = {
  ...Object.fromEntries(ASTRYX_THEMES.map(entry => [entry.name, entry.theme])),
  coreDefaults,
} as Record<FixtureThemeName, ThemeDefinition>;

export type Leaf = string | number;

function leaves(
  tree: unknown,
  prefix = '',
  out = new Map<string, Leaf>(),
): Map<string, Leaf> {
  if (Array.isArray(tree)) {
    tree.forEach((item, index) => leaves(item, `${prefix}${index}.`, out));
  } else if (typeof tree === 'object' && tree !== null) {
    for (const [key, value] of Object.entries(tree)) {
      leaves(value, `${prefix}${key}.`, out);
    }
  } else if (typeof tree === 'string' || typeof tree === 'number') {
    out.set(prefix.slice(0, -1), tree);
  }
  return out;
}

/** Every token tree a light-mode render can use: base and each adaptation layer. */
function variants(theme: ThemeDefinition): Tokens[] {
  return [
    theme.light,
    ...theme.adaptations.map(rule => deepMerge(theme.light, rule.light)),
  ];
}

/**
 * Values both themes hold at the same token path (plus line heights derived from shared type styles). The dark trees
 * are compared with each other too (never light with dark): a MediaTheme subtree (VideoView's controls over the
 * picture) reads the dark side in a light render.
 */
function sharedValues(a: ThemeDefinition, b: ThemeDefinition): Set<Leaf> {
  const shared = new Set<Leaf>();
  const pairs: Array<[Tokens, Tokens]> = [];
  for (const left of variants(a)) {
    for (const right of variants(b)) {
      pairs.push([left, right]);
    }
  }
  pairs.push([a.dark, b.dark]);
  for (const [left, right] of pairs) {
    const l = leaves(left);
    const r = leaves(right);
    for (const [path, value] of l) {
      if (r.get(path) === value) {
        shared.add(value);
      }
    }
    for (const [name, style] of Object.entries(left.font)) {
      const other = (
        right.font as unknown as Record<
          string,
          {size?: number; leading?: number}
        >
      )[name];
      const own = style as {size?: number; leading?: number};
      if (
        own.size !== undefined &&
        own.leading !== undefined &&
        other?.size === own.size &&
        other.leading === own.leading
      ) {
        shared.add(Math.round(own.size * own.leading * 100) / 100);
      }
    }
  }
  return shared;
}

const PLATFORM_VALUES = new Set<Leaf>([MIN_TOUCH_TARGET, 'Menlo', 'monospace']);

/** Colours of core's syntax presets: theme-independent by design (a CodeBlock with a named preset keeps them). */
const SYNTAX_PRESET_COLORS = new Set<Leaf>(
  [...leaves(syntaxThemes).values()]
    .filter(
      (value): value is string =>
        typeof value === 'string' && /^#[0-9a-f]{6,8}$/i.test(value),
    )
    .map(value => value.toLowerCase()),
);

/** Style values a theme can reach: colours and lengths ≥ 2 (0, 1, enums and percentages are structural). */
function themeBound(value: unknown): value is Leaf {
  if (typeof value === 'number') {
    return Math.abs(value) >= 2;
  }
  return typeof value === 'string' && /^#[0-9a-f]{6,8}$/i.test(value);
}

function styleOf(instance: ReactTestInstance): Record<string, unknown> {
  const flat = (StyleSheet.flatten(instance.props.style) ?? {}) as Record<
    string,
    unknown
  >;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(flat)) {
    out[key] = value;
  }
  if (instance.props.tintColor !== undefined) {
    out.tintColor = instance.props.tintColor;
  }
  // A drawn icon glyph (the platform vector view's host): its colour is the scene's paint, the `tintColor` of the PNG masks before.
  if (typeof instance.props.scene === 'string') {
    const scene = JSON.parse(instance.props.scene as string) as {
      shapes?: Array<{stroke?: unknown; fill?: unknown}>;
    };
    const [first] = scene.shapes ?? [];
    if (first !== undefined) {
      out.tintColor = first.stroke ?? first.fill;
    }
  }
  return out;
}

export interface TwoThemeOptions {
  /** Style keys allowed to stay equal under both themes for a reason the test names (e.g. a platform control's size). */
  allowEqual?: ReadonlyArray<string>;
  /** The pair compared; default neutral and y2k (DECISIONS B5). The all-theme smoke test pairs Neutral with each theme. */
  themes?: readonly [FixtureThemeName, FixtureThemeName];
  /**
   * Check only colours for literals (lengths may be the caller's own layout, as in a library example's stage); accept
   * core's syntax-preset colours and a shared colour token at another alpha (a component's own fade of it). The
   * all-theme smoke test uses it on whole example trees.
   */
  colorsOnly?: boolean;
  /** Values the caller itself supplies (an example's own props), allowed to stay equal. */
  allowValues?: ReadonlyArray<Leaf>;
}

/**
 * Renders `node` under neutral and y2k (or `options.themes`; light mode, text scale 1) and checks the nodes `pick` returns:
 * 1. at least one style value differs between the themes (the nodes are theme-bound at all);
 * 2. every colour or length that is equal under both themes is a value both themes share at the same token
 *    path (or the platform floor), so it is not a hard-coded literal.
 */
export function expectTwoThemes(
  node: React.ReactElement,
  pick: (root: ReactTestInstance) => ReactTestInstance[],
  options: TwoThemeOptions = {},
): void {
  const [first, second] = options.themes ?? ['neutral', 'y2k'];
  const firstTree = renderWithTheme(node, {theme: first});
  const secondTree = renderWithTheme(node, {theme: second});
  try {
    compareTwoThemes(
      [first, firstTree.root],
      [second, secondTree.root],
      pick,
      options,
    );
  } finally {
    act(() => {
      firstTree.unmount();
      secondTree.unmount();
    });
  }
}

/**
 * The two-theme check on trees the caller already rendered (light mode, one per theme), so a suite that renders an
 * example under several themes for other checks compares those renders instead of mounting again. Same checks as
 * `expectTwoThemes`; the caller unmounts.
 */
export function compareTwoThemes(
  [first, firstRoot]: readonly [FixtureThemeName, ReactTestInstance],
  [second, secondRoot]: readonly [FixtureThemeName, ReactTestInstance],
  pick: (root: ReactTestInstance) => ReactTestInstance[],
  options: Omit<TwoThemeOptions, 'themes'> = {},
): void {
  const left = pick(firstRoot);
  const right = pick(secondRoot);
  if (left.length === 0) {
    throw new Error('expectTwoThemes: pick returned no nodes');
  }
  if (left.length !== right.length) {
    throw new Error(
      `expectTwoThemes: pick returned ${left.length} nodes under ${first} and ${right.length} under ${second}`,
    );
  }
  const shared = sharedValues(themeFixtures[first], themeFixtures[second]);
  for (const value of options.allowValues ?? []) {
    shared.add(typeof value === 'string' ? value.toLowerCase() : value);
  }
  const sharedRgb = new Set(
    [...shared]
      .filter(
        (value): value is string =>
          typeof value === 'string' && value.startsWith('#'),
      )
      .map(value => value.toLowerCase().slice(0, 7)),
  );
  const allowed = new Set(options.allowEqual ?? []);
  let differences = 0;
  const unexplained: string[] = [];
  left.forEach((instance, index) => {
    const a = styleOf(instance);
    const b = styleOf(right[index] as ReactTestInstance);
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const va = a[key];
      const vb = b[key];
      if (JSON.stringify(va) !== JSON.stringify(vb)) {
        differences += 1;
        continue;
      }
      if (
        allowed.has(key) ||
        !themeBound(va) ||
        (options.colorsOnly && typeof va !== 'string')
      ) {
        continue;
      }
      const normalized = typeof va === 'string' ? va.toLowerCase() : va;
      if (
        options.colorsOnly &&
        (SYNTAX_PRESET_COLORS.has(normalized) ||
          sharedRgb.has(String(normalized).slice(0, 7)))
      ) {
        continue;
      }
      if (!shared.has(normalized) && !PLATFORM_VALUES.has(normalized)) {
        unexplained.push(
          `node ${index} ${String(instance.type)}.${key} = ${JSON.stringify(va)}`,
        );
      }
    }
  });
  if (differences === 0) {
    throw new Error(
      `expectTwoThemes: every picked style is identical under ${first} and ${second}; the nodes do not read the theme`,
    );
  }
  if (unexplained.length) {
    throw new Error(
      `expectTwoThemes: equal under both themes and not a token both themes share (a literal?):\n  ${unexplained.join('\n  ')}`,
    );
  }
}
