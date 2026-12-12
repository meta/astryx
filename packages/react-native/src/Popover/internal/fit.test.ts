// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Keyboard-aware placement maths: an anchored panel's vertical fit (Popover/internal/fit: below, flip above, cap to the
 * room left), the layer's bounds ending at the docked keyboard (Layer/internal/context aboveKeyboard), which keyboard
 * frames count as docked (platform/keyboard), and how far a scroll owner scrolls to reveal a field and its panel
 * (platform/keyboardReveal revealShift). Pure functions; what a device's keyboard reports is the platform's.
 */
import {aboveKeyboard} from '../../Layer/internal/context';
import {dockedFrame} from '../../platform/keyboard';
import {revealShift} from '../../platform/keyboardReveal';
import {FIT_TOLERANCE, fitPanel, fitsIn, roomAround} from './fit';

const bounds = {x: 0, y: 0, width: 400, height: 800};
const field = (y: number) => ({x: 16, y, width: 368, height: 40});
const gap = 4;
const margin = 8;

describe('fitPanel', () => {
  it('places the panel below when its natural height fits there', () => {
    expect(
      fitPanel({
        anchor: field(100),
        height: 300,
        bounds,
        preferred: 'below',
        gap,
        margin,
      }),
    ).toEqual({side: 'below', top: 144, maxHeight: undefined});
  });

  it('flips above when it does not fit below but fits above', () => {
    // Room below: 800 - 8 - (600 + 40 + 4) = 148; above: 600 - 4 - 8 = 588.
    expect(roomAround(field(600), bounds, gap, margin)).toEqual({
      below: 148,
      above: 588,
    });
    expect(
      fitPanel({
        anchor: field(600),
        height: 300,
        bounds,
        preferred: 'below',
        gap,
        margin,
      }),
    ).toEqual({side: 'above', top: 296, maxHeight: undefined});
  });

  it('fractional heights (a measured panel against a floored room) still fit: no false "fits neither side"', () => {
    // Above has 588 dp; a panel sized to that room measures 588.6 after layout rounding.
    expect(fitsIn(588.6, 588)).toBe(true);
    expect(fitsIn(588.4, 587.6)).toBe(true);
    expect(
      fitPanel({
        anchor: field(600),
        height: 588.6,
        bounds,
        preferred: 'below',
        gap,
        margin,
      }),
    ).toEqual({side: 'above', top: 600 - gap - 588.6, maxHeight: undefined});
    // Past the tolerance it is capped (and placed on the roomier side, never clamped over the anchor).
    expect(fitsIn(588 + FIT_TOLERANCE + 1, 588)).toBe(false);
    expect(
      fitPanel({
        anchor: field(600),
        height: 591,
        bounds,
        preferred: 'below',
        gap,
        margin,
      }),
    ).toEqual({side: 'above', top: 600 - gap - 588, maxHeight: 588});
  });

  it('caps the height to the roomier side when it fits on neither', () => {
    // Room below: 800 - 8 - 444 = 348; above: 400 - 12 = 388 → above, capped at 388, top at the bounds' margin.
    expect(
      fitPanel({
        anchor: field(400),
        height: 600,
        bounds,
        preferred: 'below',
        gap,
        margin,
      }),
    ).toEqual({side: 'above', top: 8, maxHeight: 388});
    // Room below 548, above 188 → below, capped at 548.
    expect(
      fitPanel({
        anchor: field(200),
        height: 600,
        bounds,
        preferred: 'below',
        gap,
        margin,
      }),
    ).toEqual({side: 'below', top: 244, maxHeight: 548});
  });

  it('keeps the preferred side on a tie and honours an above preference', () => {
    const tied = {x: 0, y: 378, width: 100, height: 44};
    expect(
      fitPanel({
        anchor: tied,
        height: 600,
        bounds,
        preferred: 'below',
        gap,
        margin,
      }).side,
    ).toBe('below');
    expect(
      fitPanel({
        anchor: field(400),
        height: 200,
        bounds,
        preferred: 'above',
        gap,
        margin,
      }),
    ).toEqual({side: 'above', top: 196, maxHeight: undefined});
  });

  it('with the keyboard up the panel goes above the field instead of behind the keyboard', () => {
    const keyboardBounds = aboveKeyboard(
      bounds,
      {x: 0, y: 0, width: 400, height: 800},
      480,
    );
    expect(keyboardBounds).toEqual({x: 0, y: 0, width: 400, height: 480});
    const fit = fitPanel({
      anchor: field(380),
      height: 240,
      bounds: keyboardBounds,
      preferred: 'below',
      gap,
      margin,
    });
    expect(fit.side).toBe('above');
    expect(fit.top + 240).toBeLessThanOrEqual(380 - gap);
  });

  it('never returns a negative cap when there is no room at all', () => {
    const fit = fitPanel({
      anchor: {x: 0, y: 0, width: 100, height: 800},
      height: 200,
      bounds,
      preferred: 'below',
      gap,
      margin,
    });
    expect(fit.maxHeight).toBe(0);
  });
});

