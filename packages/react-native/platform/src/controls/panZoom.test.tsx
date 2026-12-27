// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The pan and zoom surface's JavaScript side (controls/NativePanZoom.tsx): availability, the host props, the camera
 * events (one object each), the handle (animateTo → the native command and a promise settled by that id's one end
 * event; setCamera; getCamera), the accessible surface's zoom actions, and the absent-view fake camera. The native views
 * are not run here (their hosted XCTest and the cloud XCUITest cover them).
 */
import React from 'react';
import {Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {PanZoomCameraChangeEvent, PanZoomViewHandle} from '../index';
import {clampPanZoomCamera} from './NativePanZoom';
import {isPanZoomViewAvailable, PanZoomView} from './index';
import {
  resetPlatformForTesting,
  setViewRegisteredForTesting,
} from '../testing/index';
import {setNativeForTesting} from '../nativeHandles';

const PAN_ZOOM = 'AstryxPanZoomView';
const commands = {animateTo: jest.fn(), setCamera: jest.fn()};
const registerView = (registered: boolean) => {
  setNativeForTesting({
    PanZoomView: PAN_ZOOM as never,
    PanZoomViewCommands: commands,
  });
  setViewRegisteredForTesting(PAN_ZOOM, registered);
};

afterEach(() => {
  jest.clearAllMocks();
  resetPlatformForTesting();
});

describe('PanZoomView (native)', () => {
  it('is available only where its view is registered', () => {
    registerView(false);
    expect(isPanZoomViewAvailable()).toBe(false);
    registerView(true);
    expect(isPanZoomViewAvailable()).toBe(true);
  });

  it('hands AstryxPanZoomView its props and maps the camera events', () => {
    registerView(true);
    const onCameraChange = jest.fn();
    const onCameraAnimationEnd = jest.fn();
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <PanZoomView
          contentSize={{width: 2400, height: 1600}}
          minScale={0.5}
          maxScale={6}
          initialCamera={{x: 100, y: 200, scale: 2}}
          doubleTapScale={3}
          decelerationRate="fast"
          cameraChangeInterval={250}
          isReduceMotion
          onCameraChange={onCameraChange}
          onCameraAnimationEnd={onCameraAnimationEnd}
          testID="map">
          <Text>world</Text>
        </PanZoomView>,
        {createNodeMock: () => ({})},
      );
    });
    const host = tree.root.findAll(node => String(node.type) === PAN_ZOOM)[0]!;
    expect(host.props).toMatchObject({
      contentWidth: 2400,
      contentHeight: 1600,
      minScale: 0.5,
      maxScale: 6,
      initialX: 100,
      initialY: 200,
      initialScale: 2,
      doubleTapScale: 3,
      decelerationRate: 'fast',
      cameraChangeInterval: 250,
      reduceMotion: true,
      panZoomEnabled: true,
      testID: 'map',
    });
    // A container by default: no role, no single element.
    expect(host.props.accessible).toBeUndefined();
    expect(host.props.accessibilityRole).toBeUndefined();
    act(() =>
      host.props.onCameraChange({
        nativeEvent: {x: 1, y: 2, scale: 3, settled: true, reason: 'gesture'},
      }),
    );
    expect(onCameraChange).toHaveBeenCalledWith({
      x: 1,
      y: 2,
      scale: 3,
      isSettled: true,
      reason: 'gesture',
    });
    act(() =>
      host.props.onCameraAnimationEnd({nativeEvent: {id: 42, finished: false}}),
    );
    expect(onCameraAnimationEnd).toHaveBeenCalledWith({
      id: 42,
      isFinished: false,
    });
  });

  it('runs animateTo natively and resolves on that id’s one end event', async () => {
    registerView(true);
    const handle = React.createRef<PanZoomViewHandle>();
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <PanZoomView
          ref={handle}
          contentSize={{width: 1000, height: 1000}}
          maxScale={4}
        />,
        {createNodeMock: () => ({})},
      );
    });
    const host = tree.root.findAll(node => String(node.type) === PAN_ZOOM)[0]!;
    expect(handle.current!.getCamera()).toEqual({x: 500, y: 500, scale: 1});
    const first = handle.current!.animateTo({
      x: 548,
      y: 500,
      scale: 9,
      durationMs: 1000,
      easing: 'easeInOut',
    });
    expect(commands.animateTo).toHaveBeenCalledWith(
      expect.anything(),
      expect.any(Number),
      548,
      500,
      4,
      1000,
      'easeInOut',
    );
    const firstId = commands.animateTo.mock.calls[0]![1] as number;
    const second = handle.current!.animateTo({x: 400, y: 400, scale: 1});
    const secondId = commands.animateTo.mock.calls[1]![1] as number;
    expect(commands.animateTo.mock.calls[1]).toEqual([
      expect.anything(),
      secondId,
      400,
      400,
      1,
      300,
      'easeInOut',
    ]);
    // The native view ends the first (interrupted) and then the second.
    act(() =>
      host.props.onCameraAnimationEnd({
        nativeEvent: {id: firstId, finished: false},
      }),
    );
    act(() =>
      host.props.onCameraAnimationEnd({
        nativeEvent: {id: secondId, finished: true},
      }),
    );
    act(() =>
      host.props.onCameraAnimationEnd({
        nativeEvent: {id: secondId, finished: true},
      }),
    ); // a duplicate is ignored
    await expect(first).resolves.toEqual({isFinished: false});
    await expect(second).resolves.toEqual({isFinished: true});
    handle.current!.setCamera({x: 10, y: 20, scale: 0.1});
    expect(commands.setCamera).toHaveBeenCalledWith(
      expect.anything(),
      10,
      20,
      1,
    );
    act(() =>
      host.props.onCameraChange({
        nativeEvent: {x: 10, y: 20, scale: 1, settled: true, reason: 'set'},
      }),
    );
    expect(handle.current!.getCamera()).toEqual({x: 10, y: 20, scale: 1});
  });

  it('an unmount ends a pending animateTo unfinished', async () => {
    registerView(true);
    const handle = React.createRef<PanZoomViewHandle>();
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <PanZoomView ref={handle} contentSize={{width: 1000, height: 1000}} />,
        {createNodeMock: () => ({})},
      );
    });
    const pending = handle.current!.animateTo({x: 0, y: 0, scale: 1});
    act(() => tree.unmount());
    await expect(pending).resolves.toEqual({isFinished: false});
  });

  it('an accessible surface is one adjustable element whose increment and decrement zoom', async () => {
    registerView(true);
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <PanZoomView
          accessible
          accessibilityLabel="Map"
          contentSize={{width: 1000, height: 1000}}
          doubleTapScale={2}
        />,
        {createNodeMock: () => ({})},
      );
    });
    const host = tree.root.findAll(node => String(node.type) === PAN_ZOOM)[0]!;
    expect(host.props).toMatchObject({
      accessible: true,
      accessibilityRole: 'adjustable',
      accessibilityLabel: 'Map',
    });
    expect(
      host.props.accessibilityActions.map((a: {name: string}) => a.name),
    ).toEqual(['increment', 'decrement']);
    expect(host.props.accessibilityValue.text).toMatch(/100/);
    act(() =>
      host.props.onAccessibilityAction({
        nativeEvent: {actionName: 'increment'},
      }),
    );
    expect(commands.animateTo).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.any(Number),
      500,
      500,
      2,
      300,
      'easeInOut',
    );
    // The settled camera becomes the value.
    act(() =>
      host.props.onCameraChange({
        nativeEvent: {
          x: 500,
          y: 500,
          scale: 2,
          settled: true,
          reason: 'animation',
        },
      }),
    );
    expect(
      tree.root.findAll(node => String(node.type) === PAN_ZOOM)[0]!.props
        .accessibilityValue.text,
    ).toMatch(/200/);
  });

  it('merges the caller’s accessibility actions with the zoom actions', () => {
    registerView(true);
    const onAction = jest.fn();
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <PanZoomView
          accessible
          contentSize={{width: 1000, height: 1000}}
          accessibilityActions={[{name: 'activate', label: 'Open'}]}
          onAccessibilityAction={onAction}
        />,
        {createNodeMock: () => ({})},
      );
    });
    const host = tree.root.findAll(node => String(node.type) === PAN_ZOOM)[0]!;
    expect(
      host.props.accessibilityActions.map((a: {name: string}) => a.name),
    ).toEqual(['increment', 'decrement', 'activate']);
    act(() =>
      host.props.onAccessibilityAction({
        nativeEvent: {actionName: 'decrement'},
      }),
    );
    expect(commands.animateTo).toHaveBeenCalledTimes(1);
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});

