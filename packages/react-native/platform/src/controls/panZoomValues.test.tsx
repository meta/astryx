// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * PanZoomView's per-frame camera feed (AstryxPanZoomView revision 2): `values` {scale, x, y} are driven by the view's
 * `onCameraFrame` through Animated's native driver (no frame reaches JavaScript), the view asks for frames only when a
 * value is given, the driven values stay attached to a consumer of the view's own for its whole life (React Native drops
 * a native value's node when its last consumer detaches, so an event attached once would drive a dropped node after the
 * caller's consumer remounts), and the absent-view fake sets the values on each jump (one frame). Render-model facts on
 * React Native's Animated with its native module mocked (the preset's); the native views are not run here.
 */
import React from 'react';
import {Animated, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {PanZoomViewHandle} from '../index';
import {
  PAN_ZOOM_CONTENT_TEST_ID,
  PAN_ZOOM_KEEP_ALIVE_TEST_ID,
} from './NativePanZoom';
import {PanZoomView} from './index';
import {
  resetPlatformForTesting,
  setViewRegisteredForTesting,
} from '../testing/index';
import {setNativeForTesting} from '../nativeHandles';

// The test renderer's host nodes carry no native tag; hand the frame event's attach one (the native module is the
// preset's mock, so nothing is sent anywhere).
jest.mock('react-native/Libraries/ReactNative/RendererProxy', () => ({
  ...jest.requireActual('react-native/Libraries/ReactNative/RendererProxy'),
  findNodeHandle: () => 7,
}));

type Internal = Animated.Value & {
  __isNative: boolean;
  __getNativeTag(): number;
  __getChildren(): ReadonlyArray<unknown>;
  __getValue(): number;
  hasListeners(): boolean;
};

const PAN_ZOOM = 'AstryxPanZoomView';
const commands = {animateTo: jest.fn(), setCamera: jest.fn()};
const registerView = (registered: boolean) => {
  setNativeForTesting({
    PanZoomView: PAN_ZOOM as never,
    PanZoomViewCommands: commands,
  });
  setViewRegisteredForTesting(PAN_ZOOM, registered);
};
const hostOf = (tree: renderer.ReactTestRenderer) =>
  tree.root.findAll(node => String(node.type) === PAN_ZOOM)[0]!;

afterEach(() => {
  jest.clearAllMocks();
  resetPlatformForTesting();
});

describe('PanZoomView values (native)', () => {
  it('maps onCameraFrame into each given value with the native driver and asks the view for frames', () => {
    registerView(true);
    const attach = jest.spyOn(Animated, 'attachNativeEvent');
    const scale = new Animated.Value(1) as Internal;
    const x = new Animated.Value(0) as Internal;
    const y = new Animated.Value(0) as Internal;
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <PanZoomView
          contentSize={{width: 2000, height: 1000}}
          values={{scale, x, y}}
        />,
        {createNodeMock: () => ({})},
      );
    });
    const host = hostOf(tree);
    expect(host.props.cameraFramesEnabled).toBe(true);
    // Attached natively on the host (no Animated.event prop): the values became native and carry no JavaScript listener,
    // so the native driver sends none of their frames to JavaScript.
    for (const value of [scale, x, y]) {
      expect(value.__isNative).toBe(true);
      expect(value.hasListeners()).toBe(false);
    }
    expect(host.props.onCameraFrame).toBeUndefined();
    expect(attach).toHaveBeenCalledTimes(1);
    expect(attach.mock.calls[0]![1]).toBe('onCameraFrame');
    expect(attach.mock.calls[0]![2]).toEqual([{nativeEvent: {scale, x, y}}]);
    // The values start at the initial camera (the content's centre at scale 1 here).
    expect(scale.__getValue()).toBe(1);
    expect(x.__getValue()).toBe(1000);
    expect(y.__getValue()).toBe(500);
    act(() => tree.unmount());
    attach.mockRestore();
  });

  it('maps only the given values; with none, it asks for no frames and adds no consumer view', () => {
    registerView(true);
    const attach = jest.spyOn(Animated, 'attachNativeEvent');
    const scale = new Animated.Value(1) as Internal;
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <PanZoomView
          contentSize={{width: 1000, height: 1000}}
          initialCamera={{x: 100, y: 200, scale: 2}}
          values={{scale}}
        />,
        {createNodeMock: () => ({})},
      );
    });
    expect(hostOf(tree).props.cameraFramesEnabled).toBe(true);
    expect(scale.__isNative).toBe(true);
    expect(scale.__getValue()).toBe(2);
    expect(attach).toHaveBeenCalledTimes(1);
    expect(
      Object.keys(
        (
          attach.mock.calls[0]![2] as Array<{
            nativeEvent: Record<string, unknown>;
          }>
        )[0]!.nativeEvent,
      ),
    ).toEqual(['scale']);
    act(() => tree.unmount());
    attach.mockClear();
    act(() => {
      tree = renderer.create(
        <PanZoomView contentSize={{width: 1000, height: 1000}}>
          <Text>world</Text>
        </PanZoomView>,
        {createNodeMock: () => ({})},
      );
    });
    expect(hostOf(tree).props.cameraFramesEnabled).toBe(false);
    expect(hostOf(tree).props.onCameraFrame).toBeUndefined();
    expect(attach).not.toHaveBeenCalled();
    attach.mockRestore();
    expect(
      tree.root.findAll(
        node => node.props.testID === PAN_ZOOM_KEEP_ALIVE_TEST_ID,
      ),
    ).toHaveLength(0);
    act(() => tree.unmount());
  });

  it("keeps each driven value's native node while the caller's only consumer unmounts and mounts again", async () => {
    registerView(true);
    const scale = new Animated.Value(1) as Internal;
    const inverse = Animated.divide(1, scale);
    function Map({isLabelShown}: {isLabelShown: boolean}): React.JSX.Element {
      return (
        <PanZoomView contentSize={{width: 2000, height: 2000}} values={{scale}}>
          {isLabelShown ? (
            <Animated.View
              testID="label"
              style={{transform: [{scale: inverse}]}}
            />
          ) : null}
        </PanZoomView>
      );
    }
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<Map isLabelShown />, {
        createNodeMock: () => ({}),
      });
    });
    expect(scale.__isNative).toBe(true);
    const tag = scale.__getNativeTag();
    // The label goes away: without the view's own consumer its unmount would drop the value's node.
    // React Native detaches an unmounted component's Animated nodes in a microtask: the async act flushes it.
    await act(async () => tree.update(<Map isLabelShown={false} />));
    expect(scale.__getChildren().length).toBeGreaterThan(0);
    expect(scale.__getNativeTag()).toBe(tag);
    await act(async () => tree.update(<Map isLabelShown />));
    expect(scale.__getNativeTag()).toBe(tag);
    await act(async () => tree.unmount());
  });

  it('the keep-alive view is hidden, untouchable and out of the layout, one consumer per given value', () => {
    registerView(true);
    const scale = new Animated.Value(1) as Internal;
    const x = new Animated.Value(0) as Internal;
    const y = new Animated.Value(0) as Internal;
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <PanZoomView
          contentSize={{width: 1000, height: 1000}}
          values={{scale, x, y}}
        />,
        {createNodeMock: () => ({})},
      );
    });
    const keep = tree.root.findAll(
      node =>
        node.props.testID === PAN_ZOOM_KEEP_ALIVE_TEST_ID &&
        typeof node.type === 'string',
    );
    expect(keep).toHaveLength(1);
    const props = keep[0]!.props;
    expect(props.accessibilityElementsHidden).toBe(true);
    expect(props.importantForAccessibility).toBe('no-hide-descendants');
    const style = Object.assign(
      {},
      ...[props.style].flat(Infinity).filter(Boolean),
    );
    expect(style).toMatchObject({
      position: 'absolute',
      width: 0,
      height: 0,
      opacity: 0,
      pointerEvents: 'none',
    });
    for (const value of [scale, x, y]) {
      expect(value.__getChildren().length).toBeGreaterThan(0);
    }
    act(() => tree.unmount());
  });
});

