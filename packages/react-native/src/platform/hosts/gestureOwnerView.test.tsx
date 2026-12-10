// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The bridge's JS side: GestureOwnerView falls back to a plain View when the native component is not registered
 * (Jest, web, Android, an app without the pod) and maps `owns` onto the native props when it is; the provider hands
 * the library this component. Render-model facts; the native behaviour is simulator evidence in the write-up.
 */
import React from 'react';
import {Platform, UIManager, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {
  isGestureOwnerAvailable,
  isGestureRootAvailable,
} from '../../../platform/src/index';
import type {GestureOwnerViewProps} from '../../../platform/src/index';
import {Slider} from '../../Slider/Slider';
import {
  GestureOwnerViewProvider,
  useOwnerViewComponent,
} from '../gestureOwnerView';
import {NativeGestureOwnerProvider} from './NativeGestureOwnerProvider';
import {
  GESTURE_OWNER_VIEW_NAME as NATIVE_COMPONENT_NAME,
  GESTURE_ROOT_VIEW_NAME as ROOT_COMPONENT_NAME,
  GestureOwnerView,
  resetPlatformRegistryForTesting,
} from '../../../platform/src/testing/index';

const mounted: renderer.ReactTestRenderer[] = [];
function mount(node: React.ReactElement) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(node);
  });
  mounted.push(tree);
  return tree;
}
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  jest.restoreAllMocks();
  resetPlatformRegistryForTesting();
});

const hosts = (tree: renderer.ReactTestRenderer, type: string) =>
  tree.root.findAll(node => String(node.type) === type);
function registerNative() {
  jest
    .spyOn(UIManager, 'hasViewManagerConfig')
    .mockImplementation(name => name === NATIVE_COMPONENT_NAME);
  resetPlatformRegistryForTesting();
}

describe('GestureOwnerView', () => {
  it('falls back to a plain View when the native component is not registered (Jest)', () => {
    expect(isGestureOwnerAvailable()).toBe(false);
    const tree = mount(
      <GestureOwnerView testID="frame" owns={{right: true}} style={{flex: 1}}>
        <View testID="child" />
      </GestureOwnerView>,
    );
    expect(hosts(tree, NATIVE_COMPONENT_NAME)).toHaveLength(0);
    const frame = tree.root.find(
      node => String(node.type) === 'View' && node.props.testID === 'frame',
    );
    expect(frame.props.owns).toBeUndefined();
    expect(frame.props.ownsRight).toBeUndefined();
    expect(frame.props.style).toEqual({flex: 1});
    expect(
      frame.findAll(node => node.props.testID === 'child').length,
    ).toBeGreaterThan(0);
  });

  it('renders the native view on Android too when registered (the native primitives and scroll views leave it its drags)', () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    registerNative();
    expect(isGestureOwnerAvailable()).toBe(true);
    const tree = mount(
      <GestureOwnerView testID="frame" owns={{up: true, down: true}} />,
    );
    const [native] = hosts(tree, NATIVE_COMPONENT_NAME);
    expect(native?.props).toMatchObject({
      testID: 'frame',
      ownsLeft: false,
      ownsRight: false,
      ownsUp: true,
      ownsDown: true,
      releasesScroll: false,
    });
  });

  it('falls back on the web even when something answers for the name', () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    registerNative();
    expect(isGestureOwnerAvailable()).toBe(false);
  });

  it('renders the native view with owns mapped to props on iOS when registered', () => {
    registerNative();
    expect(isGestureOwnerAvailable()).toBe(true);
    const tree = mount(
      <GestureOwnerView
        testID="frame"
        owns={{left: true, down: true}}
        releasesScroll
      />,
    );
    const [native] = hosts(tree, NATIVE_COMPONENT_NAME);
    expect(native?.props).toMatchObject({
      testID: 'frame',
      ownsLeft: true,
      ownsRight: false,
      ownsUp: false,
      ownsDown: true,
      releasesScroll: true,
    });
    expect(native?.props.strategy).toBeUndefined();
  });

  it('forwards the ref in the fallback', () => {
    const ref = React.createRef<React.ComponentRef<typeof View>>();
    mount(<GestureOwnerView ref={ref} owns={{}} />);
    expect(ref.current).not.toBeNull();
  });
});

