// Copyright (c) Meta Platforms, Inc. and affiliates.

// flushNativeAnimatedOps starts one zero-length native animation on a value it keeps (the boundary at which React
// Native sends its queued native-animated operations); the flush itself needs a device.
import {Animated} from 'react-native';
import {flushNativeAnimatedOps} from './nativeAnimatedFlush';

test('starts a zero-length native-driver animation on one kept value', () => {
  const start = jest.fn();
  const timing = jest
    .spyOn(Animated, 'timing')
    .mockImplementation(
      () => ({start}) as unknown as Animated.CompositeAnimation,
    );
  flushNativeAnimatedOps();
  flushNativeAnimatedOps();
  expect(timing).toHaveBeenCalledTimes(2);
  expect(timing.mock.calls[0]![1]).toEqual({
    toValue: 0,
    duration: 0,
    useNativeDriver: true,
    isInteraction: false,
  });
  expect(timing.mock.calls[0]![0]).toBe(timing.mock.calls[1]![0]);
  expect(start).toHaveBeenCalledTimes(2);
  timing.mockRestore();
});
