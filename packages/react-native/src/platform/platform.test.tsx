// Copyright (c) Meta Platforms, Inc. and affiliates.

/** Platform helpers: what each helper hands React Native on the platform Jest runs as (iOS). */
import React, {useRef} from 'react';
import {
  AccessibilityInfo,
  Pressable,
  Text,
  View,
  type HostInstance,
} from 'react-native';
import {act} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {renderWithTheme} from '../../test/render';
import type {useTargetAudit} from '../internal/a11y';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {MIN_TOUCH_TARGET} from './constants';
import {useHaptics} from './haptics';
import {hitSlopFor, useHitSlop, useHitSlopLayout} from './hitTarget';
import {
  InsetsProvider,
  useChromeInsets,
  useInsets,
  ZERO_INSETS,
} from './insets';
import {shadowStyle} from './shadowStyle';
import {useMotion} from './useMotion';
import {concentricRadius, usePressFeedback} from './usePressFeedback';
import {Platform} from 'react-native';
import {selectingPlatform} from '../../test/platform';
import {
  settingQueries,
  useAccessibilityServiceEnabled,
  useAssistiveTechnologyEnabled,
  useScreenReaderEnabled,
  useStackAtLargeText,
} from './useSystemSettings';

function capture<T>(
  hook: () => T,
  options: Parameters<typeof renderWithTheme>[1] = {},
  wrap: (node: React.ReactElement) => React.ReactElement = n => n,
) {
  let value: T | undefined;
  function Probe() {
    value = hook();
    return null;
  }
  const tree = renderWithTheme(wrap(<Probe />), options);
  return {get: () => value as T, tree};
}

describe('MIN_TOUCH_TARGET and hit slop', () => {
  it('is the iOS floor under Jest (preset platform ios)', () => {
    expect(MIN_TOUCH_TARGET).toBe(44);
  });

  it('pads a small frame to the floor, evenly per axis', () => {
    expect(hitSlopFor(24, 24)).toEqual({
      top: 10,
      bottom: 10,
      left: 10,
      right: 10,
    });
    expect(hitSlopFor(100, 30)).toEqual({top: 7, bottom: 7, left: 0, right: 0});
    expect(hitSlopFor(44, 48)).toBeUndefined();
    expect(hitSlopFor(10, 10, 48)).toEqual({
      top: 19,
      bottom: 19,
      left: 19,
      right: 19,
    });
  });

  it('useHitSlopLayout follows layout events', () => {
    const {get} = capture(() => useHitSlopLayout());
    expect(get().hitSlop).toBeUndefined();
    act(() =>
      get().onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 20, height: 40}},
      } as never),
    );
    expect(get().hitSlop).toEqual({top: 2, bottom: 2, left: 12, right: 12});
  });

  it('useHitSlop leaves the slop unset when the node cannot be measured (test renderer)', () => {
    let slop: unknown = 'unset';
    function Target() {
      const ref = useRef<HostInstance>(null);
      slop = useHitSlop(ref);
      // The same ref type useTargetAudit takes, so one ref serves both.
      const auditRef: Parameters<typeof useTargetAudit>[0] = ref;
      expect(auditRef).toBe(ref);
      return <View ref={ref} />;
    }
    renderWithTheme(<Target />);
    expect(slop).toBeUndefined();
  });
});

