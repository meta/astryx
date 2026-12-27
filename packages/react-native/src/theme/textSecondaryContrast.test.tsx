// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Secondary words read at 4.5:1 everywhere they sit, in every theme and mode: on the page (backgroundBody), on surfaces
 * and grouped cards (backgroundSurface, groupedCard) and on the grouped page a grouped screen paints (groupedBackground),
 * and in every adaptation layer. The published themes' shortfalls are corrected at generation (scripts/theme/
 * text-contrast.mjs, hue kept, lightness stepped). iOS Default mirrors the system exactly: its standard secondaryLabel is
 * exempt (3.3:1 on the grouped page, as in Apple's apps) and is checked under Increase Contrast, where it swaps in Apple's
 * higher-contrast label.
 */
import {
  contrastOf,
  groupedBackgroundFor,
  groupedCardFor,
  TEXT_CONTRAST,
} from './contrast';
import {ASTRYX_THEMES} from './generated/themes';

type Colors = {
  backgroundBody: `#${string}`;
  backgroundSurface: `#${string}`;
  textSecondary: `#${string}`;
};
type Entry = {
  name: string;
  theme: Record<'light' | 'dark', {color: Colors}> & {
    adaptations?: ReadonlyArray<
      Partial<Record<'light' | 'dark', {color?: Partial<Colors>}>>
    >;
    increasedContrast?: Partial<
      Record<'light' | 'dark', {color?: Partial<Colors>}>
    >;
  };
};

/** Themes that mirror a system's own labels (contrast included): checked under that system's Increase Contrast only. */
const MIRRORS_SYSTEM = new Set(['iosDefault']);

describe('textSecondary contrast floor', () => {
  for (const {name, theme} of ASTRYX_THEMES as unknown as readonly Entry[]) {
    for (const mode of ['light', 'dark'] as const) {
      it(`${name} ${mode}${MIRRORS_SYSTEM.has(name) ? ' (Increase Contrast)' : ''}: 4.5:1 on body, surface, grouped card and grouped page (and every adaptation layer)`, () => {
        const base = MIRRORS_SYSTEM.has(name)
          ? {
              ...theme[mode].color,
              ...(theme.increasedContrast?.[mode]?.color ?? {}),
            }
          : theme[mode].color;
        if (MIRRORS_SYSTEM.has(name)) {
          expect(
            theme.increasedContrast?.[mode]?.color?.textSecondary,
          ).toBeDefined();
        }
        const layers = [
          base,
          ...(theme.adaptations ?? []).map(rule => ({
            ...base,
            ...(rule[mode]?.color ?? {}),
          })),
        ];
        for (const c of layers) {
          const backgrounds = {
            body: c.backgroundBody,
            surface: c.backgroundSurface,
            groupedCard: groupedCardFor(c),
            groupedPage: groupedBackgroundFor(c, mode),
          };
          for (const [where, background] of Object.entries(backgrounds)) {
            const ratio = contrastOf(c.textSecondary, background)!;
            expect([
              name,
              mode,
              where,
              Number(ratio.toFixed(2)) >= TEXT_CONTRAST,
            ]).toEqual([name, mode, where, true]);
          }
        }
      });
    }
  }
});
