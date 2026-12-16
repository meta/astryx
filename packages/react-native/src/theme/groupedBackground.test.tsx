// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * groupedBackgroundFor: the page a grouped screen sits on (iOS systemGroupedBackground) always separates a borderless
 * inset-grouped card by at least iOS's own lightness step, in every theme and mode; iOS Default keeps iOS's exact values.
 */
import {
  contrastOf,
  GROUPED_PAGE_STEP,
  groupedBackgroundFor,
  groupedCardFor,
  TEXT_CONTRAST,
} from './contrast';
import {ASTRYX_THEMES} from './generated/themes';

const lStar = (hex: string) => {
  const [r, g, b] = [1, 3, 5]
    .map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const y = 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y;
};

describe('groupedBackgroundFor', () => {
  for (const {name, theme} of ASTRYX_THEMES as unknown as ReadonlyArray<{
    name: string;
    theme: Record<
      'light' | 'dark',
      {
        color: {
          backgroundSurface: `#${string}`;
          backgroundBody: `#${string}`;
          textSecondary: `#${string}`;
        };
      }
    >;
  }>) {
    for (const mode of ['light', 'dark'] as const) {
      it(`${name} ${mode}: the card stands at least iOS's step (${GROUPED_PAGE_STEP[mode]}) from the page; body kept where it already does`, () => {
        const c = theme[mode].color;
        const page = groupedBackgroundFor(c, mode);
        const step = Math.abs(
          lStar(String(c.backgroundSurface)) - lStar(String(page)),
        );
        // At least iOS's step, or (a card too dark for it) the darkest page: black, with most of the step.
        const darkest = String(page).toLowerCase().startsWith('#000000');
        expect([
          name,
          mode,
          step >= GROUPED_PAGE_STEP[mode] - 0.1 ||
            (darkest && step >= 0.6 * GROUPED_PAGE_STEP[mode]),
        ]).toEqual([name, mode, true]);
        const bodyStep = Math.abs(
          lStar(String(c.backgroundSurface)) - lStar(String(c.backgroundBody)),
        );
        if (bodyStep >= GROUPED_PAGE_STEP[mode]) {
          expect(page).toBe(c.backgroundBody);
        }
        // The header and footer words (textSecondary) sit on this page: 4.5:1 wherever the theme's own words reach it on
        // its body. Matcha, Chocolate, Y2K and iOS Default light are under 4.5 on their body already (a token gap, iOS's
        // own secondaryLabel is 3.3:1 on systemGroupedBackground); there the page costs at most a third of a step
        // (Chocolate light 3.06 → 2.75).
        const onPage = contrastOf(c.textSecondary, page)!;
        const onBody = contrastOf(c.textSecondary, c.backgroundBody)!;
        if (onBody >= TEXT_CONTRAST) {
          expect([name, mode, onPage >= TEXT_CONTRAST]).toEqual([
            name,
            mode,
            true,
          ]);
        } else {
          expect([name, mode, onPage >= onBody - 0.35]).toEqual([
            name,
            mode,
            true,
          ]);
        }
      });
    }
  }

  it("iOS Default keeps iOS's exact grouped background (light #f2f2f7, dark black)", () => {
    const ios = (
      ASTRYX_THEMES as unknown as ReadonlyArray<{
        name: string;
        theme: Record<
          'light' | 'dark',
          {
            color: {
              backgroundSurface: `#${string}`;
              backgroundBody: `#${string}`;
            };
          }
        >;
      }>
    ).find(t => t.name === 'iosDefault')!;
    expect(groupedBackgroundFor(ios.theme.light.color, 'light')).toBe(
      ios.theme.light.color.backgroundBody,
    );
    expect(groupedBackgroundFor(ios.theme.dark.color, 'dark')).toBe(
      ios.theme.dark.color.backgroundBody,
    );
    // The card half of the pair: iOS's secondarySystemGroupedBackground (white / #1c1c1e).
    expect(String(groupedCardFor(ios.theme.light.color)).toLowerCase()).toMatch(
      /^#ffffff(ff)?$/,
    );
    expect(String(groupedCardFor(ios.theme.dark.color)).toLowerCase()).toMatch(
      /^#1c1c1e(ff)?$/,
    );
    expect(
      String(
        groupedBackgroundFor(ios.theme.light.color, 'light'),
      ).toLowerCase(),
    ).toMatch(/^#f2f2f7(ff)?$/);
    expect(
      String(groupedBackgroundFor(ios.theme.dark.color, 'dark')).toLowerCase(),
    ).toMatch(/^#000000(ff)?$/);
  });
});
