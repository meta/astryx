// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Animated, Easing} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {createChromeScroll} from '../../platform/chromeScroll';
import {
  CHROME_SCROLL_HOLD_MAX_MS,
  CHROME_SCROLL_REST_MS,
} from '../../platform/internal/chromeScrollRest';
import {
  hideOnScrollTravel,
  settledTravel,
  useHideOnScroll,
} from './hiddenOnScroll';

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
    act(() => props.onScrollBeginDrag?.());
    act(() => source.scrollY.setValue(60));
    act(() => {
      jest.advanceTimersByTime(CHROME_SCROLL_REST_MS * 3);
    });
    // The finger is still down: the travel stays where the finger left it.
    expect(shown()).toBeCloseTo(0.6, 5);
    act(() => {
      props.onScrollEndDrag?.();
      props.onMomentumScrollBegin?.();
    });
    act(() => source.scrollY.setValue(80));
    act(() => {
      jest.advanceTimersByTime(CHROME_SCROLL_REST_MS * 3);
    });
    expect(shown()).toBeCloseTo(0.8, 5);
    act(() => props.onMomentumScrollEnd?.());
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
    act(() => source.boundsProps.onScrollBeginDrag?.());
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
    // The next scroll that is not a drag settles after the plain rest time again.
    act(() => source.scrollY.setValue(40));
    act(() => {
      jest.advanceTimersByTime(CHROME_SCROLL_REST_MS + MOTION.duration + 50);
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
});
