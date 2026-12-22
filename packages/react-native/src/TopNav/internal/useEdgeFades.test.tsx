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

let latest: ReturnType<typeof useEdgeFades> | null = null;

let latestNode: object | null = null;

function Strip({isRTL = true}: {isRTL?: boolean}) {
  const fades = useEdgeFades(32, isRTL);
  latest = fades;
  const {ref} = fades;
  // One host stand-in per strip, as React hands the same scroll view to every callback it attaches.
  const [node] = React.useState(() => ({
    getNativeScrollRef: () => ({__nativeTag: 41}),
  }));
  latestNode = node;
  React.useLayoutEffect(() => ref(node), [ref, node]);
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
          <Strip />
        </React.StrictMode>,
      );
    });
    const layout = (width: number) =>
      ({
        nativeEvent: {layout: {x: 0, y: 0, width, height: 44}},
      }) as Parameters<NonNullable<typeof latest>['onLayout']>[0];
    // The layout handlers give the overflow: the value takes it once, with no Effect.
    act(() => latest?.onLayout(layout(300)));
    act(() => latest?.onContentSizeChange(520));
    expect(latest?.overflow).toBe(220);
    expect(jumps()).toEqual([220]);
    act(() => latest?.onContentSizeChange(640));
    expect(latest?.overflow).toBe(340);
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

it.each([
  ['android', false],
  ['ios', true],
] as const)(
  '%s (C++ Animated backend %s): the direction turning right to left after layout takes the resting step',
  (platform, readsFabricEvents) => {
    const os = jest.replaceProperty(Platform, 'OS', platform);
    const route = jest
      .spyOn(nativeAnimatedRoute, 'nativeAnimationsReadFabricEvents')
      .mockReturnValue(readsFabricEvents);
    const attach = jest
      .spyOn(Animated, 'attachNativeEvent')
      .mockImplementation(() => ({detach: () => undefined}));
    const timing = jest.spyOn(Animated, 'timing');
    const jumps = () =>
      timing.mock.calls
        .filter(([, config]) => (config as {duration?: unknown}).duration === 0)
        .map(([, config]) => Number((config as {toValue?: unknown}).toValue))
        .filter(toValue => toValue > 0);
    try {
      let tree!: ReactTestRenderer;
      act(() => {
        tree = create(<Strip isRTL={false} />);
      });
      act(() =>
        latest?.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 44}},
        } as Parameters<NonNullable<typeof latest>['onLayout']>[0]),
      );
      act(() => latest?.onContentSizeChange(520));
      expect(jumps()).toEqual([]);
      // The widths do not change; the strip's value takes its resting place from the left edge once.
      act(() => tree.update(<Strip isRTL />));
      expect(jumps()).toEqual([220]);
      act(() => tree.unmount());
    } finally {
      timing.mockRestore();
      attach.mockRestore();
      route.mockRestore();
      os.restore();
    }
  },
);

it('the resting step is taken once, as on main: a re-render, a StrictMode replay, a strip attached again and a second turn to right to left keep the value', () => {
  const os = jest.replaceProperty(Platform, 'OS', 'android');
  const route = jest
    .spyOn(nativeAnimatedRoute, 'nativeAnimationsReadFabricEvents')
    .mockReturnValue(false);
  const attach = jest
    .spyOn(Animated, 'attachNativeEvent')
    .mockImplementation(() => ({detach: () => undefined}));
  const timing = jest.spyOn(Animated, 'timing');
  const jumps = () =>
    timing.mock.calls
      .filter(([, config]) => (config as {duration?: unknown}).duration === 0)
      .map(([, config]) => Number((config as {toValue?: unknown}).toValue))
      .filter(toValue => toValue > 0);
  const strict = (isRTL: boolean) => (
    <React.StrictMode>
      <Strip isRTL={isRTL} />
    </React.StrictMode>
  );
  try {
    let tree!: ReactTestRenderer;
    act(() => {
      tree = create(strict(true));
    });
    act(() =>
      latest?.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 44}},
      } as Parameters<NonNullable<typeof latest>['onLayout']>[0]),
    );
    act(() => latest?.onContentSizeChange(520));
    expect(jumps()).toEqual([220]);
    // A re-render, and the same strip attached again in the same direction: no second step.
    act(() => tree.update(strict(true)));
    act(() => {
      latest?.ref(latestNode)();
      latest?.ref(latestNode);
    });
    expect(jumps()).toEqual([220]);
    // Another strip attached with the same overflow (start items removed and restored): no step, as on main.
    act(() => {
      latest?.ref({getNativeScrollRef: () => ({__nativeTag: 42})});
    });
    expect(jumps()).toEqual([220]);
    // Left to right reads the logical offset (no step); a second turn to right to left takes none either.
    act(() => tree.update(strict(false)));
    expect(jumps()).toEqual([220]);
    act(() => tree.update(strict(true)));
    expect(jumps()).toEqual([220]);
    act(() => tree.unmount());
  } finally {
    timing.mockRestore();
    attach.mockRestore();
    route.mockRestore();
    os.restore();
  }
});