describe('PanZoomView content view (native)', () => {
  it('hands the surface one never-flattened content view at the content size, so a child keeps its own transform', () => {
    registerView(true);
    const scale = new Animated.Value(1);
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <PanZoomView contentSize={{width: 2000, height: 1500}} values={{scale}}>
          {/* A layout-only wrapper of the caller's (Fabric flattens it) holding a counter-scaled label. */}
          <Animated.View
            testID="label"
            style={{transform: [{scale: Animated.divide(1, scale)}]}}
          />
        </PanZoomView>,
        {createNodeMock: () => ({})},
      );
    });
    const content = tree.root.findAll(
      node =>
        node.props.testID === PAN_ZOOM_CONTENT_TEST_ID &&
        typeof node.type === 'string',
    );
    expect(content).toHaveLength(1);
    expect(content[0]!.props.collapsable).toBe(false);
    expect(content[0]!.props.pointerEvents).toBe('box-none');
    expect(
      Object.assign(
        {},
        ...[content[0]!.props.style].flat(Infinity).filter(Boolean),
      ),
    ).toMatchObject({width: 2000, height: 1500});
    // The label is inside the content view, not a direct child of the surface.
    expect(
      content[0]!.findAll(
        node => node.props.testID === 'label' && typeof node.type === 'string',
      ),
    ).toHaveLength(1);
    act(() => tree.unmount());
  });
});

describe('PanZoomView values (absent view: the fake camera)', () => {
  it('sets the values on each jump (one frame), clamped like the camera', async () => {
    registerView(false);
    const scale = new Animated.Value(1) as Internal;
    const x = new Animated.Value(0) as Internal;
    const y = new Animated.Value(0) as Internal;
    const handle = React.createRef<PanZoomViewHandle>();
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <PanZoomView
          ref={handle}
          contentSize={{width: 2000, height: 1000}}
          maxScale={3}
          values={{scale, x, y}}
        />,
      );
    });
    expect([scale.__getValue(), x.__getValue(), y.__getValue()]).toEqual([
      1, 1000, 500,
    ]);
    await act(async () => {
      await handle.current!.animateTo({x: 1048, y: 500, scale: 5});
    });
    expect([scale.__getValue(), x.__getValue(), y.__getValue()]).toEqual([
      3, 1048, 500,
    ]);
    act(() => handle.current!.setCamera({x: 10, y: 20, scale: 2}));
    expect([scale.__getValue(), x.__getValue(), y.__getValue()]).toEqual([
      2, 10, 20,
    ]);
    act(() => tree.unmount());
  });
});