describe('NativeGestureOwnerProvider', () => {
  it('hands the library GestureOwnerView as its touch frame', () => {
    let seen: unknown = null;
    function Probe() {
      seen = useOwnerViewComponent();
      return null;
    }
    mount(
      <NativeGestureOwnerProvider>
        <Probe />
      </NativeGestureOwnerProvider>,
    );
    expect(seen).toBe(GestureOwnerView);
  });

  it('a library Slider inside it renders the native frame owning both directions; the retired strategy is never sent (the deprecated provider prop is ignored)', () => {
    registerNative();
    const tree = mount(
      <NativeGestureOwnerProvider>
        <Slider
          id="s"
          label="Volume"
          value={40}
          min={0}
          max={100}
          onChange={() => undefined}
        />
      </NativeGestureOwnerProvider>,
    );
    const [native] = hosts(tree, NATIVE_COMPONENT_NAME);
    expect(native?.props).toMatchObject({
      ownsLeft: true,
      ownsRight: true,
      ownsUp: false,
      ownsDown: false,
      accessibilityRole: 'adjustable',
    });
    expect(native?.props.strategy).toBeUndefined();
    const switched = mount(
      <NativeGestureOwnerProvider strategy="requireToFail">
        <Slider
          id="s"
          label="Volume"
          value={40}
          min={0}
          max={100}
          onChange={() => undefined}
        />
      </NativeGestureOwnerProvider>,
    );
    expect(
      hosts(switched, NATIVE_COMPONENT_NAME)[0]?.props.strategy,
    ).toBeUndefined();
  });

  it('the deprecated unstable_gestureOwnerStrategy on the view is ignored too', () => {
    registerNative();
    const ProbeOwner = (props: GestureOwnerViewProps) => (
      <GestureOwnerView
        {...props}
        unstable_gestureOwnerStrategy="requireToFail"
      />
    );
    const tree = mount(
      <GestureOwnerViewProvider component={ProbeOwner}>
        <Slider
          id="s"
          label="Volume"
          value={40}
          min={0}
          max={100}
          onChange={() => undefined}
        />
      </GestureOwnerViewProvider>,
    );
    expect(
      hosts(tree, NATIVE_COMPONENT_NAME)[0]?.props.strategy,
    ).toBeUndefined();
  });

  it('sends a declared backGesture to the native frame, and nothing when undeclared', () => {
    registerNative();
    const declared = mount(
      <GestureOwnerView owns={{}} backGesture="never">
        <Slider
          id="s"
          label="Volume"
          value={40}
          min={0}
          max={100}
          onChange={() => undefined}
        />
      </GestureOwnerView>,
    );
    expect(hosts(declared, NATIVE_COMPONENT_NAME)[0]?.props.backGesture).toBe(
      'never',
    );
    const plain = mount(<GestureOwnerView owns={{left: true}} />);
    expect(
      hosts(plain, NATIVE_COMPONENT_NAME)[0]?.props.backGesture,
    ).toBeUndefined();
  });
});

describe('the gesture root (M1: a system menu’s dismiss tap fired the row under it on iOS)', () => {
  function registerBoth() {
    jest
      .spyOn(UIManager, 'hasViewManagerConfig')
      .mockImplementation(
        name => name === NATIVE_COMPONENT_NAME || name === ROOT_COMPONENT_NAME,
      );
    resetPlatformRegistryForTesting();
    resetPlatformRegistryForTesting();
  }

  it('iOS with the pod: the provider puts the native root around the app, filling it', () => {
    registerBoth();
    expect(isGestureRootAvailable()).toBe(true);
    const tree = mount(
      <NativeGestureOwnerProvider>
        <View testID="app" />
      </NativeGestureOwnerProvider>,
    );
    const [root] = hosts(tree, ROOT_COMPONENT_NAME);
    expect(root?.props).toMatchObject({style: {flex: 1}, collapsable: false});
    expect(
      root?.findAll(node => node.props.testID === 'app').length,
    ).toBeGreaterThan(0);
  });

  it('Android, Jest or no pod: no root view at all (the children as they are)', () => {
    jest.spyOn(UIManager, 'hasViewManagerConfig').mockReturnValue(false);
    resetPlatformRegistryForTesting();
    expect(isGestureRootAvailable()).toBe(false);
    const tree = mount(
      <NativeGestureOwnerProvider>
        <View testID="app" />
      </NativeGestureOwnerProvider>,
    );
    expect(hosts(tree, ROOT_COMPONENT_NAME)).toHaveLength(0);
    jest.restoreAllMocks();
    jest.replaceProperty(Platform, 'OS', 'android');
    registerBoth();
    expect(isGestureRootAvailable()).toBe(false);
  });
});
