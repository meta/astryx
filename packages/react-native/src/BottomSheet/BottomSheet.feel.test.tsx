// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The drawn sheet's feel (it imitates the iOS sheet): UIKit-style spring parameters, the
 * deceleration projection, the rubber band past the top stop (over the skirt) and the spring started from the
 * release velocity. Math and render-model facts; how it feels on a device is not claimed.
 */
import React from 'react';
import {Animated, Dimensions, Platform, Text} from 'react-native';
import type {ReactTestRenderer} from 'react-test-renderer';
import {act} from 'react-test-renderer';
import {finger} from '../../test/responder';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {findByTestID} from '../../test/tree';
import {BottomSheet, type BottomSheetProps} from './BottomSheet';
import {ASTRYX_SPRINGS, springPhysics} from '../theme/springs';
import {
  SHEET_DETENTS,
  SHEET_HEIGHT_FRACTION,
  SHEET_MOTION,
} from './BottomSheet.styles';
import {
  projectedOffset,
  rubberBand,
  sheetRelease,
  springCurve,
  springFromResponse,
} from './internal/detents';
import {neutralTheme} from '../theme/generated/neutralTheme';

const light = neutralTheme.light;

jest.mock('../internal/nativeDriver', () => ({USE_NATIVE_DRIVER: false}));

const H = Dimensions.get('window').height;
const TALL = H * SHEET_HEIGHT_FRACTION.tall;
const HALF = TALL - H / 2;

const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  jest.restoreAllMocks();
});
function mount(props: Partial<BottomSheetProps> = {}) {
  const tree = renderWithTheme(
    <BottomSheet
      id="s"
      label="Route"
      isOpen
      onOpenChange={() => undefined}
      height="tall"
      snapPoints={[0.5]}
      detentIndex={0}
      {...props}>
      <Text>Body</Text>
    </BottomSheet>,
  );
  mounted.push(tree);
  act(() => jest.runAllTimers());
  return tree;
}
const offsetOf = (tree: ReactTestRenderer) =>
  (
    flattenedStyle(findByTestID(tree.root, 's')).transform as Array<{
      translateY: number;
    }>
  )[0]!.translateY;
const handle = (tree: ReactTestRenderer) => findByTestID(tree.root, 's-handle');
const skirtOpacity = (tree: ReactTestRenderer) => {
  const skirt = findByTestID(tree.root, 's-skirt');
  return flattenedStyle(skirt).opacity;
};

describe('springFromResponse (UIKit response / damping ratio → stiffness / damping)', () => {
  it('maps response and ratio with mass 1: stiffness (2π/r)², damping 4πζ/r', () => {
    const spring = springFromResponse({response: 0.5, dampingRatio: 1});
    expect(spring.mass).toBe(1);
    expect(spring.stiffness).toBeCloseTo(((2 * Math.PI) / 0.5) ** 2);
    expect(spring.damping).toBeCloseTo((4 * Math.PI) / 0.5);
    // Critically damped: damping² = 4·k·m.
    expect(spring.damping ** 2).toBeCloseTo(4 * spring.stiffness * spring.mass);
  });
  it('a lower ratio is underdamped; mass scales both', () => {
    const bouncy = springFromResponse({response: 0.5, dampingRatio: 0.8});
    expect(bouncy.damping ** 2).toBeLessThan(4 * bouncy.stiffness);
    const heavy = springFromResponse({response: 0.5, dampingRatio: 1, mass: 2});
    expect(heavy.stiffness).toBeCloseTo(
      2 * springFromResponse({response: 0.5, dampingRatio: 1}).stiffness,
    );
  });
  it('the sheet uses the smooth spring (0.5 s, no bounce: critically damped, UIKit\u2019s response 0.5 / ratio 1)', () => {
    expect(SHEET_MOTION.spring).toBe('smooth');
    expect(ASTRYX_SPRINGS.smooth).toEqual({duration: 0.5, bounce: 0});
    expect(springPhysics(ASTRYX_SPRINGS.smooth)).toEqual(
      springFromResponse({response: 0.5, dampingRatio: 1}),
    );
  });
});

describe('springCurve (the spring as a timed curve)', () => {
  it('critically damped: settles in 9.23/ω s, starts at 0, ends at 1, never overshoots', () => {
    const {duration, easing} = springCurve({response: 0.5, dampingRatio: 1});
    expect(duration).toBeCloseTo((9.23 / ((2 * Math.PI) / 0.5)) * 1000);
    expect(easing(0)).toBe(0);
    expect(easing(1)).toBe(1);
    const samples = Array.from({length: 101}, (_, i) => easing(i / 100));
    samples.forEach(
      (value, i) =>
        i > 0 && expect(value).toBeGreaterThanOrEqual(samples[i - 1]!),
    );
    expect(Math.max(...samples)).toBeLessThanOrEqual(1);
    // Most of the travel happens early, as a spring's does.
    expect(easing(0.25)).toBeGreaterThan(0.6);
  });
  it('underdamped: overshoots and settles', () => {
    const {easing} = springCurve({response: 0.5, dampingRatio: 0.6});
    expect(
      Math.max(...Array.from({length: 101}, (_, i) => easing(i / 100))),
    ).toBeGreaterThan(1);
    expect(easing(1)).toBe(1);
  });
});

