// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Accessibility pass-through on every view: one `AccessibilityProps` pick reaches what the
 * view renders — the native view in the present render, the plain `View` that stands in where it is absent — with `ref`
 * on the wrapping views; the controls map the element props onto the spec's `ax*` props (iOS: the UIButton / UITextField
 * is the element) and keep the standard props on the Android host. Render-model facts with the registry scripted.
 */
import React from 'react';
import {Animated, Platform, Text, View} from 'react-native';
import type {HostComponent} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {
  AccessibilityProps,
  DragSnapMetrics,
  SwipeRowMetrics,
  ZoomPagerMetrics,
} from './index';
import {
  GLASS_CONTAINER_VIEW_NAME,
  GlassContainerView,
} from './material/GlassContainerView';
import {TOUCH_SHIELD_NAME, TouchShieldView} from './TouchShieldView';
import {DragSnapView} from './controls/NativeDragSnap';
import {SwipeRowView} from './controls/NativeSwipeRow';
import {ZoomPagerView} from './controls/NativeZoomPager';
import {NativeButton} from './controls/NativeButton';
import {NativeTextField} from './controls/NativeTextInput';
import {
  NATIVE_BUTTON_NAME,
  NATIVE_TEXT_FIELD_NAME,
  resetPlatformForTesting,
  setViewRegisteredForTesting,
} from './testing/index';
import {setNativeForTesting} from './nativeHandles';

const SWIPE_ROW = 'AstryxSwipeRow';
const DRAG_SNAP = 'AstryxDragSnap';
const ZOOM_PAGER = 'AstryxZoomPager';
const BUTTON_HOST = 'AstryxNativeButton' as unknown as HostComponent<object>;
const FIELD_HOST = 'AstryxNativeTextField' as unknown as HostComponent<object>;
const spring = {stiffness: 300, damping: 30, mass: 1};
const dragMetrics: DragSnapMetrics = {
  claim: 8,
  verticalIntent: 1.5,
  projectionFactor: 0.2,
  projectionMinTravel: 10,
  stepPerFling: true,
  flickVelocity: 0.5,
  flickMinTravel: 20,
  rubberDimension: 400,
  rubberCoefficient: 0.55,
  spring,
};
const pagerMetrics: ZoomPagerMetrics = {
  zoomMax: 4,
  doubleTapZoom: 2.5,
  pinchSlack: 0.6,
  rubber: 0.35,
  pageShare: 0.18,
  pageFling: 0.45,
  dismissDistance: 96,
  dismissFling: 0.6,
  panPageShare: 0.22,
  dragMinScale: 0.55,
  slop: 8,
  doubleTapMs: 260,
  pageMs: 300,
  zoomMs: 250,
};
const swipeMetrics: SwipeRowMetrics = {
  axisLock: 8,
  commitPastPanel: 24,
  commitFraction: 0.5,
  restFraction: 0.3,
  overshootResistance: 0.3,
  flingVelocity: 0.5,
  flingMin: 12,
  slideOutOvershoot: 24,
  slideOutMs: 200,
  spring,
};

/** Every key of the pick, with a value a test can look for. */
type FullAccessibilityProps = {
  readonly [K in keyof AccessibilityProps]-?: Exclude<
    AccessibilityProps[K],
    undefined
  >;
};
const A11Y: FullAccessibilityProps = {
  accessible: true,
  accessibilityLabel: 'Panel',
  accessibilityHint: 'Opens the panel',
  accessibilityRole: 'summary',
  accessibilityState: {selected: true, expanded: false},
  accessibilityValue: {text: 'half'},
  accessibilityActions: [{name: 'activate', label: 'Open'}],
  onAccessibilityAction: jest.fn(),
  onAccessibilityEscape: jest.fn(),
  accessibilityElementsHidden: false,
  importantForAccessibility: 'yes',
  accessibilityLanguage: 'en-GB',
  accessibilityLiveRegion: 'polite',
  accessibilityViewIsModal: false,
};

const mounted: renderer.ReactTestRenderer[] = [];
beforeEach(() => {
  jest.spyOn(Animated, 'event').mockImplementation(() => jest.fn() as never);
});
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  jest.restoreAllMocks();
  resetPlatformForTesting();
});

function mount(node: React.ReactElement) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(node, {createNodeMock: () => ({mock: true})});
  });
  mounted.push(tree);
  return tree;
}

const hostOf = (tree: renderer.ReactTestRenderer, type: unknown) =>
  tree.root.findAll(node => node.type === type)[0]!;

