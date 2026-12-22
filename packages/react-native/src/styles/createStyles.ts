// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * createStyles (rn-library.md section 3.4; proposal B §2): the only way a component turns tokens into styles.
 *
 *   export const useButtonStyles = createStyles(a => ({
 *     root: {borderRadius: a.tokens.radius.element, minHeight: Math.max(MIN_TOUCH_TARGET, a.scaled(a.tokens.size.elementMd))},
 *     variant: {primary: {backgroundColor: a.tokens.color.accent}, ghost: {backgroundColor: 'transparent'}},
 *   }));
 *   const s = useButtonStyles();  // style={[s.root, s.variant[variant]]}
 *
 * The factory returns a tree: a leaf is a style object, a group is an object whose every value is itself an
 * object (a lookup table by variant/size/state). Each group's leaves go through StyleSheet.create. The result
 * is built once per theme, not once per instance: every component mounted under the same theme inputs — tokens, text
 * scale, type scale, the system settings (Increase Contrast, Bold Text, Reduce Motion, Reduce Transparency, Prefer
 * Cross-Fade Transitions, Reduce Bright Effects, Show Borders), direction, font and icon resolvers, mode — shares one
 * tree, held per factory in a cache keyed on those inputs (the object inputs weakly, so a theme that goes away takes
 * its trees with it). A factory therefore runs once per theme a screen shows, however many
 * rows use it, and styles rebuild only when a visible value can change.
 */
import {useMemo} from 'react';
import {StyleSheet} from 'react-native';
import type {ImageStyle, TextStyle, ViewStyle} from 'react-native';
import type {IconResolver} from '../icons/registry';
import type {FontResolver} from '../theme/fonts';
import type {Tokens} from '../theme/generated/Tokens';
import {useAstryx} from '../theme/useAstryx';
import type {Astryx} from '../theme/useAstryx';

export type StyleLeaf = ViewStyle | TextStyle | ImageStyle;
export type StyleTree = {[key: string]: StyleLeaf | StyleTree};

/** Style properties whose value is a plain object; a node holding one is a leaf, never a group. */
const OBJECT_VALUED_STYLE_KEYS = new Set(['shadowOffset', 'textShadowOffset']);

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A group is a non-empty object whose every value is a plain object and none is an object-valued style key. */
export function isStyleGroup(node: Record<string, unknown>): boolean {
  const entries = Object.entries(node);
  return (
    entries.length > 0 &&
    entries.every(
      ([key, value]) =>
        isPlainObject(value) && !OBJECT_VALUED_STYLE_KEYS.has(key),
    )
  );
}

/** Runs every group's leaves through StyleSheet.create, keeping the tree's shape. */
export function buildStyleTree<T extends StyleTree>(tree: T): T {
  const leaves: Record<string, StyleLeaf> = {};
  const groups: Record<string, StyleTree> = {};
  for (const [key, value] of Object.entries(tree)) {
    if (isPlainObject(value) && isStyleGroup(value)) {
      groups[key] = buildStyleTree(value as StyleTree);
    } else {
      leaves[key] = value as StyleLeaf;
    }
  }
  return {...StyleSheet.create(leaves), ...groups} as T;
}

/**
 * The scalar theme inputs a factory can read, as one key; the object inputs (tokens, fonts, icons) key the cache by
 * identity. `themeName` and `border()`'s theme property need no key of their own: a theme's tokens object is its own.
 */
function scalarKeyOf(a: Astryx): string {
  return `${a.mode}|${a.textScale}|${a.typeScale}|${a.isRTL ? 1 : 0}${a.isIncreaseContrast ? 1 : 0}${a.isBoldText ? 1 : 0}${a.isReduceMotion ? 1 : 0}${a.isReduceTransparency ? 1 : 0}${a.prefersCrossFadeTransitions ? 1 : 0}${a.isReduceBrightEffects ? 1 : 0}${a.isShowBorders ? 1 : 0}`;
}

/** Built trees of one factory: tokens → fonts → icons (weak, by identity) → the scalar inputs. */
type StyleCache<T> = WeakMap<
  Tokens,
  WeakMap<FontResolver, WeakMap<IconResolver, Map<string, T>>>
>;

/** The tree for these theme inputs, built on the first request and shared by every later one. */
function stylesFor<T extends StyleTree>(
  cache: StyleCache<T>,
  factory: (a: Astryx) => T,
  a: Astryx,
): T {
  let byFonts = cache.get(a.tokens);
  if (byFonts === undefined) {
    cache.set(a.tokens, (byFonts = new WeakMap()));
  }
  let byIcons = byFonts.get(a.fonts);
  if (byIcons === undefined) {
    byFonts.set(a.fonts, (byIcons = new WeakMap()));
  }
  let byScalars = byIcons.get(a.icons);
  if (byScalars === undefined) {
    byIcons.set(a.icons, (byScalars = new Map()));
  }
  const key = scalarKeyOf(a);
  let tree = byScalars.get(key);
  if (tree === undefined) {
    byScalars.set(key, (tree = buildStyleTree(factory(a))));
  }
  return tree;
}

export function createStyles<T extends StyleTree>(
  factory: (a: Astryx) => T,
): () => T {
  const cache: StyleCache<T> = new WeakMap();
  return function useStyles(): T {
    const a = useAstryx();
    return useMemo(
      () => stylesFor(cache, factory, a), // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the inputs a factory can read, not on `a`'s identity
      [
        a.tokens,
        a.textScale,
        a.typeScale,
        a.isIncreaseContrast,
        a.isBoldText,
        a.isReduceMotion,
        a.isReduceTransparency,
        a.prefersCrossFadeTransitions,
        a.isReduceBrightEffects,
        a.isShowBorders,
        a.isRTL,
        a.fonts,
        a.icons,
        a.mode,
      ],
    );
  };
}
