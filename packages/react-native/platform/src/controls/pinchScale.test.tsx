// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * PinchScaleView (AstryxPinchScaleView revision 1): `values` {scale, focalX, focalY} are driven by the view's
 * `onPinchFrame` through Animated's native driver (no move reaches JavaScript), the view asks for frames only when a value
 * is given, each driven value keeps a consumer of the view's own for its life, the begin and end events reach the caller
 * as one object each (end: `isCancelled` from the host's `cancelled`), `isEnabled` reaches the host, and where the view is
 * absent the children render in a plain View with one development warning when the pinch was asked for. Render-model
 * facts on React Native's Animated with its native module mocked (the preset's); the native views are not run here.
 */
import React from 'react';
import {Animated, Platform, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {PINCH_SCALE_KEEP_ALIVE_TEST_ID} from './NativePinchScale';
import {isPinchScaleViewAvailable, PinchScaleView} from './index';
import {
  recordedWarnings,
  resetPlatformForTesting,
  resetWarnings,
  setViewRegisteredForTesting,
} from '../testing/index';
import {setNativeForTesting} from '../nativeHandles';

// The test renderer's host nodes carry no native tag; hand the frame event's attach one (the native module is the
// preset's mock, so nothing is sent anywhere).
jest.mock('react-native/Libraries/ReactNative/RendererProxy', () => ({
  ...jest.requireActual('react-native/Libraries/ReactNative/RendererProxy'),
  findNodeHandle: () => 7,
}));

type Internal = Animated.Value & {__isNative: boolean; hasListeners(): boolean};

const PINCH = 'AstryxPinchScaleView';
const registerView = (registered: boolean) => {
  setNativeForTesting({PinchScaleView: PINCH as never});
  setViewRegisteredForTesting(PINCH, registered);
};
const hostOf = (tree: renderer.ReactTestRenderer) =>
  tree.root.findAll(node => String(node.type) === PINCH)[0];

afterEach(() => {
  jest.clearAllMocks();
  resetPlatformForTesting();
  resetWarnings();
});

describe('PinchScaleView (native)', () => {
  it('maps onPinchFrame into each given value with the native driver and asks the view for frames', () => {
    registerView(true);
    expect(isPinchScaleViewAvailable()).toBe(true);
    const attach = jest.spyOn(Animated, 'attachNativeEvent');
    const scale = new Animated.Value(1) as Internal;
    const focalX = new Animated.Value(0) as Internal;
    const focalY = new Animated.Value(0) as Internal;
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <PinchScaleView values={{scale, focalX, focalY}} style={{flex: 1}}>
          <Text>grid</Text>
        </PinchScaleView>,
        {createNodeMock: () => ({})},
      );
    });
    const host = hostOf(tree)!;
    expect(host.props.framesEnabled).toBe(true);
    expect(host.props.pinchEnabled).toBe(true);
    expect(host.props.contentScaleEnabled).toBe(true);
    expect(host.props.contentResetToken).toBe(0);
    expect(host.props.style).toEqual({flex: 1});
    // Attached natively on the host (no Animated.event prop): the values became native with no JavaScript listener.
    for (const value of [scale, focalX, focalY]) {
      expect(value.__isNative).toBe(true);
      expect(value.hasListeners()).toBe(false);
    }
    expect(host.props.onPinchFrame).toBeUndefined();
    expect(attach).toHaveBeenCalledTimes(1);
    expect(attach.mock.calls[0]![1]).toBe('onPinchFrame');
    expect(attach.mock.calls[0]![2]).toEqual([
      {nativeEvent: {scale, focalX, focalY}},
    ]);
    // One hidden consumer keeps the driven values attached.
    expect(
      tree.root.findAll(
        node =>
          node.props.testID === PINCH_SCALE_KEEP_ALIVE_TEST_ID &&
          typeof node.type !== 'string',
      ).length,
    ).toBeGreaterThan(0);
    act(() => tree.unmount());
    attach.mockRestore();
  });

  it('asks for no frames and adds no consumer view without values', () => {
    registerView(true);
    const attach = jest.spyOn(Animated, 'attachNativeEvent');
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <PinchScaleView isEnabled={false} isContentScaled={false} />,
        {createNodeMock: () => ({})},
      );
    });
    const host = hostOf(tree)!;
    expect(host.props.contentScaleEnabled).toBe(false);
    expect(host.props.framesEnabled).toBe(false);
    expect(host.props.pinchEnabled).toBe(false);
    expect(attach).not.toHaveBeenCalled();
    expect(
      tree.root.findAll(
        node => node.props.testID === PINCH_SCALE_KEEP_ALIVE_TEST_ID,
      ).length,
    ).toBe(0);
    act(() => tree.unmount());
    attach.mockRestore();
  });

  it('moves the reset token on in the same commit as what onPinchEnd sets', () => {
    registerView(true);
    function Grid(): React.JSX.Element {
      const [columns, setColumns] = React.useState(5);
      return (
        <PinchScaleView onPinchEnd={() => setColumns(3)}>
          <Text testID="columns">{columns}</Text>
        </PinchScaleView>
      );
    }
    let commits = 0;
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <React.Profiler id="grid" onRender={() => (commits += 1)}>
          <Grid />
        </React.Profiler>,
        {createNodeMock: () => ({})},
      );
    });
    commits = 0;
    act(() =>
      hostOf(tree)!.props.onPinchEnd({
        nativeEvent: {
          scale: 1.4,
          focalX: 0,
          focalY: 0,
          velocity: 1,
          cancelled: false,
        },
      }),
    );
    // One commit carries both the caller's new layout and the token that resets the held scale.
    expect(commits).toBe(1);
    expect(hostOf(tree)!.props.contentResetToken).toBe(1);
    expect(tree.root.findByProps({testID: 'columns'}).props.children).toBe(3);
    act(() => tree.unmount());
  });

  it('turns the begin and end events into one object each', () => {
    registerView(true);
    const onPinchBegin = jest.fn();
    const onPinchEnd = jest.fn();
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <PinchScaleView onPinchBegin={onPinchBegin} onPinchEnd={onPinchEnd} />,
        {createNodeMock: () => ({})},
      );
    });
    const host = hostOf(tree)!;
    act(() =>
      host.props.onPinchBegin({nativeEvent: {focalX: 120, focalY: 300}}),
    );
    act(() =>
      host.props.onPinchEnd({
        nativeEvent: {
          scale: 1.6,
          focalX: 130,
          focalY: 310,
          velocity: 2.4,
          cancelled: false,
        },
      }),
    );
    act(() =>
      host.props.onPinchEnd({
        nativeEvent: {
          scale: 0.8,
          focalX: 0,
          focalY: 0,
          velocity: 0,
          cancelled: true,
        },
      }),
    );
    expect(onPinchBegin).toHaveBeenCalledWith({focalX: 120, focalY: 300});
    expect(onPinchEnd.mock.calls).toEqual([
      [
        {
          scale: 1.6,
          focalX: 130,
          focalY: 310,
          velocity: 2.4,
          isCancelled: false,
        },
      ],
      [{scale: 0.8, focalX: 0, focalY: 0, velocity: 0, isCancelled: true}],
    ]);
    act(() => tree.unmount());
  });
});