describe('projection and rubber band', () => {
  it("projects with UIKit's normal deceleration: velocity (dp/ms) × 0.998 / (1 − 0.998)", () => {
    expect(projectedOffset(100, 1)).toBeCloseTo(100 + 499);
    expect(projectedOffset(100, -0.2)).toBeCloseTo(100 - 99.8);
    expect(SHEET_DETENTS.projectionFactor).toBeCloseTo(499);
  });
  it('a slow release goes to the stop nearest where it would coast; a fast one is projected one stop on', () => {
    const offsets = [0, 300];
    const release = (velocity: number) =>
      sheetRelease({
        offset: 100,
        velocity,
        travel: 100,
        base: 0,
        offsets,
        sheetHeight: 800,
        canDismiss: true,
      });
    expect(release(0)).toEqual({kind: 'settle', offset: 0});
    // iOS judges the settle as UIKit's sheet does (99 ms of velocity, a 20 pt return margin): 0.6 dp/ms a third of the
    // way goes back, as UIKit's sheet does at ~800 pt/s; 1.2 moves on. Android keeps the normal projection.
    const original = Platform.OS;
    try {
      jest.replaceProperty(Platform, 'OS', 'ios');
      expect(release(0.6)).toEqual({kind: 'settle', offset: 0});
      expect(release(1.2)).toEqual({kind: 'settle', offset: 300});
      jest.replaceProperty(Platform, 'OS', 'android');
      expect(release(0.6)).toEqual({kind: 'settle', offset: 300});
    } finally {
      jest.replaceProperty(Platform, 'OS', original);
    }
  });
  it("rubber-bands with UIScrollView's curve: about 0.55 at first, growing resistance, never past the dimension", () => {
    expect(rubberBand(0, 800)).toBe(0);
    expect(rubberBand(-10, 800)).toBe(0);
    expect(rubberBand(1, 800)).toBeCloseTo(0.55, 2);
    expect(rubberBand(100, 800)).toBeCloseTo(
      (1 - 1 / ((100 * 0.55) / 800 + 1)) * 800,
    );
    expect(rubberBand(400, 800) / 400).toBeLessThan(rubberBand(100, 800) / 100);
    expect(rubberBand(1e9, 800)).toBeLessThan(800);
  });
});

describe('BottomSheet drawn feel', () => {
  it('a drag up at the top stop (content cannot scroll) lifts the sheet with the rubber band, at most the skirt, then springs back', () => {
    const tree = mount({snapPoints: []});
    expect(skirtOpacity(tree)).toBe(0);
    const drag = finger(handle(tree), 200, 400).drag(200, 340, 600);
    expect(offsetOf(tree)).toBeCloseTo(-rubberBand(60, TALL));
    expect(-offsetOf(tree)).toBeLessThan(60 * 0.55);
    expect(skirtOpacity(tree)).toBe(1);
    drag.drag(200, -2000, 600);
    expect(offsetOf(tree)).toBeCloseTo(-light.space.s12);
    drag.release();
    act(() => jest.runAllTimers());
    expect(offsetOf(tree)).toBeCloseTo(0);
    expect(skirtOpacity(tree)).toBe(0);
  });

  it('a settle springs with the UIKit-style spring, starting at the release velocity (dp/s)', () => {
    const tree = mount();
    const spring = jest.spyOn(Animated, 'spring');
    finger(handle(tree), 200, 100)
      .drag(200, 100 + HALF - 30, 1200, 24)
      .release();
    const settle = spring.mock.calls.find(
      ([, config]) =>
        Math.abs((config as {toValue: number}).toValue - HALF) < 0.01,
    );
    expect(
      spring.mock.calls.map(
        ([, config]) => (config as {toValue: number}).toValue,
      ),
    ).toEqual([HALF]);
    expect(settle).toBeDefined();
    const config = settle![1] as Animated.SpringAnimationConfig & {
      velocity: number;
    };
    expect(config).toMatchObject(
      springFromResponse({response: 0.5, dampingRatio: 1}),
    );
    expect(config.velocity).toBeGreaterThan(0);
  });

  it("opens along the present spring's curve (critically damped, 0.5 s response)", () => {
    const timing = jest.spyOn(Animated, 'timing');
    mount();
    const open = timing.mock.calls.find(
      ([, config]) => (config as {toValue: number}).toValue === 1,
    );
    expect(open?.[1]).toMatchObject({
      duration: springCurve({response: 0.5, dampingRatio: 1}).duration,
    });
  });
});
