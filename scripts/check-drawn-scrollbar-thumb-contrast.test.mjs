// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Drawn scrollbar thumb contrast guard.
 *
 * A scrollbar that a component draws is page content, so its thumb must meet
 * the 3:1 non-text contrast minimum (WCAG 2.2 1.4.11). The drawn thumb paints
 * `--color-border-control`. It must hold 3:1 against
 * `--color-background-body`, `--color-background-surface` and
 * `--color-background-card`, in both colour schemes, for every first-party
 * theme.
 *
 * @input The first-party theme objects, through scripts/lib/theme-contrast.
 * @output Fails when a theme's drawn thumb drops below 3:1 against its page
 *   or a surface.
 * @position Repo-level guard, sibling of the other scripts/check-*.
 */

import {describe, expect, it} from 'vitest';
import {
  FIRST_PARTY_THEMES,
  MODES,
  resolveColor,
  themeTokens,
} from './lib/theme-contrast.mjs';
import {contrastRatio} from '../packages/core/src/theme/contrast.ts';

const THUMB = '--color-border-control';
const MIN_RATIO = 3;
const BACKGROUNDS = [
  '--color-background-body',
  '--color-background-surface',
  '--color-background-card',
];

function rows() {
  const out = [];
  for (const [themeName, theme] of Object.entries(FIRST_PARTY_THEMES)) {
    const tokens = themeTokens(theme);
    for (let modeIndex = 0; modeIndex < MODES.length; modeIndex++) {
      const thumb = resolveColor(tokens[THUMB], tokens, modeIndex);
      for (const token of BACKGROUNDS) {
        const background = resolveColor(tokens[token], tokens, modeIndex);
        out.push({
          theme: themeName,
          mode: MODES[modeIndex],
          token,
          thumb,
          background,
          ratio: thumb && background ? contrastRatio(thumb, background) : null,
        });
      }
    }
  }
  return out;
}

describe('drawn scrollbar thumb contrast', () => {
  const all = rows();
  const label = row => `${row.theme}/${row.mode} thumb on ${row.token}`;

  it('resolves the thumb and every background in every first-party theme and mode', () => {
    expect(all.filter(row => row.ratio == null).map(label)).toEqual([]);
    expect(all).toHaveLength(
      Object.keys(FIRST_PARTY_THEMES).length *
        MODES.length *
        BACKGROUNDS.length,
    );
  });

  it('holds 3:1 against the page and each surface', () => {
    const failures = all
      .filter(row => row.ratio != null && row.ratio < MIN_RATIO)
      .map(
        row =>
          `${label(row)} ${row.ratio.toFixed(2)}:1 (${row.thumb} on ${row.background})`,
      );
    expect(failures).toEqual([]);
  });
});