describe('usePressFeedback', () => {
  it('draws the theme overlay while pressed on iOS and nothing at rest', () => {
    const {get} = capture(() => usePressFeedback(8), {
      theme: 'neutral',
      mode: 'light',
    });
    expect(get().androidRipple).toBeUndefined();
    expect(get().overlay({pressed: false} as never)).toBeNull();
    const pressed = get().overlay({
      pressed: true,
    } as never) as React.ReactElement<{
      style: unknown[];
      pointerEvents: string;
    }>;
    expect(pressed.props.pointerEvents).toBe('none');
    expect(pressed.props.style[1]).toEqual({
      borderRadius: 8,
      backgroundColor: neutralTheme.light.color.overlayPressed,
    });
    const hovered = get().overlay({
      pressed: false,
      hovered: true,
    } as never) as React.ReactElement<{style: unknown[]}>;
    expect(hovered.props.style[1]).toEqual({
      borderRadius: 8,
      backgroundColor: neutralTheme.light.color.overlayHover,
    });
  });

  it('an inset shape (a menu platter): the fill sits that far in from the control’s sides, with the given radius', () => {
    const {get} = capture(
      () =>
        usePressFeedback(concentricRadius(30, 10), {inset: {horizontal: 10}}),
      {theme: 'neutral', mode: 'light'},
    );
    const pressed = get().overlay({
      pressed: true,
    } as never) as React.ReactElement<{style: unknown[]}>;
    expect(pressed.props.style[0]).toEqual({
      position: 'absolute',
      top: 0,
      bottom: 0,
      start: 10,
      end: 10,
    });
    expect(pressed.props.style[1]).toMatchObject({borderRadius: 20});
    expect(get().clip).toBeNull();
  });

  it('corners: a control whose corners differ from the radius (a connected group member) keeps its shape in the fill', () => {
    const {get} = capture(() => usePressFeedback(8), {
      theme: 'neutral',
      mode: 'light',
    });
    const pressed = get().overlay({pressed: true} as never, {
      borderTopStartRadius: 0,
      borderBottomStartRadius: 0,
    }) as React.ReactElement<{style: unknown[]}>;
    expect(pressed.props.style[2]).toEqual({
      borderTopStartRadius: 0,
      borderBottomStartRadius: 0,
    });
  });

  it('concentricRadius: the container radius less the inset, never below 0', () => {
    expect(concentricRadius(30, 10)).toBe(20);
    expect(concentricRadius(4, 8)).toBe(0);
  });

  it('Android: the bounded ripple, and a rounded control clips it to its own radius (the ripple mask is a rectangle)', () => {
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    try {
      const rounded = capture(() => usePressFeedback(8), {
        theme: 'neutral',
        mode: 'light',
      }).get();
      expect(rounded.androidRipple).toMatchObject({
        borderless: false,
        foreground: true,
      });
      expect(rounded.clip).toEqual({overflow: 'hidden'});
      expect(
        capture(() => usePressFeedback(0), {
          theme: 'neutral',
          mode: 'light',
        }).get().clip,
      ).toBeNull();
    } finally {
      os.restore();
    }
  });

  it('renders inside a Pressable', () => {
    function Button() {
      const feedback = usePressFeedback(4);
      return (
        <Pressable testID="p">
          {state => (
            <>
              <Text>Go</Text>
              {feedback.overlay(state)}
            </>
          )}
        </Pressable>
      );
    }
    expect(renderWithTheme(<Button />).toJSON()).not.toBeNull();
  });
});

describe('shadowStyle, motion, insets, haptics, large text', () => {
  it('maps shadow tokens to boxShadow unchanged', () => {
    expect(shadowStyle(neutralTheme.light.shadow.low)).toEqual({
      boxShadow: neutralTheme.light.shadow.low,
    });
    expect(neutralTheme.light.shadow.low.length).toBeGreaterThan(1);
  });

  it('useMotion uses the medium and fast durations, and 0 under Reduce Motion', () => {
    const {get} = capture(() => useMotion());
    expect(get().duration).toBe(neutralTheme.light.motion.medium);
    expect(get().fast).toBe(neutralTheme.light.motion.fast);
    expect(get().reduced).toBe(false);
    expect(get().easing(1)).toBeCloseTo(1);
    fakeAccessibilityInfo.set('reduceMotion', true);
    expect(get().duration).toBe(0);
    expect(get().fast).toBe(0);
    expect(get().reduced).toBe(true);
  });

  it('insets come from the app; zero without a provider', () => {
    expect(capture(() => useInsets()).get()).toEqual(ZERO_INSETS);
    const insets = {top: 47, right: 0, bottom: 34, left: 0};
    expect(
      capture(
        () => useInsets(),
        {},
        node => <InsetsProvider insets={insets}>{node}</InsetsProvider>,
      ).get(),
    ).toBe(insets);
  });

  it('chrome insets are app-fed and separate: zero by default, omitted edges 0, never added to useInsets()', () => {
    expect(capture(() => useChromeInsets()).get()).toEqual(ZERO_INSETS);
    const insets = {top: 47, right: 0, bottom: 34, left: 0};
    const wrap = (node: React.ReactNode) => (
      <InsetsProvider insets={insets} chrome={{bottom: 49}}>
        {node}
      </InsetsProvider>
    );
    expect(capture(() => useChromeInsets(), {}, wrap).get()).toEqual({
      top: 0,
      right: 0,
      bottom: 49,
      left: 0,
    });
    expect(capture(() => useInsets(), {}, wrap).get()).toBe(insets);
    expect(
      capture(
        () => useChromeInsets(),
        {},
        node => <InsetsProvider insets={insets}>{node}</InsetsProvider>,
      ).get(),
    ).toBe(ZERO_INSETS);
  });

  it('haptics are no-ops in v1', () => {
    const haptics = capture(() => useHaptics()).get();
    expect(() => {
      haptics.impact('light');
      haptics.selection();
      haptics.notification('success');
    }).not.toThrow();
  });

  it('stacks two-column layouts at 1.6× text and above', () => {
    expect(capture(() => useStackAtLargeText(), {textScale: 1.59}).get()).toBe(
      false,
    );
    expect(capture(() => useStackAtLargeText(), {textScale: 1.6}).get()).toBe(
      true,
    );
  });

  it('reads the platform-specific settings', () => {
    expect(settingQueries('ios').map(q => q.read)).toEqual([
      'isReduceMotionEnabled',
      'isReduceTransparencyEnabled',
      'isDarkerSystemColorsEnabled',
      'isBoldTextEnabled',
      'prefersCrossFadeTransitions',
    ]);
    expect(settingQueries('android').map(q => q.read)).toEqual([
      'isReduceMotionEnabled',
      'isHighTextContrastEnabled',
    ]);
  });
});

