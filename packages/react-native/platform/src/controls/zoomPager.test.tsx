// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The native zoomable pager's JavaScript side (gestures/NativeZoomPager.tsx and the `gestures` engine): per-primitive
 * availability, the host props (count, index, viewport, content size, numbers, RTL, Reduce Motion), the frame mapped
 * into the component's values by Animated's native driver, the events and the commands. Plus a source check that both
 * native views port the library's rules and post frames on the swipe row's route. The native views are not run here.
 */
import React from 'react';
import {Animated} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {NativeZoomPagerHandle, ZoomPagerMetrics} from '../index';
import {isZoomPagerViewAvailable, ZoomPagerView} from './NativeZoomPager';
import {
  recordedWarnings,
  resetPlatformForTesting,
  setNativeForTesting,
} from '../testing/index';
import {setViewRegisteredForTesting} from '../testing/index';

/** The caller's screen-reader path for the pager's gestures (the gallery viewer's shape). */
const ACTIONS = [
  {name: 'increment'},
  {name: 'decrement'},
  {name: 'zoomIn', label: 'Zoom in'},
  {name: 'zoomOut', label: 'Zoom out'},
  {name: 'escape'},
];

const ZOOM_PAGER = 'AstryxZoomPager';
const commands = {
  setIndex: jest.fn(),
  resetZoom: jest.fn(),
  toggleZoom: jest.fn(),
  zoomTo: jest.fn(),
};
const registerViews = (names: string[]) => {
  setNativeForTesting({
    ZoomPager: ZOOM_PAGER as never,
    ZoomPagerCommands: commands,
  });
  setViewRegisteredForTesting(ZOOM_PAGER, names.includes(ZOOM_PAGER));
};
const metrics: ZoomPagerMetrics = {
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

afterEach(() => {
  jest.restoreAllMocks();
  resetPlatformForTesting();
});

describe('native zoom pager engine', () => {
  it('is available only where its view is registered', () => {
    registerViews([]);
    expect(isZoomPagerViewAvailable()).toBe(false);
    registerViews([ZOOM_PAGER]);
    expect(isZoomPagerViewAvailable()).toBe(true);
  });

  it('hands AstryxZoomPager its props, maps the frame into the values, and maps the events and commands', () => {
    registerViews([ZOOM_PAGER]);
    jest.spyOn(Animated, 'event').mockImplementation(() => jest.fn() as never);
    jest
      .spyOn(Animated, 'attachNativeEvent')
      .mockImplementation(() => ({detach: jest.fn()}) as never);
    const Pager = ZoomPagerView;
    const values = {
      strip: new Animated.Value(0),
      zoomScale: new Animated.Value(1),
      zoomX: new Animated.Value(0),
      zoomY: new Animated.Value(0),
      dragX: new Animated.Value(0),
      dragY: new Animated.Value(0),
    };
    const progress = new Animated.Value(0);
    const handlers = {
      onIndexChange: jest.fn(),
      onZoom: jest.fn(),
      onDismiss: jest.fn(),
      onTap: jest.fn(),
      onSwipeUp: jest.fn(),
    };
    const handle = React.createRef<NativeZoomPagerHandle>();
    const onAction = jest.fn();
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <Pager
          ref={handle}
          count={5}
          index={2}
          viewport={{width: 400, height: 800}}
          contentSize={{width: 400, height: 300}}
          isRTL
          isReduceMotion={false}
          isEnabled
          metrics={metrics}
          dismissProgress={progress}
          {...values}
          {...handlers}
          accessibilityLabel="Photo"
          accessibilityActions={ACTIONS}
          onAccessibilityAction={onAction}
        />,
        {createNodeMock: () => ({})},
      );
    });
    const host = tree.root.findAll(
      node => String(node.type) === ZOOM_PAGER,
    )[0]!;
    expect(host.props).toMatchObject({
      count: 5,
      pagerIndex: 2,
      viewportWidth: 400,
      viewportHeight: 800,
      contentWidth: 400,
      contentHeight: 300,
      rtl: true,
      reduceMotion: false,
      pagerEnabled: true,
      zoomMax: 4,
      doubleTapZoom: 2.5,
      doubleTapMs: 260,
      accessible: true,
      accessibilityRole: 'adjustable',
      accessibilityLabel: 'Photo',
      accessibilityActions: ACTIONS,
    });
    act(() =>
      host.props.onAccessibilityAction({
        nativeEvent: {actionName: 'increment'},
      }),
    );
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(
      recordedWarnings().filter(warning =>
        warning.key.startsWith('zoom-pager:gesture-only'),
      ),
    ).toHaveLength(0);
    // The frame is mapped natively on the host (no Animated.event prop: no JavaScript listener on the values).
    expect(Animated.event).not.toHaveBeenCalled();
    expect(Animated.attachNativeEvent).toHaveBeenCalledWith(
      expect.anything(),
      'onPagerFrame',
      [
        {
          nativeEvent: {
            strip: values.strip,
            scale: values.zoomScale,
            x: values.zoomX,
            y: values.zoomY,
            dragX: values.dragX,
            dragY: values.dragY,
            progress,
          },
        },
      ],
      undefined,
    );
    expect(host.props.onPagerFrame).toBeUndefined();
    act(() => host.props.onPagerIndexChange({nativeEvent: {index: 3}}));
    act(() => host.props.onPagerZoom({nativeEvent: {scale: 2.5}}));
    act(() => host.props.onPagerDismiss({nativeEvent: {}}));
    act(() => host.props.onPagerTap({nativeEvent: {}}));
    act(() => host.props.onPagerSwipeUp({nativeEvent: {}}));
    // One object per event (principle 9); the field-less events carry an empty object a later field can join.
    expect(handlers.onIndexChange).toHaveBeenCalledWith({index: 3});
    expect(handlers.onZoom).toHaveBeenCalledWith({scale: 2.5});
    for (const name of ['onDismiss', 'onTap', 'onSwipeUp'] as const)
      expect(handlers[name]).toHaveBeenCalledWith({});
    // One options object per command (D7)…
    handle.current!.setIndex({index: 1});
    handle.current!.resetZoom({isAnimated: false});
    handle.current!.toggleZoom({x: 10, y: 20});
    handle.current!.zoomTo({zoom: {s: 2, x: 5, y: 6}});
    expect(commands.setIndex).toHaveBeenCalledWith(expect.anything(), 1, true);
    expect(commands.resetZoom).toHaveBeenCalledWith(expect.anything(), false);
    expect(commands.toggleZoom).toHaveBeenCalledWith(expect.anything(), 10, 20);
    expect(commands.zoomTo).toHaveBeenCalledWith(
      expect.anything(),
      2,
      5,
      6,
      true,
    );
    // …and the positional forms, deprecated until 0.8.0, reach the same commands.
    handle.current!.setIndex(3, false);
    handle.current!.resetZoom();
    handle.current!.zoomTo({s: 1, x: 0, y: 0}, false);
    expect(commands.setIndex).toHaveBeenLastCalledWith(
      expect.anything(),
      3,
      false,
    );
    expect(commands.resetZoom).toHaveBeenLastCalledWith(
      expect.anything(),
      true,
    );
    expect(commands.zoomTo).toHaveBeenLastCalledWith(
      expect.anything(),
      1,
      0,
      0,
      false,
    );
    act(() => tree.unmount());
  });

  it('a pager with no accessibilityActions is gesture-only: one development warning names it (none for the absent render)', () => {
    registerViews([ZOOM_PAGER]);
    jest.spyOn(Animated, 'event').mockImplementation(() => jest.fn() as never);
    jest
      .spyOn(Animated, 'attachNativeEvent')
      .mockImplementation(() => ({detach: jest.fn()}) as never);
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const values = {
      strip: new Animated.Value(0),
      zoomScale: new Animated.Value(1),
      zoomX: new Animated.Value(0),
      zoomY: new Animated.Value(0),
      dragX: new Animated.Value(0),
      dragY: new Animated.Value(0),
    };
    const pager = (key: number) => (
      <ZoomPagerView
        key={key}
        count={2}
        index={0}
        viewport={{width: 400, height: 800}}
        contentSize={{width: 400, height: 300}}
        isRTL={false}
        isReduceMotion={false}
        isEnabled
        metrics={metrics}
        {...values}
        onIndexChange={jest.fn()}
        onDismiss={jest.fn()}
        testID="viewer"
      />
    );
    act(() => {
      renderer.create(
        <>
          {pager(1)}
          {pager(2)}
        </>,
        {createNodeMock: () => ({})},
      );
    });
    const warnings = recordedWarnings().filter(
      warning => warning.key === 'zoom-pager:gesture-only:viewer',
    );
    expect(warnings).toHaveLength(1);
    expect(warnings[0]!.message).toContain('gesture-only');
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('forwards dismissDirections as dismissRight (default off) and dismissDistanceRight; the feature follows the registered pager', () => {
    registerViews([ZOOM_PAGER]);
    jest.spyOn(Animated, 'event').mockImplementation(() => jest.fn() as never);
    jest
      .spyOn(Animated, 'attachNativeEvent')
      .mockImplementation(() => ({detach: jest.fn()}) as never);
    const Pager = ZoomPagerView;
    const values = {
      strip: new Animated.Value(0),
      zoomScale: new Animated.Value(1),
      zoomX: new Animated.Value(0),
      zoomY: new Animated.Value(0),
      dragX: new Animated.Value(0),
      dragY: new Animated.Value(0),
    };
    // `handleRef` is the deprecated alias of `ref` (until 0.8.0); it still reaches the handle.
    const base = {
      handleRef: React.createRef<NativeZoomPagerHandle>(),
      count: 1,
      index: 0,
      viewport: {width: 400, height: 800},
      contentSize: {width: 400, height: 300},
      isRTL: false,
      isReduceMotion: false,
      isEnabled: true,
      onIndexChange: jest.fn(),
      onDismiss: jest.fn(),
      ...values,
    };
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<Pager {...base} metrics={metrics} />, {
        createNodeMock: () => ({}),
      });
    });
    const host = () =>
      tree.root.findAll(node => String(node.type) === ZOOM_PAGER)[0]!;
    expect(host().props).toMatchObject({
      dismissRight: false,
      dismissDistanceRight: 0,
    });
    act(() =>
      tree.update(
        <Pager
          {...base}
          metrics={{...metrics, dismissDistanceRight: 60}}
          dismissDirections="downOrRight"
        />,
      ),
    );
    expect(host().props).toMatchObject({
      dismissRight: true,
      dismissDistanceRight: 60,
    });
    act(() => tree.unmount());
    // The feature is this package's (older native builds ignore the props): on wherever the pager is registered.
    expect(isZoomPagerViewAvailable()).toBe(true);
    registerViews([]);
    expect(isZoomPagerViewAvailable()).toBe(false);
  });

  it('forwards panRequiresTwoFingers (default off); the feature follows the registered pager', () => {
    registerViews([ZOOM_PAGER]);
    jest.spyOn(Animated, 'event').mockImplementation(() => jest.fn() as never);
    jest
      .spyOn(Animated, 'attachNativeEvent')
      .mockImplementation(() => ({detach: jest.fn()}) as never);
    const Pager = ZoomPagerView;
    const values = {
      strip: new Animated.Value(0),
      zoomScale: new Animated.Value(1),
      zoomX: new Animated.Value(0),
      zoomY: new Animated.Value(0),
      dragX: new Animated.Value(0),
      dragY: new Animated.Value(0),
    };
    const base = {
      handleRef: React.createRef<NativeZoomPagerHandle>(),
      count: 1,
      index: 0,
      viewport: {width: 400, height: 800},
      contentSize: {width: 400, height: 300},
      isRTL: false,
      isReduceMotion: false,
      isEnabled: true,
      onIndexChange: jest.fn(),
      onDismiss: jest.fn(),
      ...values,
    };
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<Pager {...base} metrics={metrics} />, {
        createNodeMock: () => ({}),
      });
    });
    const host = () =>
      tree.root.findAll(node => String(node.type) === ZOOM_PAGER)[0]!;
    expect(host().props).toMatchObject({
      panRequiresTwoFingers: false,
      dismissFlingRight: 0,
      doubleTapCenters: false,
      decelerationRate: 'fast',
    });
    act(() =>
      tree.update(
        <Pager
          {...base}
          metrics={{...metrics, dismissFlingRight: 0.6}}
          dismissDirections="downOrRight"
          panRequiresTwoFingers
          doubleTapCenters
          decelerationRate="normal"
        />,
      ),
    );
    expect(host().props).toMatchObject({
      panRequiresTwoFingers: true,
      dismissRight: true,
      dismissFlingRight: 0.6,
      doubleTapCenters: true,
      decelerationRate: 'normal',
    });
    act(() => tree.unmount());
    expect(isZoomPagerViewAvailable()).toBe(true);
    registerViews([]);
    expect(isZoomPagerViewAvailable()).toBe(false);
  });

  it('both native views port panRequiresTwoFingers (source check)', () => {
    const fs = jest.requireActual<typeof import('fs')>('fs');
    const path = jest.requireActual<typeof import('path')>('path');
    const ios = fs.readFileSync(
      path.join(__dirname, '../../ios/controls/AstryxZoomPager.mm'),
      'utf8',
    );
    const android = fs.readFileSync(
      path.join(
        __dirname,
        '../../android/src/controls/java/org/astryx/platform/gestures/AstryxZoomPager.kt',
      ),
      'utf8',
    );
    // One rule for one finger: only a drag toward the trailing side does anything.
    expect(ios).toContain('return fabs(d.x) > fabs(d.y) && d.x * dir > 0;');
    expect(android).toContain('abs(dx) > abs(dy) && dx * dir() > 0');
    // iOS: the system full-width back swipe first (the pan fails), the pager's close only where it cannot begin.
    expect(ios).toMatch(
      /if \(!AstryxOneFingerCloses\(t, \[self dir\]\)\) return NO;\s*if \(_twoFingerTouch \|\| _watcher\.numberOfTouches >= 2\) return NO;[^\n]*\n[^\n]*\n\s*if \(AstryxContentPopCanBegin\(self, _watcher\.firstTouch\)\) return NO;\s*return _dismissRight;/,
    );
    // The pop counts only if its delegate would let it receive this touch (react-native-screens refuses it there while
    // leaving it enabled: gestureEnabled false, a modal, full-screen swipe off); asked through the side-effect-free
    // shouldReceiveTouch, never gestureRecognizerShouldBegin. Else the pager's own close.
    const edge = fs.readFileSync(
      path.join(__dirname, '../../ios/AstryxScrollEdgeRelease.mm'),
      'utf8',
    );
    expect(edge).toContain(
      'BOOL AstryxContentPopCanBegin(UIView *view, UITouch *_Nullable touch)',
    );
    expect(edge).toContain(
      '![delegate gestureRecognizer:pop shouldReceiveTouch:touch]) {\n        return NO;',
    );
    // No should-begin call (or selector) on any recognizer here: that method has side effects in react-native-screens.
    expect(edge).not.toMatch(/gestureRecognizerShouldBegin/);
    // UIKit's own (private) delegate is never queried: only an app delegate (not UI-/_UI-prefixed, not a system framework).
    expect(edge).toContain(
      'if (touch != nil && AstryxIsAppDelegate(delegate) && [delegate respondsToSelector:@selector(gestureRecognizer:shouldReceiveTouch:)] &&',
    );
    expect(edge).toContain(
      'if ([name hasPrefix:@"UI"] || [name hasPrefix:@"_UI"]) return NO;',
    );
    expect(edge).toContain(
      'return ![bundle containsString:@"/System/Library/"];',
    );
    expect(ios).toContain(
      'return AstryxContentPopCanBegin(self, _watcher.firstTouch);',
    );
    // The two-finger mark is sticky for the touch: set by a second finger, reset at the next first-finger touch-down;
    // while set the one-finger close neither begins, nor moves the picture, nor closes on release.
    expect(ios).toContain(
      '  _cancelledReact = NO;\n  // A new touch (its first finger): the two-finger mark starts over.\n  _twoFingerTouch = NO;',
    );
    expect(ios).toContain(
      'if (!_twoFingerPan) return;\n  // Sticky for the touch',
    );
    expect(ios).toContain('  _twoFingerTouch = YES;');
    expect(ios).toMatch(
      /case AstryxPagerModeDismiss:\n\s*if \(\[self oneFingerOnly\] && _twoFingerTouch\) \{\n\s*\/\/ The touch had two fingers/,
    );
    expect(ios).toMatch(
      /if \(\[self oneFingerOnly\] && _twoFingerTouch\) \{\n\s*\/\/ A touch that had two fingers never closes[^\n]*\n\s*close = NO;/,
    );
    expect(ios).toContain(
      'if ([self oneFingerOnly]) _mode = AstryxPagerModeDismiss;',
    );
    expect(android).toContain('oneFingerOnly() -> PagerMode.DISMISS');
    expect(android).toContain(
      'if (oneFingerOnly() && !(dismissRight && oneFingerCloses(dx, dy)))',
    );
    // Two fingers pan, rubber-banded, and never hand on to a one-finger pan.
    expect(ios).toContain('if (panning && _zs > 1.01 && !_twoFingerPan)');
    expect(android).toContain('if (zs > 1.01 && !panRequiresTwoFingers)');
    expect(ios).toContain('_zx = [self rubberBand:_zx lo:-bx hi:bx];');
    expect(android).toContain('zx = rubberBand(zx, -boundsX(s), boundsX(s))');
    expect(ios).toContain('_twoFingerPan = next.panRequiresTwoFingers;');
    expect(android).toContain(
      '@ReactProp(name = "panRequiresTwoFingers", defaultBoolean = false)',
    );
    // A two-finger slide on a zoomed page pans without a spread change, and a second finger fails the system back swipes
    // still in Possible, so two fingers are never the back swipe.
    expect(ios).toContain('_pan2.minimumNumberOfTouches = 2;');
    expect(ios).toContain(
      'if (recognizer == _pan2) return _twoFingerPan && _zs > 1.01;',
    );
    expect(ios).toContain(
      'if (self.numberOfTouches >= 2 && self.onMoreTouches) self.onMoreTouches();',
    );
    expect(ios).toContain(
      '- (void)moreTouchesDown\n{\n  if (!_twoFingerPan) return;',
    );
    expect(ios).toContain(
      'if (swipe.enabled && swipe.state == UIGestureRecognizerStatePossible) {',
    );
    // Android: a second finger turns any one-finger drag (the close included) into the pinch, which follows the midpoint.
    expect(android).toContain(
      'if (mode == PagerMode.DISMISS) springDragBack()',
    );
    // One finger with the option and no dismiss directions (Present): nothing ever begins.
    expect(ios).toMatch(
      /if \(AstryxContentPopCanBegin\(self, _watcher\.firstTouch\)\) return NO;\s*return _dismissRight;/,
    );
    expect(android).toContain(
      'if (oneFingerOnly() && !(dismissRight && oneFingerCloses(dx, dy)))',
    );
    // doubleTapCenters: the tapped point to the centre (k = -s), else it stays under the finger (k = 1 - s).
    expect(ios).toContain('double k = _doubleTapCenters ? -s : 1 - s;');
    expect(android).toContain('val k = if (doubleTapCenters) -s else 1 - s');
    expect(android).toContain(
      '@ReactProp(name = "doubleTapCenters", defaultBoolean = false)',
    );
  });

  it('both native views port the dismissRight rules (source check)', () => {
    const fs = jest.requireActual<typeof import('fs')>('fs');
    const path = jest.requireActual<typeof import('path')>('path');
    const ios = fs.readFileSync(
      path.join(__dirname, '../../ios/controls/AstryxZoomPager.mm'),
      'utf8',
    );
    const android = fs.readFileSync(
      path.join(
        __dirname,
        '../../android/src/controls/java/org/astryx/platform/gestures/AstryxZoomPager.kt',
      ),
      'utf8',
    );
    expect(ios).toContain(
      '_dismissRight && d.x * [self dir] > 0 && _index <= 0 ? AstryxPagerModeDismiss : AstryxPagerModePage',
    );
    expect(ios).toContain('MAX(_dragY, _dragX * [self dir])');
    // dismissRelease on the start's axis (dismissAxisOf): the trailing travel or speed must still dominate at release.
    expect(ios).toContain(
      '_dismissTrailing = _mode == AstryxPagerModeDismiss && fabs(d.x) > fabs(d.y)',
    );
    expect(ios).toContain(
      '(along > line && along > fabs(dy)) || (speed > fling && speed > fabs(vy))',
    );
    expect(ios).toContain(
      'double fling = _dismissFlingRight > 0 ? _dismissFlingRight : _dismissFling;',
    );
    expect(android).toContain(
      'dismissTrailing = mode == PagerMode.DISMISS && abs(dx) > abs(dy)',
    );
    expect(android).toContain(
      '(along > lineRight && along > abs(dy)) || (speed > flingRight && speed > abs(vy))',
    );
    expect(android).toContain(
      'val flingRight = if (dismissFlingRight > 0) dismissFlingRight else dismissFling',
    );
    expect(android).toContain(
      '@ReactProp(name = "dismissFlingRight", defaultDouble = 0.0)',
    );
    expect(android).toContain(
      'if (dismissRight && dx * dir() > 0 && index <= 0) PagerMode.DISMISS else PagerMode.PAGE',
    );
    expect(android).toContain('max(dragY, dragX * dir())');
    expect(android).toContain(
      '@ReactProp(name = "dismissRight", defaultBoolean = false)',
    );
  });

  it('both native views port the library rules and post frames on the swipe row route (source check)', () => {
    const fs = jest.requireActual<typeof import('fs')>('fs');
    const path = jest.requireActual<typeof import('path')>('path');
    const ios = fs.readFileSync(
      path.join(__dirname, '../../ios/controls/AstryxZoomPager.mm'),
      'utf8',
    );
    const android = fs.readFileSync(
      path.join(
        __dirname,
        '../../android/src/controls/java/org/astryx/platform/gestures/AstryxZoomPager.kt',
      ),
      'utf8',
    );
    expect(ios).toContain(
      'RCTNotifyEventDispatcherObserversOfEvent_DEPRECATED',
    );
    expect(ios).toContain('UIPinchGestureRecognizer');
    expect(ios).toContain('requireGestureRecognizerToFail:_doubleTap');
    expect(android).toContain('ACTION_POINTER_DOWN');
    expect(android).toContain('NativeGestureUtil.notifyNativeGestureStarted');
    for (const source of [ios, android]) {
      for (const rule of [
        'pinchAnchor',
        'pinchZoom',
        'zoomSettle',
        'doubleTapZoom',
        'zoomPan',
        'pagerDrag',
        'pagerRelease',
        'panPageTurn',
        'verticalRelease',
        'dismissRelease',
        'dismissProgressOf',
      ])
        expect(source).toContain(rule);
    }
  });
});
