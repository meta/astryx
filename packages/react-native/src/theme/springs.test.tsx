// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Motion springs in Apple's (duration, bounce) form (theme/springs, theme/useSpring): the presets, the conversion to
 * React Native's stiffness/damping/mass (WWDC23 "Animate with springs"), settle times, velocity units, a theme
 * retuning a preset, Reduce Motion, and that no component keeps raw spring numbers of its own.
 */
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import {Animated, Text} from 'react-native';
import {act} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {neutralTheme} from './generated/themes';
import {AstryxProvider} from './AstryxProvider';
import {
  ASTRYX_SPRINGS,
  SPRING_REST_POINTS,
  SPRING_REST_UNITLESS,
  dampingRatioOf,
  relativeVelocity,
  springConfig,
  springFromResponseForm,
  springPhysics,
  springSettleTime,
  springTimingCurve,
} from './springs';
import {
  springMotion,
  useSpring,
  whenLogicallyComplete,
  type SpringMotion,
} from './useSpring';

describe('presets', () => {
  it('smooth, snappy and bouncy are SwiftUI\u2019s; quick is the library\u2019s short spring', () => {
    expect(ASTRYX_SPRINGS).toEqual({
      smooth: {duration: 0.5, bounce: 0},
      snappy: {duration: 0.5, bounce: 0.15},
      bouncy: {duration: 0.5, bounce: 0.3},
      quick: {duration: 0.3, bounce: 0},
    });
    expect(Object.isFrozen(ASTRYX_SPRINGS)).toBe(true);
    expect(Object.isFrozen(ASTRYX_SPRINGS.smooth)).toBe(true);
  });
});

describe('conversion (duration, bounce) → stiffness, damping, mass', () => {
  it('k = (2π/d)², c = 4π(1 − bounce)/d, m = 1', () => {
    for (const spring of Object.values(ASTRYX_SPRINGS)) {
      const {stiffness, damping, mass} = springPhysics(spring);
      expect(mass).toBe(1);
      expect(stiffness).toBeCloseTo(((2 * Math.PI) / spring.duration) ** 2, 6);
      expect(damping).toBeCloseTo(
        (4 * Math.PI * (1 - spring.bounce)) / spring.duration,
        6,
      );
    }
    expect(springPhysics(ASTRYX_SPRINGS.smooth).stiffness).toBeCloseTo(
      157.91,
      1,
    );
    expect(springPhysics(ASTRYX_SPRINGS.smooth).damping).toBeCloseTo(25.13, 1);
    expect(springPhysics(ASTRYX_SPRINGS.quick).stiffness).toBeCloseTo(
      438.65,
      1,
    );
    expect(springPhysics(ASTRYX_SPRINGS.quick).damping).toBeCloseTo(41.89, 1);
  });

  it('bounce 0 is critically damped; a positive bounce underdamped; a negative bounce overdamped (ζ = 1 / (1 + bounce))', () => {
    const critical = springPhysics({duration: 0.5, bounce: 0});
    expect(critical.damping ** 2).toBeCloseTo(4 * critical.stiffness, 6);
    const under = springPhysics({duration: 0.5, bounce: 0.3});
    expect(under.damping ** 2).toBeLessThan(4 * under.stiffness);
    expect(dampingRatioOf(-0.5)).toBeCloseTo(2, 6);
    const over = springPhysics({duration: 0.5, bounce: -0.5});
    expect(over.damping ** 2).toBeGreaterThan(4 * over.stiffness);
  });

  it('UIKit\u2019s response / damping-ratio form round-trips (response = duration, ratio = 1 − bounce, or 1/(1 + bounce))', () => {
    expect(springFromResponseForm({response: 0.5, dampingRatio: 1})).toEqual({
      duration: 0.5,
      bounce: 0,
    });
    expect(
      springFromResponseForm({response: 0.45, dampingRatio: 0.85}).bounce,
    ).toBeCloseTo(0.15, 6);
    const over = springFromResponseForm({response: 0.5, dampingRatio: 2});
    expect(dampingRatioOf(over.bounce)).toBeCloseTo(2, 6);
  });

  it('springConfig carries the velocity in units per second, clamping, and half-point rest thresholds', () => {
    expect(springConfig(ASTRYX_SPRINGS.smooth)).toMatchObject({
      velocity: 0,
      overshootClamping: false,
      restDisplacementThreshold: 0.5,
      restSpeedThreshold: 0.5,
    });
    // A PanResponder speed (dp/ms) × 1000 is what Animated.spring wants.
    expect(
      springConfig(ASTRYX_SPRINGS.quick, {
        velocity: 1.2 * 1000,
        overshootClamping: true,
      }),
    ).toMatchObject({
      velocity: 1200,
      overshootClamping: true,
      ...springPhysics(ASTRYX_SPRINGS.quick),
    });
  });

  it('UIKit\u2019s relative velocity is a fraction of the travel per second', () => {
    expect(relativeVelocity(600, 0, 300)).toBe(2);
    expect(relativeVelocity(-600, 300, 0)).toBe(2);
    expect(relativeVelocity(600, 10, 10)).toBe(0);
  });
});

