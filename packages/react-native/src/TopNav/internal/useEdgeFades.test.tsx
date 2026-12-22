// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The strip's edge fades (TopNav/internal/useEdgeFades) under StrictMode: right to left on iOS's C++ Animated backend an
 * overflow change reads the native offset, and a read that answers after the strip unmounts changes nothing; every
 * motion value is released. The consumer renders a plain View: Animated.View connects native nodes through
 * findNodeHandle under the test renderer (no native tags), which StrictMode logs.
 */
import React from 'react';
import {Animated, Platform, View} from 'react-native';
import {act, create} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import * as nativeAnimatedRoute from '../../internal/motion/nativeAnimatedRoute';
import {motionLiveCountForTesting} from '../../internal/motion/motion';
import {useEdgeFades} from './useEdgeFades';

function Strip({overflow}: {overflow: number}) {
  const fades = useEdgeFades(overflow, 32, true);
  const {ref} = fades;
  React.useLayoutEffect(
    () => ref({getNativeScrollRef: () => ({__nativeTag: 41})}),
    [ref],
  );
  return <View />;
}

it('right to left on the C++ Animated backend (iOS): a native read answered after unmount changes nothing, and the live count returns to its start (StrictMode)', () => {
  const os = jest.replaceProperty(Platform, 'OS', 'ios');
  const route = jest
    .spyOn(nativeAnimatedRoute, 'nativeAnimationsReadFabricEvents')
    .mockReturnValue(true);
  const attach = jest
    .spyOn(Animated, 'attachNativeEvent')
    .mockImplementation(() => ({detach: () => undefined}));
  const timing = jest.spyOn(Animated, 'timing');
  // Native reads answer later, as on a device (NativeAnimatedAPI.getValue).
  const pending: Array<() => void> = [];
  const read = jest
    .spyOn(Animated.Value.prototype, 'stopAnimation')
    .mockImplementation(function (
      this: Animated.Value & {__getValue: () => number},
      callback?: ((value: number) => void) | null,
    ) {
      if (callback != null) {
        const value = this.__getValue();
        pending.push(() => callback(value));
      }
    });
  const errors = jest.spyOn(console, 'error');
  const jumps = () =>
    timing.mock.calls
      .filter(([, config]) => (config as {duration?: unknown}).duration === 0)
      .map(([, config]) => Number((config as {toValue?: unknown}).toValue))
      .filter(toValue => toValue > 0);
  try {
    const before = motionLiveCountForTesting();
    let tree!: ReactTestRenderer;
    act(() => {
      tree = create(
        <React.StrictMode>
          <Strip overflow={220} />
        </React.StrictMode>,
      );
    });
    expect(jumps()).toEqual([220]);
    act(() =>
      tree.update(
        <React.StrictMode>
          <Strip overflow={340} />
        </React.StrictMode>,
      ),
    );
    expect(pending).toHaveLength(1);
    act(() => tree.unmount());
    act(() => pending.forEach(answer => answer()));
    expect(jumps()).toEqual([220]);
    expect(motionLiveCountForTesting()).toEqual(before);
    expect(errors).not.toHaveBeenCalled();
  } finally {
    errors.mockRestore();
    read.mockRestore();
    timing.mockRestore();
    attach.mockRestore();
    route.mockRestore();
    os.restore();
  }
});