describe('useScreenReaderEnabled', () => {
  it('starts false and follows screenReaderChanged; unmount removes the listener', () => {
    const {get, tree} = capture(() => useScreenReaderEnabled());
    expect(get()).toBe(false);
    fakeAccessibilityInfo.set('screenReader', true);
    expect(get()).toBe(true);
    fakeAccessibilityInfo.set('screenReader', false);
    expect(get()).toBe(false);
    act(() => tree.unmount());
    expect(() => fakeAccessibilityInfo.set('screenReader', true)).not.toThrow();
  });

  it('takes the initial isScreenReaderEnabled answer', async () => {
    fakeAccessibilityInfo.set('screenReader', true);
    const {get} = capture(() => useScreenReaderEnabled());
    await act(async () => {});
    expect(get()).toBe(true);
  });

  it('a change event wins over an initial read answered after it', async () => {
    let answer: (value: boolean) => void = () => undefined;
    (
      AccessibilityInfo as unknown as Record<string, unknown>
    ).isScreenReaderEnabled = jest.fn(
      () => new Promise<boolean>(resolve => (answer = resolve)),
    );
    const {get} = capture(() => useScreenReaderEnabled());
    fakeAccessibilityInfo.set('screenReader', true);
    await act(async () => answer(false));
    expect(get()).toBe(true);
  });
});

describe('useAccessibilityServiceEnabled / useAssistiveTechnologyEnabled (round T1)', () => {
  it('Android: an enabled accessibility service counts as assistive technology without the screen-reader flag', () => {
    selectingPlatform('android', () => {
      const service = capture(() => useAccessibilityServiceEnabled());
      const assistive = capture(() => useAssistiveTechnologyEnabled());
      expect([service.get(), assistive.get()]).toEqual([false, false]);
      fakeAccessibilityInfo.set('accessibilityService', true);
      expect([service.get(), assistive.get()]).toEqual([true, true]);
      fakeAccessibilityInfo.set('accessibilityService', false);
      fakeAccessibilityInfo.set('screenReader', true);
      expect([service.get(), assistive.get()]).toEqual([false, true]);
      act(() => {
        service.tree.unmount();
        assistive.tree.unmount();
      });
    });
  });

  it('Android: takes the initial isAccessibilityServiceEnabled answer', async () => {
    fakeAccessibilityInfo.set('accessibilityService', true);
    await selectingPlatform('android', async () => {
      const {get, tree} = capture(() => useAccessibilityServiceEnabled());
      await act(async () => {});
      expect(get()).toBe(true);
      act(() => tree.unmount());
    });
  });

  it('iOS: the service flag is not read and never counts; the screen reader still does', () => {
    const assistive = capture(() => useAssistiveTechnologyEnabled());
    fakeAccessibilityInfo.set('accessibilityService', true);
    expect(assistive.get()).toBe(false);
    expect(
      (
        AccessibilityInfo as unknown as {
          isAccessibilityServiceEnabled: jest.Mock;
        }
      ).isAccessibilityServiceEnabled,
    ).not.toHaveBeenCalled();
    fakeAccessibilityInfo.set('screenReader', true);
    expect(assistive.get()).toBe(true);
  });
});
