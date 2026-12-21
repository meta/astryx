// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The bottom-edge fade of a vertical scroll view (internal/scroll/scrollEndFade): its range, its native mapping, no
 * render while scrolling, one bound style object across re-renders (on Android a re-commit of a natively animated prop
 * can put back its stale JavaScript value), and nothing left live after unmount.
 */
import React from 'react';
import {Animated, ScrollView, View} from 'react-native';
import {act, create} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {boundOpacity, captureNativeScroll} from '../../../test/nativeScroll';
import {motionLiveCountForTesting} from '../motion/motion';
import {scrollEndFadeRange, useScrollEndFade} from './scrollEndFade';

it('thins over the fade’s own distance before the end, full above it; never a range shorter than 1 dp', () => {
  expect(scrollEndFadeRange(280, 24)).toEqual([256, 280]);
  expect(scrollEndFadeRange(10, 24)).toEqual([0, 10]);
  expect(scrollEndFadeRange(0, 24)).toEqual([0, 1]);
});

it('maps the offset natively, renders nothing while scrolling, keeps one style object across renders, and releases everything at unmount', () => {
  const capture = captureNativeScroll();
  let renders = 0;
  const styles: unknown[] = [];
  const scroll = React.createRef<React.ComponentRef<typeof ScrollView>>();
  function Faded({end, tick}: {end: number; tick: number}) {
    renders += 1;
    const fade = useScrollEndFade(end, 24, scroll);
    styles.push(fade.style);
    return (
      <View>
        <ScrollView
          ref={fade.ref}
          scrollEventThrottle={fade.scrollEventThrottle}
        />
        <Animated.View testID={`fade-${tick}`} style={fade.style} />
      </View>
    );
  }
  let tree!: ReactTestRenderer;
  try {
    act(() => {
      tree = create(<Faded end={280} tick={0} />);
    });
    expect(scroll.current).not.toBeNull();
    expect(capture.mappings.filter(m => m.isAttached)).toHaveLength(1);
    const fade = () => tree.root.findByProps({testID: 'fade-0'});
    const before = renders;
    for (const y of [0, 100, 256, 268, 280]) {
      act(() => capture.scrollTo({y}));
    }
    expect(renders).toBe(before);
    expect(boundOpacity(fade())).toBe(0);
    act(() => capture.scrollTo({y: 268}));
    expect(boundOpacity(fade())).toBeCloseTo(0.5);
    // A re-render for another reason keeps the bound style object; a layout change (the end) re-derives it.
    act(() => tree.update(<Faded end={280} tick={0} />));
    expect(styles.at(-1)).toBe(styles[0]);
    act(() => tree.update(<Faded end={300} tick={0} />));
    expect(styles.at(-1)).not.toBe(styles[0]);
    act(() => tree.unmount());
    expect(scroll.current).toBeNull();
    expect(capture.mappings.every(m => !m.isAttached)).toBe(true);
    expect(motionLiveCountForTesting()).toEqual({
      values: 0,
      mappings: 0,
      animations: 0,
    });
  } finally {
    capture.restore();
  }
});
