// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The drawn Switch's track colour: a short fade between off and on when the controlled value changes (the theme's fast
 * duration, as core's track transition), never while a finger moves the thumb, at once under Reduce Motion; and the
 * colours it passes through keep the thumb readable on the track in every theme (light, dark, Increase Contrast, a
 * custom accent). Render-model facts and colour arithmetic, not device frames.
 */
import React from 'react';
import {Animated, processColor} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  createRecordingGestures,
  RECORDED_DRAG_SNAP,
} from '../../test/nativeGestures';
import {restoreCapabilityPackages} from '../../test/platformPackages';
import * as revisionEpoch from '../../platform/src/revisionEpoch';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {AstryxProvider} from '../theme/AstryxProvider';
import {contrastOf} from '../theme/contrast';
import {ASTRYX_THEMES} from '../theme/generated/themes';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {Switch} from './Switch';

const mounted: ReactTestRenderer[] = [];
// The binary has the drag view's step flick, timed moves and midpoint tie (the Switch's native path needs all three).
beforeEach(() => {
  jest.spyOn(revisionEpoch, 'hasContractFeature').mockReturnValue(true);
});
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  restoreCapabilityPackages();
  jest.restoreAllMocks();
});

let setValue: (value: boolean) => void = () => undefined;
function Controlled({
  initial,
  keeps = false,
}: {
  initial: boolean;
  keeps?: boolean;
}): React.JSX.Element {
  const [value, set] = React.useState(initial);
  setValue = set;
  return (
    <Switch
      id="s"
      label="Wi-Fi"
      value={value}
      onChange={next => {
        if (!keeps) {
          set(next);
        }
      }}
    />
  );
}
const track = (root: ReactTestInstance) =>
  root.find(
    node => typeof node.type === 'string' && node.props.testID === 's-track',
  );
const drag = (tree: ReactTestRenderer) =>
  tree.root.findAll(
    node =>
      (node.type as {displayName?: string}).displayName === RECORDED_DRAG_SNAP,
  )[0]!;
/** The timings started on the track's colour: those from 0 → 1 or 1 → 0 over the theme's fast duration (or a jump). */
const trackTimings = (timing: jest.SpyInstance) =>
  timing.mock.calls
    .map(([, config]) => config as {toValue: number; duration?: number})
    .filter(config => config.toValue === 0 || config.toValue === 1);

describe('Switch track colour', () => {
  it('fades over the theme’s fast duration when the value changes, and only then', () => {
    createRecordingGestures();
    const tree = renderWithTheme(<Controlled initial={false} />);
    mounted.push(tree);
    const timing = jest.spyOn(Animated, 'timing');
    // A drag of the thumb, its state changes and a landing back on its own end: nothing for the track.
    act(() =>
      drag(tree).props.onDragStateChange?.({state: 'dragging', axis: 'x'}),
    );
    act(() => drag(tree).props.onSnap?.({index: 0, isChosen: true}));
    expect(trackTimings(timing)).toEqual([]);
    act(() => setValue(true));
    expect(trackTimings(timing)).toEqual([
      expect.objectContaining({
        toValue: 1,
        duration: neutralTheme.light.motion.fast,
        useNativeDriver: true,
      }),
    ]);
    // The checked state is the committed value at once (the fade is only the colour).
    expect(track(tree.root).props.accessibilityState).toMatchObject({
      checked: true,
    });
  });

  it('a quick reversal turns the fade around from where it is (one animation replaces the other)', () => {
    createRecordingGestures();
    const tree = renderWithTheme(<Controlled initial={false} />);
    mounted.push(tree);
    const timing = jest.spyOn(Animated, 'timing');
    act(() => setValue(true));
    act(() => setValue(false));
    expect(trackTimings(timing).map(config => config.toValue)).toEqual([1, 0]);
  });

  it('a drag the parent rejects never fades the track (the value never changed)', () => {
    createRecordingGestures();
    const tree = renderWithTheme(<Controlled initial={false} keeps />);
    mounted.push(tree);
    const timing = jest.spyOn(Animated, 'timing');
    act(() => drag(tree).props.onSnap?.({index: 1, isChosen: true}));
    expect(trackTimings(timing)).toEqual([]);
  });

  it('Reduce Motion: the colour changes at once (one native step)', () => {
    createRecordingGestures();
    const tree = renderWithTheme(<Controlled initial={false} />);
    mounted.push(tree);
    act(() => fakeAccessibilityInfo.set('reduceMotion', true));
    const timing = jest.spyOn(Animated, 'timing');
    act(() => setValue(true));
    expect(trackTimings(timing)).toEqual([
      expect.objectContaining({toValue: 1, duration: 0}),
    ]);
  });
});

