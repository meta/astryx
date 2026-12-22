// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Destructive reds reach 4.5:1 (WCAG 1.4.3) in every theme and mode: the shared helpers (theme/contrast
 * destructiveTextFor / destructiveFillFor) and the components that draw destructive actions with them (menu rows, the
 * glass destructive glyph, the destructive Button fill, the destructive swipe panel, the destructive list row).
 */
import React from 'react';
import {renderWithTheme} from '../../test/render';
import {useButtonStyles} from '../Button/Button.styles';
import {useDropdownMenuItemStyles} from '../DropdownMenu/DropdownMenuItem.styles';
import {
  useDrawnMenuAndroidStyles,
  useDrawnMenuIOSStyles,
} from '../DropdownMenu/internal/drawnMenu.styles';
import {useIconButtonStyles} from '../IconButton/IconButton.styles';
import {useItemStyles} from '../Item/Item.styles';
import {
  contrastOf,
  destructiveFillFor,
  destructiveTextFor,
  TEXT_CONTRAST,
} from './contrast';
import {ASTRYX_THEMES} from './generated/themes';
import {useAstryx, type Astryx} from './useAstryx';

interface Seen {
  a: Astryx;
  menu: unknown;
  ios: unknown;
  android: unknown;
  glass: unknown;
  button: unknown;
  item: unknown;
}

function Probe({onValue}: {onValue: (seen: Seen) => void}) {
  const seen: Seen = {
    a: useAstryx(),
    menu: (
      useDropdownMenuItemStyles() as unknown as {
        destructiveWords: {color: unknown};
      }
    ).destructiveWords.color,
    ios: (
      useDrawnMenuIOSStyles() as unknown as {destructiveWords: {color: unknown}}
    ).destructiveWords.color,
    android: (
      useDrawnMenuAndroidStyles() as unknown as {
        destructiveWords: {color: unknown};
      }
    ).destructiveWords.color,
    glass: (
      useIconButtonStyles() as unknown as {
        glassWords: {destructive: {color: unknown}};
      }
    ).glassWords.destructive.color,
    button: (
      useButtonStyles() as unknown as {
        fill: {destructive: {backgroundColor: unknown}};
      }
    ).fill.destructive.backgroundColor,
    item: (useItemStyles() as unknown as {destructiveWords: {color: unknown}})
      .destructiveWords.color,
  };
  onValue(seen);
  return null;
}

const pressed = (top: string, base: string) => {
  const p = (h: string) =>
    [1, 3, 5, 7].map(
      i => parseInt(h.slice(i, i + 2) || 'ff', 16) / (i === 7 ? 255 : 1),
    );
  const [tr, tg, tb, ta] = p(top);
  const [br, bg, bb] = p(base);
  const mix = (t: number, b: number) =>
    Math.round(t * ta! + b * (1 - ta!))
      .toString(16)
      .padStart(2, '0');
  return `#${mix(tr!, br!)}${mix(tg!, bg!)}${mix(tb!, bb!)}`;
};

describe('destructive reds reach 4.5:1 in every theme and mode', () => {
  for (const {name} of ASTRYX_THEMES) {
    for (const mode of ['light', 'dark'] as const) {
      it(`${name} ${mode}`, () => {
        let seen: Seen | undefined;
        renderWithTheme(<Probe onValue={value => (seen = value)} />, {
          theme: name,
          mode,
        });
        const c = seen!.a.tokens.color;
        const text = destructiveTextFor(c);
        const grounds = [
          c.backgroundSurface,
          c.backgroundBody,
          c.backgroundPopover,
        ].map(String);
        for (const ground of [
          ...grounds,
          ...grounds.map(g => pressed(String(c.overlayPressed), g)),
        ]) {
          expect([ground, contrastOf(text, ground)! >= TEXT_CONTRAST]).toEqual([
            ground,
            true,
          ]);
        }
        // The text token where it already passes everywhere.
        const tokenWorst = Math.min(
          ...[
            ...grounds,
            ...grounds.map(g => pressed(String(c.overlayPressed), g)),
          ].map(g => contrastOf(c.textError, g)!),
        );
        if (tokenWorst >= TEXT_CONTRAST) {
          expect(text).toBe(c.textError);
        }
        const fill = destructiveFillFor(c);
        expect(contrastOf(c.onError, fill)!).toBeGreaterThanOrEqual(
          TEXT_CONTRAST,
        );
        if (contrastOf(c.onError, c.error)! >= TEXT_CONTRAST) {
          expect(fill).toBe(c.error);
        }
        // The components draw them.
        for (const drawn of [
          seen!.menu,
          seen!.ios,
          seen!.android,
          seen!.glass,
          seen!.item,
        ]) {
          expect(drawn).toBe(text);
        }
        expect(seen!.button).toBe(fill);
      });
    }
  }
});