describe('PanZoomView (absent view: the fake camera)', () => {
  it('renders the children and jumps the camera, reporting it settled and resolving finished', async () => {
    registerView(false);
    const handle = React.createRef<PanZoomViewHandle>();
    const changes: PanZoomCameraChangeEvent[] = [];
    const ends = jest.fn();
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <PanZoomView
          ref={handle}
          contentSize={{width: 2000, height: 1000}}
          maxScale={3}
          onCameraChange={event => changes.push(event)}
          onCameraAnimationEnd={ends}>
          <Text>world</Text>
        </PanZoomView>,
      );
    });
    expect(tree.root.findAllByType(Text)).toHaveLength(1);
    expect(
      tree.root.findAll(node => String(node.type) === PAN_ZOOM),
    ).toHaveLength(0);
    let result!: {readonly isFinished: boolean};
    await act(async () => {
      result = await handle.current!.animateTo({
        x: 1048,
        y: 500,
        scale: 5,
        durationMs: 1000,
      });
    });
    expect(result).toEqual({isFinished: true});
    expect(changes.at(-1)).toEqual({
      x: 1048,
      y: 500,
      scale: 3,
      isSettled: true,
      reason: 'animation',
    });
    expect(ends).toHaveBeenCalledTimes(1);
    expect(handle.current!.getCamera()).toEqual({x: 1048, y: 500, scale: 3});
    act(() => handle.current!.setCamera({x: 1, y: 2, scale: 1}));
    expect(changes.at(-1)).toMatchObject({x: 1, y: 2, scale: 1, reason: 'set'});
  });

  it('clamps a camera into the content like the native views', () => {
    expect(
      clampPanZoomCamera(
        {x: -10, y: 5000, scale: 9},
        {width: 2000, height: 2000},
        {width: 400, height: 800},
        0.5,
        4,
      ),
    ).toEqual({x: 50, y: 1900, scale: 4});
    // A content narrower than the viewport at that scale stays centred.
    expect(
      clampPanZoomCamera(
        {x: 0, y: 0, scale: 0.1},
        {width: 600, height: 1000},
        {width: 400, height: 800},
        0.5,
        4,
      ),
    ).toEqual({x: 300, y: 500, scale: 0.5});
  });
});

