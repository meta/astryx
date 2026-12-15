// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Token contrast of readable text on the surfaces it sits on, for every generated theme in light and dark: WCAG
 * contrast arithmetic over the generated `#rrggbbaa` values (test/contrast.ts), a translucent surface composited over
 * `backgroundBody`. `textDisabled` is left out (disabled text has no WCAG minimum). This is token arithmetic, not what a
 * device's screen shows.
 *
 * The pairs under 4.5:1 are the themes' own upstream values (@astryxdesign/theme-* 0.7.7),
 * recorded here as upstream findings. They are not corrected in the generated themes (the generator copies upstream
 * tokens exactly), except `textSecondary`, which the generator steps to 4.5:1 on every background in the Astryx-designed themes (scripts/
 * theme/text-contrast.mjs; theme/textSecondaryContrast.test.tsx); iOS Default mirrors the system's own labels, so its
 * standard secondaryLabel stays recorded here (it reaches 4.5:1 under Increase Contrast). A new pair under 4.5:1, or a recorded one recovering, fails
 * this test so the list stays current.
 */
import {composite, contrastOver} from '../../test/contrast';
import {ASTRYX_THEMES} from '../theme/generated/themes';
import type {ColorTokens} from '../theme/generated/Tokens';

const TEXT: ReadonlyArray<keyof ColorTokens> = [
  'textPrimary',
  'textSecondary',
  'textAccent',
  'textError',
  'textSuccess',
  'textWarning',
];
const SURFACES: ReadonlyArray<keyof ColorTokens> = [
  'backgroundBody',
  'backgroundSurface',
  'backgroundCard',
  'backgroundPopover',
  'backgroundMuted',
];

/**
 * iOS Default (this library's theme): Apple's values as UIKit resolves them on iOS 26–27, kept so the theme looks like
 * iOS — `secondaryLabel` and `systemBlue` in light, `systemBlue` and `systemRed` on the elevated dark popover, and
 * Apple's accessible red, green and orange (the theme's light status words) on the grouped page. Increase Contrast raises
 * the light accent and secondary words, but Apple's accessible colours stay just under 4.5:1 on the grouped page (below).
 */
const KNOWN_IOS_DEFAULT_BELOW_AA: Readonly<Record<string, string>> = {
  'iosDefault light textSecondary on backgroundBody': '3.30',
  'iosDefault light textSecondary on backgroundCard': '3.44',
  'iosDefault light textSecondary on backgroundMuted': '3.30',
  'iosDefault light textSecondary on backgroundPopover': '3.44',
  'iosDefault light textSecondary on backgroundSurface': '3.44',
  'iosDefault dark textAccent on backgroundPopover': '4.31',
  'iosDefault dark textError on backgroundPopover': '4.06',
  'iosDefault light textAccent on backgroundBody': '3.15',
  'iosDefault light textAccent on backgroundCard': '3.52',
  'iosDefault light textAccent on backgroundMuted': '3.15',
  'iosDefault light textAccent on backgroundPopover': '3.52',
  'iosDefault light textAccent on backgroundSurface': '3.52',
  'iosDefault light textError on backgroundBody': '4.08',
  'iosDefault light textError on backgroundMuted': '4.08',
  'iosDefault light textSuccess on backgroundBody': '4.07',
  'iosDefault light textSuccess on backgroundMuted': '4.07',
  'iosDefault light textWarning on backgroundBody': '4.08',
  'iosDefault light textWarning on backgroundMuted': '4.08',
};

const KNOWN_UPSTREAM_BELOW_AA: Readonly<Record<string, string>> = {
  'matcha dark textError on backgroundPopover': '3.87',
  'matcha dark textError on backgroundMuted': '3.87',
};

describe('text-on-surface token contrast, every generated theme', () => {
  it('is at least 4.5:1 except the recorded upstream findings', () => {
    const below: Record<string, string> = {};
    let pairs = 0;
    for (const entry of ASTRYX_THEMES) {
      for (const mode of ['light', 'dark'] as const) {
        const color = entry.theme[mode].color;
        for (const text of TEXT) {
          for (const surface of SURFACES) {
            pairs += 1;
            const ratio = contrastOver(
              color[text],
              composite(color.backgroundBody, color[surface]),
            );
            if (ratio < 4.5) {
              below[
                [entry.name, mode, String(text), 'on', String(surface)].join(
                  ' ',
                )
              ] = ratio.toFixed(2);
            }
          }
        }
      }
    }
    expect(pairs).toBe(
      ASTRYX_THEMES.length * 2 * TEXT.length * SURFACES.length,
    );
    expect(below).toEqual({
      ...KNOWN_UPSTREAM_BELOW_AA,
      ...KNOWN_IOS_DEFAULT_BELOW_AA,
    });
  });

  it('keeps primary text at least 4.5:1 on body and surface in every theme and mode', () => {
    for (const entry of ASTRYX_THEMES) {
      for (const mode of ['light', 'dark'] as const) {
        const color: ColorTokens = entry.theme[mode].color;
        for (const surface of [color.backgroundBody, color.backgroundSurface]) {
          const ratio: number = contrastOver(
            color.textPrimary,
            composite(color.backgroundBody, surface),
          );
          expect(ratio).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });
});