describe('the wrapping views forward every accessibility prop and ref in both renders', () => {
  it('TouchShieldView', () => {
    setViewRegisteredForTesting(TOUCH_SHIELD_NAME, false);
    const absentRef = React.createRef<React.ComponentRef<typeof View>>();
    const absent = mount(
      <TouchShieldView isShielding ref={absentRef} testID="shield" {...A11Y}>
        <Text>inside</Text>
      </TouchShieldView>,
    );
    expect(hostOf(absent, View).props).toMatchObject({
      ...A11Y,
      testID: 'shield',
      collapsable: false,
    });
    expect(absentRef.current).not.toBeNull();
    setViewRegisteredForTesting(TOUCH_SHIELD_NAME, true);
    const presentRef = React.createRef<React.ComponentRef<typeof View>>();
    const present = mount(
      <TouchShieldView isShielding ref={presentRef} {...A11Y} />,
    );
    expect(hostOf(present, TOUCH_SHIELD_NAME).props).toMatchObject({
      ...A11Y,
      isShielding: true,
    });
    expect(presentRef.current).not.toBeNull();
  });

  it('GlassContainerView', () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    setNativeForTesting({GlassContainer: null});
    setViewRegisteredForTesting(GLASS_CONTAINER_VIEW_NAME, false);
    const absentRef = React.createRef<React.ComponentRef<typeof View>>();
    const absent = mount(
      <GlassContainerView ref={absentRef} spacing={8} {...A11Y} />,
    );
    expect(hostOf(absent, View).props).toMatchObject(A11Y);
    expect(hostOf(absent, View).props.spacing).toBeUndefined();
    expect(absentRef.current).not.toBeNull();
    setNativeForTesting({GlassContainer: GLASS_CONTAINER_VIEW_NAME as never});
    setViewRegisteredForTesting(GLASS_CONTAINER_VIEW_NAME, true);
    const presentRef = React.createRef<React.ComponentRef<typeof View>>();
    const present = mount(
      <GlassContainerView ref={presentRef} spacing={8} {...A11Y} />,
    );
    expect(hostOf(present, GLASS_CONTAINER_VIEW_NAME).props).toMatchObject({
      ...A11Y,
      spacing: 8,
    });
    expect(presentRef.current).not.toBeNull();
  });

  it('SwipeRowView (the row’s custom actions among them)', () => {
    const row = (
      <SwipeRowView
        leadingWidth={80}
        trailingWidth={80}
        behavior="reveal"
        isRTL={false}
        isReduceMotion={false}
        isEnabled
        metrics={swipeMetrics}
        offset={new Animated.Value(0)}
        onBegin={jest.fn()}
        onThreshold={jest.fn()}
        onSettle={jest.fn()}
        onCommit={jest.fn()}
        {...A11Y}
      />
    );
    setNativeForTesting({SwipeRow: null, SwipeRowCommands: null});
    expect(hostOf(mount(row), View).props).toMatchObject(A11Y);
    // The view caches the component it built for the handle it saw: forget it before the present render.
    resetPlatformForTesting();
    setNativeForTesting({
      SwipeRow: SWIPE_ROW as never,
      SwipeRowCommands: {snapTo: jest.fn()},
    });
    setViewRegisteredForTesting(SWIPE_ROW, true);
    expect(hostOf(mount(row), SWIPE_ROW).props).toMatchObject(A11Y);
  });

  it('DragSnapView', () => {
    const sheet = (
      <DragSnapView
        axis="vertical"
        detents={[0, 300]}
        index={0}
        canDismiss
        isReduceMotion={false}
        isEnabled
        isRTL={false}
        isScrollHandoff={false}
        metrics={dragMetrics}
        y={new Animated.Value(0)}
        {...A11Y}
      />
    );
    setNativeForTesting({DragSnap: null, DragSnapCommands: null});
    expect(hostOf(mount(sheet), View).props).toMatchObject(A11Y);
    resetPlatformForTesting();
    setNativeForTesting({
      DragSnap: DRAG_SNAP as never,
      DragSnapCommands: {snapTo: jest.fn(), placeAt: jest.fn()},
    });
    setViewRegisteredForTesting(DRAG_SNAP, true);
    expect(hostOf(mount(sheet), DRAG_SNAP).props).toMatchObject(A11Y);
  });

  it('ZoomPagerView: one adjustable element by default, the caller’s props on top', () => {
    const values = {
      strip: new Animated.Value(0),
      zoomScale: new Animated.Value(1),
      zoomX: new Animated.Value(0),
      zoomY: new Animated.Value(0),
      dragX: new Animated.Value(0),
      dragY: new Animated.Value(0),
    };
    const pager = (props: AccessibilityProps) => (
      <ZoomPagerView
        count={3}
        index={0}
        viewport={{width: 400, height: 800}}
        contentSize={{width: 400, height: 300}}
        isRTL={false}
        isReduceMotion={false}
        isEnabled
        metrics={pagerMetrics}
        {...values}
        onIndexChange={jest.fn()}
        onDismiss={jest.fn()}
        {...props}
      />
    );
    // A pager with no accessibilityActions is announced adjustable and adjusts nothing: its one development warning is
    // expected here (the bare render is the case under test), not a failure.
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    setNativeForTesting({ZoomPager: null, ZoomPagerCommands: null});
    expect(hostOf(mount(pager({})), View).props).toMatchObject({
      accessible: true,
      accessibilityRole: 'adjustable',
    });
    expect(hostOf(mount(pager(A11Y)), View).props).toMatchObject(A11Y);
    resetPlatformForTesting();
    setNativeForTesting({
      ZoomPager: ZOOM_PAGER as never,
      ZoomPagerCommands: {
        setIndex: jest.fn(),
        resetZoom: jest.fn(),
        toggleZoom: jest.fn(),
        zoomTo: jest.fn(),
      },
    });
    setViewRegisteredForTesting(ZOOM_PAGER, true);
    expect(hostOf(mount(pager({})), ZOOM_PAGER).props).toMatchObject({
      accessible: true,
      accessibilityRole: 'adjustable',
    });
    expect(hostOf(mount(pager(A11Y)), ZOOM_PAGER).props).toMatchObject(A11Y);
    expect(
      warn.mock.calls.filter(call => String(call[0]).includes('gesture-only'))
        .length,
    ).toBeGreaterThan(0);
  });
});