describe('PanZoomView onTap (revision 3)', () => {
  const render = (onTap?: jest.Mock) => {
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <PanZoomView
          contentSize={{width: 2000, height: 2000}}
          initialCamera={{x: 1000, y: 1000, scale: 2}}
          {...(onTap ? {onTap} : null)}
          testID="map">
          <Text>world</Text>
        </PanZoomView>,
        {createNodeMock: () => ({})},
      );
    });
    return tree;
  };

  // The fake's host View (the caller-facing PanZoomView element carries the same testID).
  const fakeSurface = (tree: renderer.ReactTestRenderer) =>
    tree.root.findAll(
      node => String(node.type) === 'View' && node.props.testID === 'map',
    )[0]!;

  it('forwards the native tap as one object when no child took the touch', () => {
    registerView(true);
    const onTap = jest.fn();
    const host = render(onTap).root.findAll(
      node => String(node.type) === PAN_ZOOM,
    )[0]!;
    expect(typeof host.props.onTap).toBe('function');
    // The touch reached the surface itself: the capture phase marks it taken, the surface's own bubbling claim frees it.
    expect(host.props.onStartShouldSetResponderCapture()).toBe(false);
    expect(host.props.onStartShouldSetResponder()).toBe(true);
    act(() =>
      host.props.onTap({
        nativeEvent: {x: 1010, y: 990, viewX: 220, viewY: 380},
      }),
    );
    expect(onTap).toHaveBeenCalledTimes(1);
    expect(onTap).toHaveBeenCalledWith({
      x: 1010,
      y: 990,
      viewX: 220,
      viewY: 380,
    });
  });

  it('drops the native tap when a child took the touch (a pressed pin)', () => {
    registerView(true);
    const onTap = jest.fn();
    const host = render(onTap).root.findAll(
      node => String(node.type) === PAN_ZOOM,
    )[0]!;
    // A child claimed it: the surface's bubbling claim is never asked.
    host.props.onStartShouldSetResponderCapture();
    act(() =>
      host.props.onTap({nativeEvent: {x: 1, y: 2, viewX: 3, viewY: 4}}),
    );
    expect(onTap).not.toHaveBeenCalled();
    // A later free touch is forwarded once; a repeat native event for the same touch is not.
    host.props.onStartShouldSetResponderCapture();
    host.props.onStartShouldSetResponder();
    act(() =>
      host.props.onTap({nativeEvent: {x: 1, y: 2, viewX: 3, viewY: 4}}),
    );
    act(() =>
      host.props.onTap({nativeEvent: {x: 1, y: 2, viewX: 3, viewY: 4}}),
    );
    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it('claims no touch and subscribes to no tap without onTap', () => {
    registerView(true);
    const host = render().root.findAll(
      node => String(node.type) === PAN_ZOOM,
    )[0]!;
    expect(host.props.onTap).toBeUndefined();
    expect(host.props.onStartShouldSetResponder).toBeUndefined();
    expect(host.props.onStartShouldSetResponderCapture).toBeUndefined();
  });

  it('the fake sends a tap at once for a press released on the surface, mapped through the camera', () => {
    registerView(false);
    const onTap = jest.fn();
    const surface = fakeSurface(render(onTap));
    act(() =>
      surface.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 400, height: 800}},
      }),
    );
    expect(surface.props.onStartShouldSetResponder()).toBe(true);
    act(() =>
      surface.props.onResponderRelease({
        nativeEvent: {locationX: 300, locationY: 300},
      }),
    );
    // The viewport's centre (200, 400) is the camera (1000, 1000) at scale 2.
    expect(onTap).toHaveBeenCalledWith({
      x: 1050,
      y: 950,
      viewX: 300,
      viewY: 300,
    });
  });

  it('the fake claims no touch without onTap', () => {
    registerView(false);
    const surface = fakeSurface(render());
    expect(surface.props.onStartShouldSetResponder).toBeUndefined();
  });
});
