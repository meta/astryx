// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * ScreenInsetsProvider's guard over the native host's safe-area reading (core/insetRules): an impossible edge — a bar
 * beyond half the screen, two facing edges leaving no room — keeps the window's inset alone, so a frame measured before
 * it was in place (Android: the first screen of a presented route still sliding in reported ~690 dp at the bottom, and
 * the composer resting above that "bar" took the whole screen) can never eat a screen.
 */
import React from 'react';
import {Dimensions, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {themedElement} from '../../../test/render';
import {
  InsetsProvider,
  useChromeInsets,
  useInsets,
} from '../../platform/insets';
import {ScreenInsetsProvider} from './insets';
import {
  isPlausibleHostInset,
  plausibleHostInsets,
  resetPlausibleHostInsetWarningsForTesting,
} from './insetRules';

const WINDOW = {top: 59, right: 0, bottom: 24, left: 0};
// The observed case: a 1080×2337 px Android screen at density 2.625 (411×890 dp), the host reporting ~690 dp at the bottom.
const FRAME = {width: 411, height: 890};

describe('screen inset rules', () => {
  // The rule warns once per edge in development (the suite's console guard would count that as a failure).
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => {
    warn.mockRestore();
    resetPlausibleHostInsetWarningsForTesting();
  });

  it('a bottom inset of ~690 dp on an 890 dp screen is not a bar a screen can carry: the window inset stands in; a real bar stays', () => {
    const bogus = {...WINDOW, bottom: 690};
    expect(isPlausibleHostInset('bottom', bogus, WINDOW, FRAME)).toBe(false);
    expect(plausibleHostInsets(bogus, WINDOW, FRAME)).toEqual(WINDOW);
    // A tab bar over the gesture area (80 + 24), a tall collapsing app bar (152 + 59): bars.
    const bars = {top: 211, right: 0, bottom: 104, left: 0};
    expect(plausibleHostInsets(bars, WINDOW, FRAME)).toBe(bars);
    // Half the screen beyond the window is the most: 24 + 445 passes, 24 + 446 does not.
    expect(
      isPlausibleHostInset(
        'bottom',
        {...WINDOW, bottom: 24 + 445},
        WINDOW,
        FRAME,
      ),
    ).toBe(true);
    expect(
      isPlausibleHostInset(
        'bottom',
        {...WINDOW, bottom: 24 + 446},
        WINDOW,
        FRAME,
      ),
    ).toBe(false);
  });

  it('two facing edges leaving no room, a negative or a non-finite edge are impossible too; an unknown extent judges nothing', () => {
    // Each edge within half the extent (445 beyond the window), together leaving room: kept.
    expect(
      plausibleHostInsets(
        {top: 400, right: 0, bottom: 469, left: 0},
        WINDOW,
        FRAME,
      ),
    ).toEqual({top: 400, right: 0, bottom: 469, left: 0});
    // A bottom beyond half the extent gives way on its own; the top stays.
    expect(
      plausibleHostInsets(
        {top: 400, right: 0, bottom: 490, left: 0},
        WINDOW,
        FRAME,
      ),
    ).toEqual({top: 400, right: 0, bottom: 24, left: 0});
    // A bogus bottom beside a real tall app bar: the bar stays (the facing rule judges the corrected values).
    expect(
      plausibleHostInsets(
        {top: 211, right: 0, bottom: 700, left: 0},
        WINDOW,
        FRAME,
      ),
    ).toEqual({top: 211, right: 0, bottom: 24, left: 0});
    // Each edge within half the extent but together leaving no room (440 + 460 ≥ 890): the larger gives way, and the
    // warning says why.
    resetPlausibleHostInsetWarningsForTesting();
    warn.mockClear();
    expect(
      plausibleHostInsets(
        {top: 440, right: 0, bottom: 460, left: 0},
        WINDOW,
        FRAME,
      ),
    ).toEqual({top: 440, right: 0, bottom: 24, left: 0});
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toMatch(
      /bottom inset .* with the facing edge it leaves no room/,
    );
    // Both edges beyond half: both give way.
    expect(
      plausibleHostInsets(
        {top: 880, right: 0, bottom: 880, left: 0},
        WINDOW,
        FRAME,
      ),
    ).toEqual({top: 59, right: 0, bottom: 24, left: 0});
    expect(
      plausibleHostInsets(
        {top: -5, right: Number.NaN, bottom: 24, left: 0},
        WINDOW,
        FRAME,
      ),
    ).toEqual({top: 59, right: 0, bottom: 24, left: 0});
    expect(
      plausibleHostInsets({...WINDOW, bottom: 690}, WINDOW, {
        width: 0,
        height: 0,
      }),
    ).toEqual({...WINDOW, bottom: 690});
    // Side edges judge against the width: a 300 dp "bar" on a 411 dp wide screen is none.
    expect(plausibleHostInsets({...WINDOW, left: 300}, WINDOW, FRAME)).toEqual(
      WINDOW,
    );
  });

  it("ScreenInsetsProvider applies the rule to the host's reading: the screen reads the window inset and no chrome at an impossible edge, and warns once in development", () => {
    const seen: Record<string, {insets: number; chrome: number}> = {};
    function Probe({name}: {name: string}) {
      seen[name] = {
        insets: useInsets().bottom,
        chrome: useChromeInsets().bottom,
      };
      return <Text>{name}</Text>;
    }
    // Jest's window; the bogus reading is three quarters of its height, the real bar 104.
    const height = Dimensions.get('window').height;
    const mounted: ReactTestRenderer[] = [];
    try {
      for (const [name, bottom] of [
        ['bogus', Math.round(height * 0.75)],
        ['bar', 104],
      ] as const) {
        let tree: ReactTestRenderer | undefined;
        act(() => {
          tree = renderer.create(
            themedElement(
              <InsetsProvider insets={WINDOW}>
                <ScreenInsetsProvider base={{...WINDOW, bottom}} nativeBars>
                  <Probe name={name} />
                </ScreenInsetsProvider>
              </InsetsProvider>,
            ),
          );
        });
        mounted.push(tree!);
      }
      expect(seen.bogus).toEqual({insets: 24, chrome: 0});
      expect(seen.bar).toEqual({insets: 24, chrome: 80});
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0]?.[0]).toMatch(
        /bottom inset .* not a bar a screen can carry/,
      );
    } finally {
      mounted.forEach(tree => act(() => tree.unmount()));
    }
  });
});