describe('rest thresholds in the value\u2019s units', () => {
  it('points by default (0.5); a unitless value (a scale 0.85 → 1) takes SPRING_REST_UNITLESS and is still moving at ~60 % of its duration', () => {
    expect(springConfig(ASTRYX_SPRINGS.quick)).toMatchObject({
      restDisplacementThreshold: SPRING_REST_POINTS,
      restSpeedThreshold: SPRING_REST_POINTS,
    });
    expect(
      springConfig(ASTRYX_SPRINGS.quick, {rest: SPRING_REST_UNITLESS}),
    ).toMatchObject({
      restDisplacementThreshold: 0.001,
      restSpeedThreshold: 0.001,
    });
    const run = (rest: number) => {
      const scale = new Animated.Value(0.85);
      let finished = false;
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: false,
        ...springConfig(ASTRYX_SPRINGS.quick, {rest}),
      }).start(result => {
        finished = result.finished;
      });
      // 60 % of quick's 300 ms.
      act(() => jest.advanceTimersByTime(180));
      const value = (scale as unknown as {__getValue(): number}).__getValue();
      scale.stopAnimation();
      return {finished, value};
    };
    const unitless = run(SPRING_REST_UNITLESS);
    expect(unitless.finished).toBe(false);
    expect(unitless.value).toBeLessThan(1);
    // With points-sized thresholds the same spring has already been called done (the early jump the unitless rest fixes).
    expect(run(SPRING_REST_POINTS).finished).toBe(true);
  });
});

describe('perceptual duration and settle time', () => {
  it('the spring rests after its perceptual duration (0.1 % envelope)', () => {
    expect(springSettleTime(ASTRYX_SPRINGS.smooth)).toBeCloseTo(0.734, 2);
    expect(springSettleTime(ASTRYX_SPRINGS.snappy)).toBeCloseTo(0.707, 2);
    expect(springSettleTime(ASTRYX_SPRINGS.bouncy)).toBeCloseTo(0.824, 2);
    expect(springSettleTime(ASTRYX_SPRINGS.quick)).toBeCloseTo(0.441, 2);
    for (const spring of Object.values(ASTRYX_SPRINGS)) {
      expect(springSettleTime(spring)).toBeGreaterThan(spring.duration);
    }
    // Overdamped: slower to rest than critically damped at the same duration.
    expect(springSettleTime({duration: 0.5, bounce: -0.5})).toBeGreaterThan(
      springSettleTime(ASTRYX_SPRINGS.smooth),
    );
  });

  it('the timed curve runs over the settle time, from 0 to 1; a bouncy one overshoots', () => {
    const smooth = springTimingCurve(ASTRYX_SPRINGS.smooth);
    expect(smooth.duration).toBeCloseTo(
      springSettleTime(ASTRYX_SPRINGS.smooth) * 1000,
      6,
    );
    expect(smooth.easing(0)).toBe(0);
    expect(smooth.easing(1)).toBe(1);
    const bouncy = springTimingCurve(ASTRYX_SPRINGS.bouncy);
    expect(
      Math.max(...Array.from({length: 101}, (_, i) => bouncy.easing(i / 100))),
    ).toBeGreaterThan(1);
  });

  it('whenLogicallyComplete fires at the perceptual duration, at once under Reduce Motion; a cancel stops it', () => {
    const motion = springMotion('smooth', ASTRYX_SPRINGS.smooth, false);
    const done = jest.fn();
    whenLogicallyComplete(motion, done);
    act(() => jest.advanceTimersByTime(499));
    expect(done).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(1));
    expect(done).toHaveBeenCalledTimes(1);
    const cancelled = jest.fn();
    whenLogicallyComplete(motion, cancelled)();
    act(() => jest.advanceTimersByTime(1000));
    expect(cancelled).not.toHaveBeenCalled();
    const reduced = jest.fn();
    whenLogicallyComplete(
      springMotion('smooth', ASTRYX_SPRINGS.smooth, true),
      reduced,
    );
    expect(reduced).toHaveBeenCalledTimes(1);
  });
});

