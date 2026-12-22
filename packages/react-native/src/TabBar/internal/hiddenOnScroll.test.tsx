// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Animated, Easing} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {createChromeScroll} from '../../platform/chromeScroll';
import type {
  GestureResponderEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
} from 'react-native';
import {
  CHROME_SCROLL_HOLD_MAX_MS,
  CHROME_SCROLL_REST_MS,
} from '../../platform/internal/chromeScrollRest';
import {
  hideOnScrollTravel,
  settledTravel,
  useHideOnScroll,
} from './hiddenOnScroll';

// The source's handlers take React Native's event and ignore it.
const SCROLL = {} as NativeSyntheticEvent<NativeScrollEvent>;
const TOUCH = {} as GestureResponderEvent;

// The settle runs in JavaScript here (the test renderer has no native driver), so the value reads as it would draw.
jest.mock('../../internal/nativeDriver', () => ({
  ...jest.requireActual('../../internal/nativeDriver'),
  USE_NATIVE_DRIVER: false,
}));

const MOTION = {duration: 300, easing: Easing.linear};

type Source = ReturnType<typeof createChromeScroll>;

function mount(from: Source | null, distance = 100) {
  const seen: {
    value: Animated.AnimatedInterpolation<number> | null;
    isAway: boolean;
  }[] = [];
  function Reader({source}: {source: Source | null}): null {
    seen.push(useHideOnScroll(source, distance, MOTION));
    return null;
  }
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(<Reader source={from} />);
  });
  const last = () => seen[seen.length - 1]!;
  // The value as the native driver would draw it (Jest runs it in JavaScript).
  const shown = () =>
    (last().value as unknown as {__getValue: () => number}).__getValue();
  return {tree, last, shown, Reader};
}