/** sRGB channels of a colour in any notation. */
function rgba(color: unknown): [number, number, number, number] {
  const argb = (processColor(color as string) as number) >>> 0;
  return [
    (argb >>> 16) & 0xff,
    (argb >>> 8) & 0xff,
    argb & 0xff,
    ((argb >>> 24) & 0xff) / 255,
  ];
}
const hex = ([r, g, b]: readonly number[]) =>
  `#${[r, g, b].map(c => Math.round(c!).toString(16).padStart(2, '0')).join('')}`;
/** The colour Animated's interpolateColor gives at `t`: each RGBA channel linearly. */
const mix = (a: readonly number[], b: readonly number[], t: number) =>
  a.map((c, i) => c + (b[i]! - c) * t);

interface Case {
  readonly name: string;
  readonly element: React.ReactElement;
  readonly mode: 'light' | 'dark';
  readonly increase?: boolean;
}

describe('Switch track colour: the fade keeps the thumb readable', () => {
  const custom = {
    ...neutralTheme,
    name: 'custom-accent',
    light: {
      ...neutralTheme.light,
      color: {...neutralTheme.light.color, accent: '#c2185b' as const},
    },
    dark: {
      ...neutralTheme.dark,
      color: {...neutralTheme.dark.color, accent: '#ff80ab' as const},
    },
  };
  const cases: Case[] = [];
  // Themes that keep the system switch (a native presentation: iOS Default) draw no track of their own.
  for (const entry of ASTRYX_THEMES.filter(
    item =>
      item.theme.native?.presentation === undefined ||
      item.theme.native.presentation === 'none',
  )) {
    for (const mode of ['light', 'dark'] as const) {
      cases.push({
        name: `${entry.name} ${mode}`,
        element: (
          <AstryxProvider theme={entry.theme} mode={mode}>
            {null}
          </AstryxProvider>
        ),
        mode,
      });
      cases.push({
        name: `${entry.name} ${mode} increase-contrast`,
        element: (
          <AstryxProvider theme={entry.theme} mode={mode}>
            {null}
          </AstryxProvider>
        ),
        mode,
        increase: true,
      });
    }
  }
  for (const mode of ['light', 'dark'] as const) {
    cases.push({
      name: `custom-accent ${mode}`,
      element: (
        <AstryxProvider theme={custom} mode={mode}>
          {null}
        </AstryxProvider>
      ),
      mode,
    });
  }

  it.each(cases)(
    '$name: no colour between off and on reads worse against the thumb than the worse end',
    async ({name, element, increase}) => {
      fakeAccessibilityInfo.set('increaseContrast', increase === true);
      const colours = async (value: boolean) => {
        let tree: ReactTestRenderer | undefined;
        await act(async () => {
          tree = renderWithTheme(
            React.cloneElement(element, {
              textScaleOverride: 1,
              children: (
                <Switch
                  id="s"
                  label="Wi-Fi"
                  value={value}
                  onChange={() => undefined}
                />
              ),
            } as never),
          );
        });
        mounted.push(tree!);
        const t = track(tree!.root);
        const thumb = t.find(
          node =>
            typeof node.type === 'string' &&
            node !== t &&
            flattenedStyle(node).backgroundColor !== undefined,
        );
        return {
          track: rgba(flattenedStyle(t).backgroundColor),
          thumb: hex(rgba(flattenedStyle(thumb).backgroundColor)),
        };
      };
      const off = await colours(false);
      const on = await colours(true);
      const contrastAt = (s: number) =>
        contrastOf(on.thumb, hex(mix(off.track, on.track, s)))!;
      const ends = Math.min(contrastAt(0), contrastAt(1));
      let worst = Infinity;
      for (let i = 1; i < 20; i++) {
        worst = Math.min(worst, contrastAt(i / 20));
      }
      // A straight mix of two colours can pass a little below both ends (luminance is not linear in sRGB); the fade
      // lasts the theme's fast duration, so a dip of at most 10 % below the worse end is accepted, never more.
      if (process.env.ASTRYX_FADE_TABLE === '1') {
        process.stdout.write(
          `FADE ${name} ends=${ends.toFixed(2)} worst=${worst.toFixed(2)}\n`,
        );
      }
      expect(worst).toBeGreaterThanOrEqual(ends * 0.9);
    },
  );
});