describe('useSpring: the theme\u2019s spring', () => {
  let seen: SpringMotion | null = null;
  function Probe({
    name,
  }: {
    name: Parameters<typeof useSpring>[0];
  }): React.JSX.Element {
    seen = useSpring(name);
    return <Text>{seen.spring.duration}</Text>;
  }

  it('the library\u2019s preset by default, with its physics, curve and times in ms', () => {
    renderWithTheme(<Probe name="smooth" />);
    expect(seen!.spring).toEqual(ASTRYX_SPRINGS.smooth);
    expect(seen!.physics).toEqual(springPhysics(ASTRYX_SPRINGS.smooth));
    expect(seen!.duration).toBe(500);
    expect(seen!.settle).toBeCloseTo(734.5, 0);
    expect(seen!.curve.duration).toBeCloseTo(seen!.settle, 6);
    expect(seen!.config({velocity: 300})).toMatchObject({velocity: 300});
    expect(seen!.reduced).toBe(false);
  });

  it('a theme retunes a preset (ThemeDefinition `springs`); the others keep the library\u2019s', () => {
    const theme = {
      ...neutralTheme,
      springs: {smooth: {duration: 0.4, bounce: 0.1}},
    };
    renderWithTheme(
      <AstryxProvider theme={theme}>
        <Probe name="smooth" />
      </AstryxProvider>,
    );
    expect(seen!.spring).toEqual({duration: 0.4, bounce: 0.1});
    expect(seen!.physics).toEqual(springPhysics({duration: 0.4, bounce: 0.1}));
    renderWithTheme(
      <AstryxProvider theme={theme}>
        <Probe name="quick" />
      </AstryxProvider>,
    );
    expect(seen!.spring).toEqual(ASTRYX_SPRINGS.quick);
  });
});

describe('one place for spring numbers', () => {
  it('no component spells a spring in raw stiffness/damping or origami speed/bounciness (they name a theme spring)', () => {
    const root = path.resolve(__dirname, '..');
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (
          /\.tsx?$/.test(entry.name) &&
          !/\.test\.tsx?$/.test(entry.name) &&
          !full.includes(`${path.sep}theme${path.sep}springs.ts`) &&
          !full.endsWith(`BottomSheet${path.sep}internal${path.sep}detents.ts`)
        ) {
          const text = fs.readFileSync(full, 'utf8');
          if (
            /stiffness:\s*\d|damping:\s*\d|bounciness:\s*\d|\bspeed:\s*\d+\s*,\s*bounciness/.test(
              text,
            )
          ) {
            offenders.push(path.relative(root, full));
          }
        }
      }
    };
    walk(root);
    expect(offenders).toEqual([]);
  });
});