describe('PinchScaleView (absent)', () => {
  it('renders the children in a plain View and warns once on a device when the pinch was asked for', () => {
    registerView(false);
    expect(isPinchScaleViewAvailable()).toBe(false);
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const os = Platform.OS;
    Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
    try {
      const scale = new Animated.Value(1);
      let tree!: renderer.ReactTestRenderer;
      act(() => {
        tree = renderer.create(
          <PinchScaleView
            values={{scale}}
            testID="grid"
            accessibilityActions={[{name: 'increment'}]}>
            <Text>grid</Text>
          </PinchScaleView>,
        );
      });
      expect(hostOf(tree)).toBeUndefined();
      const plain = tree.root.findByProps({testID: 'grid'});
      expect(plain.props.accessibilityActions).toEqual([{name: 'increment'}]);
      act(() => tree.update(<PinchScaleView values={{scale}} testID="grid" />));
      const warnings = recordedWarnings().filter(
        w => w.key === 'absent:AstryxPinchScaleView',
      );
      expect(warnings).toHaveLength(1);
      expect(warnings[0]!.message).toContain('the pinch does nothing');
      expect(warn).toHaveBeenCalledTimes(1);
      act(() => tree.unmount());
    } finally {
      Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
      warn.mockRestore();
    }
  });

  it('says nothing when no pinch was asked for', () => {
    registerView(false);
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<PinchScaleView testID="plain" />);
    });
    expect(
      recordedWarnings().filter(w => w.key === 'absent:AstryxPinchScaleView'),
    ).toHaveLength(0);
    act(() => tree.unmount());
  });
});
