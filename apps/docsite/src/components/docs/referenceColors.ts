// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Resolve color references in one authored table row.
 * @input Cells in their authored order, with color names in inline code.
 * @output Unique colors and their Neutral light and dark values.
 * @position Supplies the Token reference's two swatch columns.
 */
import {neutralTheme} from '@astryxdesign/theme-neutral/built';
import {buildTokenMap} from '../tokens/helpers';
import {tokenizeInline} from './inlineTokens';

const lightTokens = buildTokenMap(neutralTheme, 'light');
const darkTokens = buildTokenMap(neutralTheme, 'dark');
export const referenceSwatchRadius = lightTokens['--radius-element'];

export function getReferenceColors(row: readonly string[]) {
  const colors = new Map<string, {name: string; light: string; dark: string}>();
  for (const cell of row) {
    for (const token of tokenizeInline(cell)) {
      if (token.type !== 'code' || !/^--color-[a-z0-9-]+$/.test(token.value)) {
        continue;
      }
      const name = token.value;
      if (colors.has(name)) {
        continue;
      }
      const light = lightTokens[name];
      const dark = darkTokens[name];
      if (light && dark) {
        colors.set(name, {name, light, dark});
      }
    }
  }
  return [...colors.values()];
}
