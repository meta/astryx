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
import {recordedWarnings, resetPlatformForTesting} from '../testing/index';
import {setNativeForTesting} from '../nativeHandles';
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
      ]) {
        expect(source).toContain(rule);
      }
    }
  });
});