describe('useHideOnScroll', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('hideOnScrollTravel is the diffClamp: it adds the change and stays within 0 and the distance', () => {
    expect(hideOnScrollTravel(0, 50, 100)).toBe(50);
    expect(hideOnScrollTravel(50, 80, 100)).toBe(100);
    expect(hideOnScrollTravel(100, -30, 100)).toBe(70);
    expect(hideOnScrollTravel(20, -60, 100)).toBe(0);
  });

  it('settledTravel follows the last movement past the slop, else the nearer end; an end stays', () => {
    expect(settledTravel(34, 100, -66)).toBe(0);
    expect(settledTravel(90, 100, -66)).toBe(0);
    expect(settledTravel(10, 100, 40)).toBe(100);
    expect(settledTravel(60, 100, 4)).toBe(100);
    expect(settledTravel(40, 100, -4)).toBe(0);
    expect(settledTravel(0, 100, -66)).toBe(0);
    expect(settledTravel(100, 100, 66)).toBe(100);
  });

  it('isAway is true only while the view is wholly away, from the offset when the reading starts; null reads false', () => {
    const source = createChromeScroll();
    const {tree, last, Reader} = mount(source);
    expect(last().isAway).toBe(false);
    act(() => source.scrollY.setValue(60));
    expect(last().isAway).toBe(false);
    act(() => source.scrollY.setValue(160));
    expect(last().isAway).toBe(true);
    act(() => source.scrollY.setValue(400));
    expect(last().isAway).toBe(true);
    act(() => source.scrollY.setValue(350));
    expect(last().isAway).toBe(false);
    act(() => source.scrollY.setValue(500));
    expect(last().isAway).toBe(true);
    act(() => tree.update(<Reader source={null} />));
    expect(last().isAway).toBe(false);
    expect(last().value).toBeNull();
    act(() => tree.unmount());
  });

  it('a programmatic 66 pt scroll back (a focus reveal) settles to shown when it stops, not part-way', () => {
    const source = createChromeScroll();
    const {tree, last, shown} = mount(source);
    act(() => source.scrollY.setValue(400));
    act(() => {
      jest.advanceTimersByTime(CHROME_SCROLL_REST_MS);
    });
    expect(last().isAway).toBe(true);
    expect(shown()).toBe(1);
    // The reveal: the list moves back 66 pt with no finger on it, and stops.
    act(() => source.scrollY.setValue(334));
    expect(shown()).toBeCloseTo(0.34, 5);
    act(() => {
      jest.advanceTimersByTime(CHROME_SCROLL_REST_MS);
    });
    expect(last().isAway).toBe(false);
    act(() => {
      jest.advanceTimersByTime(MOTION.duration + 50);
    });
    expect(shown()).toBe(0);
    // The settled travel is where the clamp continues: the next 30 pt down hides 0.3, not more.
    act(() => source.scrollY.setValue(364));
    expect(shown()).toBeCloseTo(0.3, 5);
    act(() => tree.unmount());
  });

  it('a part-way scroll down settles away; a drag in progress and its momentum hold the settle off', () => {
    const source = createChromeScroll();
    const {tree, last, shown} = mount(source);
    const props = source.boundsProps;
    act(() => props.onScrollBeginDrag?.(SCROLL));
    act(() => source.scrollY.setValue(60));
    act(() => {
      jest.advanceTimersByTime(CHROME_SCROLL_REST_MS * 3);
    });
    // The finger is still down: the travel stays where the finger left it.
    expect(shown()).toBeCloseTo(0.6, 5);
    act(() => {
      props.onScrollEndDrag?.(SCROLL);
      props.onMomentumScrollBegin?.(SCROLL);
    });
    act(() => source.scrollY.setValue(80));
    act(() => {
      jest.advanceTimersByTime(CHROME_SCROLL_REST_MS * 3);
    });
    expect(shown()).toBeCloseTo(0.8, 5);
    act(() => props.onMomentumScrollEnd?.(SCROLL));
    act(() => {
      jest.advanceTimersByTime(CHROME_SCROLL_REST_MS + MOTION.duration + 50);
    });
    expect(last().isAway).toBe(true);
    expect(shown()).toBe(1);
    act(() => tree.unmount());
  });

  it("a replaced end handler (an app's own beside the spread props) only delays the settle", () => {
    const source = createChromeScroll();
    const {tree, shown} = mount(source);
    // The app's own onScrollEndDrag replaced the source's: the drag starts, its end never reaches the source.
    act(() => source.boundsProps.onScrollBeginDrag?.(SCROLL));
    act(() => source.scrollY.setValue(60));
    act(() => {
      jest.advanceTimersByTime(CHROME_SCROLL_REST_MS * 3);
    });
    expect(shown()).toBeCloseTo(0.6, 5);
    act(() => {
      jest.advanceTimersByTime(
        CHROME_SCROLL_HOLD_MAX_MS + MOTION.duration + 50,
      );
    });
    expect(shown()).toBe(1);
    // The drag still counts as held (its end never came): the next scroll that is not a drag settles within the cap.
    act(() => source.scrollY.setValue(40));
    act(() => {
      jest.advanceTimersByTime(
        CHROME_SCROLL_HOLD_MAX_MS + MOTION.duration + 50,
      );
    });
    expect(shown()).toBe(0);
    act(() => tree.unmount());
  });

  it('a reading rebuilt while the list rests part-way (a new bar height) settles too', () => {
    const source = createChromeScroll();
    const seen: number[] = [];
    function Reader({distance}: {distance: number}): null {
      const {value} = useHideOnScroll(source, distance, MOTION);
      seen.push((value as unknown as {__getValue: () => number}).__getValue());
      return null;
    }
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      source.scrollY.setValue(40);
    });
    act(() => {
      tree = renderer.create(<Reader distance={100} />);
    });
    const value = () => seen[seen.length - 1]!;
    expect(value()).toBeCloseTo(0.4, 5);
    act(() => {
      jest.advanceTimersByTime(CHROME_SCROLL_REST_MS + MOTION.duration + 50);
    });
    act(() => tree.update(<Reader distance={100} />));
    expect(value()).toBe(0);
    // A new height while the list still sits at 40 pt: the new reading starts part-way and settles.
    act(() => tree.update(<Reader distance={150} />));
    act(() => {
      jest.advanceTimersByTime(CHROME_SCROLL_REST_MS + MOTION.duration + 50);
    });
    act(() => tree.update(<Reader distance={150} />));
    expect(value()).toBe(0);
    act(() => tree.unmount());
  });

  it('a finger held still more than a second settles once; a later short pause in the same drag leaves the bar with the finger', () => {
    const source = createChromeScroll();
    const {tree, shown} = mount(source);
    act(() => source.boundsProps.onScrollBeginDrag?.(SCROLL));
    act(() => source.scrollY.setValue(30));
    act(() => source.scrollY.setValue(60));
    act(() => {
      jest.advanceTimersByTime(900);
    });
    expect(shown()).toBeCloseTo(0.6, 5);
    act(() => {
      jest.advanceTimersByTime(500 + MOTION.duration);
    });
    expect(shown()).toBe(1);
    // The finger moves back 15 pt and pauses briefly: the bar stays where the finger has it.
    act(() => source.scrollY.setValue(45));
    expect(shown()).toBeCloseTo(0.85, 5);
    act(() => {
      jest.advanceTimersByTime(CHROME_SCROLL_REST_MS * 3);
    });
    expect(shown()).toBeCloseTo(0.85, 5);
    // Let go: it settles by the last movement (15 pt up since the last rest), shown.
    act(() => source.boundsProps.onScrollEndDrag?.(SCROLL));
    act(() => {
      jest.advanceTimersByTime(CHROME_SCROLL_REST_MS + MOTION.duration + 50);
    });
    expect(shown()).toBe(0);
    act(() => tree.unmount());
  });

  describe('a bar that starts following after a scroll nobody watched reads the native offset', () => {
    // The native driver's offset reaches JavaScript only while a listener is attached: the value's JavaScript
    // reading stays at 0 here, and `stopAnimation`'s callback gives the native value.
    function unwatched(nativeOffset: number) {
      const source = createChromeScroll();
      (
        source.scrollY as unknown as {
          stopAnimation: (callback?: (value: number) => void) => void;
        }
      ).stopAnimation = callback => callback?.(nativeOffset);
      return source;
    }

    function Reader({source}: {source: Source | null}): null {
      readings.push(useHideOnScroll(source, 100, MOTION).isAway);
      return null;
    }
    let readings: boolean[] = [];
    beforeEach(() => {
      readings = [];
    });
    const away = () => readings[readings.length - 1];

    it('following turns on (the screen reader turns off, minimize turns on): wholly away reads away', () => {
      const source = unwatched(400);
      let tree!: renderer.ReactTestRenderer;
      act(() => {
        tree = renderer.create(<Reader source={null} />);
      });
      expect(away()).toBe(false);
      act(() => tree.update(<Reader source={source} />));
      expect(away()).toBe(true);
      act(() => tree.unmount());
    });

    it('following turns on part-way: the bar settles', () => {
      const source = unwatched(60);
      let tree!: renderer.ReactTestRenderer;
      act(() => {
        tree = renderer.create(<Reader source={null} />);
      });
      act(() => tree.update(<Reader source={source} />));
      expect(away()).toBe(false);
      act(() => {
        jest.advanceTimersByTime(CHROME_SCROLL_REST_MS + MOTION.duration + 50);
      });
      expect(away()).toBe(true);
      act(() => tree.unmount());
    });

    it('a new source part-way: the bar settles', () => {
      const first = createChromeScroll();
      const second = unwatched(60);
      let tree!: renderer.ReactTestRenderer;
      act(() => {
        tree = renderer.create(<Reader source={first} />);
      });
      act(() => tree.update(<Reader source={second} />));
      act(() => {
        jest.advanceTimersByTime(CHROME_SCROLL_REST_MS + MOTION.duration + 50);
      });
      expect(away()).toBe(true);
      act(() => tree.unmount());
    });
  });

  it('a drag Android scrolls without a drag report (touch reports only) holds the settle like a drag', () => {
    const source = createChromeScroll();
    const {tree, shown} = mount(source);
    act(() => source.boundsProps.onTouchStart?.(TOUCH));
    act(() => source.scrollY.setValue(30));
    act(() => source.scrollY.setValue(60));
    act(() => {
      jest.advanceTimersByTime(CHROME_SCROLL_REST_MS * 5);
    });
    expect(shown()).toBeCloseTo(0.6, 5);
    act(() =>
      source.boundsProps.onTouchEnd?.({
        nativeEvent: {touches: []},
      } as unknown as Parameters<
        NonNullable<typeof source.boundsProps.onTouchEnd>
      >[0]),
    );
    act(() => {
      jest.advanceTimersByTime(CHROME_SCROLL_REST_MS + MOTION.duration + 50);
    });
    expect(shown()).toBe(1);
    act(() => tree.unmount());
  });

  it('a plain tap on a row (touch down and up, no scroll) neither settles nor moves the bar', () => {
    const source = createChromeScroll();
    const {tree, shown} = mount(source);
    const tap = () => {
      act(() => source.boundsProps.onTouchStart?.(TOUCH));
      act(() =>
        source.boundsProps.onTouchEnd?.({
          nativeEvent: {touches: []},
        } as unknown as Parameters<
          NonNullable<typeof source.boundsProps.onTouchEnd>
        >[0]),
      );
      act(() => {
        jest.advanceTimersByTime(CHROME_SCROLL_REST_MS + MOTION.duration + 50);
      });
    };
    tap();
    expect(shown()).toBe(0);
    // Wholly away (a 140 pt scroll down): a tap leaves it away.
    act(() => source.scrollY.setValue(140));
    act(() => {
      jest.advanceTimersByTime(CHROME_SCROLL_REST_MS + MOTION.duration + 50);
    });
    expect(shown()).toBe(1);
    tap();
    expect(shown()).toBe(1);
    act(() => tree.unmount());
  });

  it('a touch Android cancels when its scroll view starts scrolling (no drag report, no lift report) holds the settle up to the cap', () => {
    const source = createChromeScroll();
    const {tree, shown} = mount(source);
    act(() => source.boundsProps.onTouchStart?.(TOUCH));
    act(() => source.scrollY.setValue(30));
    act(() => source.boundsProps.onTouchCancel?.(TOUCH));
    act(() => source.scrollY.setValue(60));
    act(() => {
      jest.advanceTimersByTime(900);
    });
    expect(shown()).toBeCloseTo(0.6, 5);
    act(() => {
      jest.advanceTimersByTime(500 + MOTION.duration);
    });
    expect(shown()).toBe(1);
    // A new touch that ends (a tap) clears the hold: the next rest comes after the plain pause.
    act(() => source.boundsProps.onTouchStart?.(TOUCH));
    act(() =>
      source.boundsProps.onTouchEnd?.({
        nativeEvent: {touches: []},
      } as unknown as Parameters<
        NonNullable<typeof source.boundsProps.onTouchEnd>
      >[0]),
    );
    act(() => source.scrollY.setValue(40));
    act(() => {
      jest.advanceTimersByTime(CHROME_SCROLL_REST_MS + MOTION.duration + 50);
    });
    expect(shown()).toBe(0);
    act(() => tree.unmount());
  });
});
