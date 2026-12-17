// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';
import {defineTheme, generateThemeCSS} from '@astryxdesign/core/theme';
import {neutralTheme} from './neutralTheme';

describe('Neutral selected label weight', () => {
  it('reverts only the selected choice rows to their base weight', () => {
    const {component: css} = generateThemeCSS(neutralTheme);
    expect(css).toMatch(
      /\.astryx-item\[data-selected="selected"\]\s*\{[^}]*font-weight: var\(--font-weight-semibold\);\s*\}\s*\.astryx-item\[data-selected="selected"\]:where\(\._astryx-checkbox-list-row, \.astryx-radio-list-item\)\s*\{\s*font-weight: revert-layer;/,
    );
  });

  it('allows an extending theme to keep regular selected text', () => {
    const regular = {selected: {fontWeight: 'var(--font-weight-normal)'}};
    const {component: css} = generateThemeCSS(
      defineTheme({
        name: 'neutral-regular-selection',
        extends: neutralTheme,
        components: {
          item: regular,
          'tree-list-item-label': regular,
          'command-palette-item': regular,
        },
      }),
    );
    for (const target of [
      'item',
      'tree-list-item-label',
      'command-palette-item',
    ]) {
      const selector = `.astryx-${target}[data-selected="selected"]`;
      const rules = css
        .split(selector)
        .slice(1)
        .map(rule => rule.split('{')[1]?.split('}')[0])
        .join('\n');
      expect(rules).toContain('font-weight: var(--font-weight-normal);');
      expect(rules).not.toContain('font-weight: var(--font-weight-semibold);');
    }
  });

  it.each(['tree-list-item-label', 'command-palette-item'])(
    'uses the semibold token for selected %s text',
    component => {
      const {component: css} = generateThemeCSS(neutralTheme);
      expect(css).toContain(
        `.astryx-${component}[data-selected="selected"] {\n    font-weight: var(--font-weight-semibold);`,
      );
    },
  );
});
