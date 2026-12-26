// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file themeWeight.ts
 * @input The `weight` prop, the icon set and the nearest theme's text weight tokens
 * @output Exports useIconWeight and TopoiconTextType
 * @position Internal to IconNext; turns a text type or an omitted weight into
 *   a value for the set's weight axis, which snaps or clamps it
 */

import {use} from 'react';
import type {HeadingLevel} from '@astryxdesign/core/Heading';
import {
  getRegisteredTheme,
  resolveThemeTokens,
  ThemeContext,
  useThemeName,
  type BuiltinTextType,
  type DefinedTheme,
} from '@astryxdesign/core/theme';
import type {AxisTypes, IconSet} from '../topoicon/generate/glyphTypes';

/** Text whose theme weight a glyph can take: a Text type or a heading level. */
export type TopoiconTextType =
  Exclude<BuiltinTextType, 'inherit'> | `heading-${HeadingLevel}`;

const NORMAL = 400;
const KEYWORDS: Readonly<Record<string, number>> = {normal: NORMAL, bold: 700};
const NO_THEME = {};

/**
 * `useTheme` resolves every token again for each component that calls it. A
 * page of icons shares one resolved map per theme instead.
 */
const tokensByTheme = new WeakMap<object, Readonly<Record<string, string>>>();

function themeTokens(
  theme: DefinedTheme | null,
): Readonly<Record<string, string>> {
  const key = theme ?? NO_THEME;
  let tokens = tokensByTheme.get(key);
  if (tokens === undefined) {
    // A font weight is the same in light and dark mode.
    tokens = resolveThemeTokens(theme, {mode: 'light'});
    tokensByTheme.set(key, tokens);
  }
  return tokens;
}

/** The theme's weight for a text type, or undefined when it is not a usable weight. */
function textWeight(
  theme: DefinedTheme | null,
  type: string,
): number | undefined {
  const value = themeTokens(theme)[`--text-${type}-weight`]?.trim();
  if (!value) {
    return undefined;
  }
  const weight = KEYWORDS[value.toLowerCase()] ?? Number(value);
  return weight >= 1 && weight <= 1000 ? weight : undefined;
}

/**
 * The weight axis value to draw. A number passes through, and a text type
 * gives the theme's weight for that text. Without a weight, the set's default
 * moves by as much as the theme's body text differs from normal.
 */
export function useIconWeight(
  weight: number | TopoiconTextType | undefined,
  set: IconSet<AxisTypes>,
): number | undefined {
  const contextTheme = use(ThemeContext)?.theme;
  const themeName = useThemeName();
  if (typeof weight === 'number') {
    return weight;
  }
  const theme = contextTheme ?? getRegisteredTheme(themeName);
  if (weight !== undefined) {
    return textWeight(theme, weight);
  }
  const setDefault = set.axes.weight?.default;
  return setDefault === undefined
    ? undefined
    : setDefault + (textWeight(theme, 'body') ?? NORMAL) - NORMAL;
}