describe('the controls map the element props onto the spec and keep the host-level props on the host', () => {
  beforeEach(() => {
    setNativeForTesting({
      NativeButton: BUTTON_HOST,
      NativeTextField: FIELD_HOST,
      NativeTextFieldCommands: {focus: jest.fn(), blur: jest.fn()},
    });
    setViewRegisteredForTesting(NATIVE_BUTTON_NAME, true);
    setViewRegisteredForTesting(NATIVE_TEXT_FIELD_NAME, true);
  });

  it('NativeButton on iOS: ax* for the UIButton; actions, escape, hidden, live region and modal on the host; the standard element props stay off the host', () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    const props = hostOf(
      mount(
        <NativeButton
          label="Save"
          onPress={jest.fn()}
          {...A11Y}
          accessibilityRole="link"
          accessible={false}
          accessibilityState={{selected: true, busy: true}}
          accessibilityValue={{text: 'Saving'}}
        />,
      ),
      BUTTON_HOST,
    ).props;
    expect(props).toMatchObject({
      axLabel: 'Panel',
      axHint: 'Opens the panel',
      axLink: true,
      axBusy: true,
      axAccessible: false,
      axSelected: true,
      axValue: 'Saving',
      axLanguage: 'en-GB',
    });
    expect(props).toMatchObject({
      accessibilityActions: A11Y.accessibilityActions,
      onAccessibilityAction: A11Y.onAccessibilityAction,
      onAccessibilityEscape: A11Y.onAccessibilityEscape,
      accessibilityElementsHidden: false,
      importantForAccessibility: 'yes',
      accessibilityLiveRegion: 'polite',
      accessibilityViewIsModal: false,
    });
    expect(props.accessibilityLabel).toBeUndefined();
    expect(props.accessible).toBeUndefined();
    // Defaults: accessible, not selected, no value, the app's language; busy follows isLoading.
    const bare = hostOf(
      mount(<NativeButton label="Save" onPress={jest.fn()} isLoading />),
      BUTTON_HOST,
    ).props;
    expect(bare).toMatchObject({
      axAccessible: true,
      axSelected: false,
      axValue: '',
      axLanguage: '',
      axBusy: true,
      axLink: false,
    });
  });

  it('NativeButton on Android: the MaterialButton is the host, so the standard props land on it (state merged with isDisabled / isLoading)', () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const props = hostOf(
      mount(
        <NativeButton
          label="Save"
          onPress={jest.fn()}
          isLoading
          {...A11Y}
          accessibilityRole="button"
          accessibilityState={{selected: true}}
        />,
      ),
      BUTTON_HOST,
    ).props;
    expect(props).toMatchObject({
      accessible: true,
      accessibilityRole: 'button',
      accessibilityLabel: 'Panel',
      accessibilityHint: 'Opens the panel',
      accessibilityState: {selected: true, disabled: false, busy: true},
      accessibilityValue: {text: 'half'},
      accessibilityLanguage: 'en-GB',
      accessibilityActions: A11Y.accessibilityActions,
      accessibilityLiveRegion: 'polite',
    });
  });

  it('NativeTextField: ax* for the field (accessible, selected, language beside label and hint); host-level props on the host; role and value are the field’s own', () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    const props = hostOf(
      mount(
        <NativeTextField
          value=""
          onChangeText={jest.fn()}
          {...A11Y}
          accessible={false}
        />,
      ),
      FIELD_HOST,
    ).props;
    expect(props).toMatchObject({
      axLabel: 'Panel',
      axHint: 'Opens the panel',
      axAccessible: false,
      axSelected: true,
      axLanguage: 'en-GB',
      accessibilityActions: A11Y.accessibilityActions,
      onAccessibilityEscape: A11Y.onAccessibilityEscape,
      accessibilityLiveRegion: 'polite',
    });
    expect(props.accessibilityRole).toBeUndefined();
    expect(props.accessibilityValue).toBeUndefined();
    expect(props.accessibilityLabel).toBeUndefined();
    const bare = hostOf(
      mount(
        <NativeTextField
          value=""
          onChangeText={jest.fn()}
          placeholder="Name"
        />,
      ),
      FIELD_HOST,
    ).props;
    expect(bare).toMatchObject({
      axLabel: 'Name',
      axAccessible: true,
      axSelected: false,
      axLanguage: '',
    });
  });
});