describe('aboveKeyboard', () => {
  const host = {x: 0, y: 100, width: 400, height: 700};
  const safe = {x: 0, y: 0, width: 400, height: 666};
  it('ends the safe bounds at the keyboard top in host coordinates', () => {
    expect(aboveKeyboard(safe, host, 500)).toEqual({
      x: 0,
      y: 0,
      width: 400,
      height: 400,
    });
  });
  it('changes nothing without a keyboard or when the keyboard is below the bounds (Android adjustResize)', () => {
    expect(aboveKeyboard(safe, host, null)).toBe(safe);
    expect(aboveKeyboard(safe, host, 900)).toBe(safe);
  });
  it('never goes negative when the keyboard covers the whole host', () => {
    expect(aboveKeyboard(safe, host, 50).height).toBe(0);
  });
});

describe('dockedFrame', () => {
  const event = (screenY: number, height: number) => ({
    endCoordinates: {screenX: 0, screenY, width: 400, height},
    duration: 250,
  });
  it('reports a docked keyboard by its top edge', () => {
    expect(dockedFrame(event(500, 300), 800, 'ios')).toEqual({
      top: 500,
      height: 300,
      duration: 250,
    });
  });
  it('ignores an iPad floating or split keyboard (it ends above the window bottom)', () => {
    expect(dockedFrame(event(300, 250), 800, 'ios').top).toBeNull();
  });
  it('Android: a positive height is docked although it ends a navigation bar above the edge-to-edge window', () => {
    // React Native sends ime - systemBars (here 300 - 24) with screenY at the keyboard's top; the window is the screen,
    // so the frame covers everything below its top (the navigation bar under the IME included).
    expect(dockedFrame(event(500, 276), 800, 'android')).toEqual({
      top: 500,
      height: 300,
      duration: 250,
    });
    expect(dockedFrame(event(500, 276), 800, 'ios').top).toBeNull();
    expect(dockedFrame(event(800, 0), 800, 'android').top).toBeNull();
  });
  it('treats a frame at or below the window bottom as hidden', () => {
    expect(dockedFrame(event(800, 300), 800, 'ios').top).toBeNull();
    expect(dockedFrame(event(500, 0), 800, 'ios').top).toBeNull();
  });
});

describe('revealShift', () => {
  it('scrolls just enough for the field and its panel to clear the keyboard', () => {
    // Field 600..640, panel 200 below → needs 640 + 200 + 8 = 848 to fit above 500: shift 348, capped so the field's
    // top stays below the visible top (100 + 8): room 492.
    expect(revealShift(field(600), 200, 100, 500)).toBe(348);
  });
  it('does not scroll when it already clears', () => {
    expect(revealShift(field(100), 200, 100, 500)).toBe(0);
  });
  it('never pushes the field above the visible top (the panel then fits what is left)', () => {
    expect(revealShift(field(200), 600, 100, 500)).toBe(92);
  });
});
