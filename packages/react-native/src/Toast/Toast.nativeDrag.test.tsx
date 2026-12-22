// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Toast's swipe on the native drag-and-snap view (platform/gestures dragSnap, stage 2): with the
 * platform's `DragSnapView`, the card's face sits in the native view with axis `either`, the dismiss lines of
 * toastLeaves on both sides horizontally and toward the region's edge only vertically, and swipeX, swipeY and the
 * progress to drive; a dismissal runs the card's exit and dismisses with "manual"; a settle back resumes the auto-hide
 * clock. Without the view the responder swipe stays. Render-model facts with a recording host.
 */
import React from 'react';
import {Animated} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {
  createRecordingGestures,
  RECORDED_DRAG_SNAP,
} from '../../test/nativeGestures';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {restoreCapabilityPackages} from '../../test/platformPackages';
import {renderWithTheme} from '../../test/render';
import {finger} from '../../test/responder';
import {findByTestID, findByText, press, queryByTestID} from '../../test/tree';
import {Button} from '../Button/Button';
import {motionLiveCountForTesting} from '../internal/motion/motion';
import {LayerProvider} from '../Layer/LayerProvider';
import type {LayerToastConfig} from '../Layer/LayerProvider.contract';
import {DRAG_SNAP_FREE} from '../platform/gestures/dragSnap';
import {ASTRYX_SPRINGS, springPhysics} from '../theme/springs';
import {Toast, type ToastProps} from './Toast';
import {TOAST_SWIPE} from './Toast.styles';

// The card's motion values are native from creation (internal/motion), and presence's value joins their graph: the
// test renderer runs the native driver's mock, as on a device (no JavaScript-driven override here).

const WIDTH = 300;
const HEIGHT = 56;
const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  restoreCapabilityPackages();
  jest.restoreAllMocks();
  // The card's motion values (and the view's hold on them) are released with it.
  expect(motionLiveCountForTesting()).toEqual({
    values: 0,
    mappings: 0,
    animations: 0,
  });
});

/** Mounts a toast with the recording gestures double installed (the controls package's DragSnapView), unless the test installed its own. */
function mount(
  props: Partial<ToastProps> = {},
  toast?: LayerToastConfig,
  installed = false,
) {
  if (!installed) {
    createRecordingGestures();
  }
  const onDismiss = jest.fn();
  const tree = renderWithTheme(
    <LayerProvider {...(toast ? {toast} : null)}>
      <Toast
        id="t"
        body="Draft saved"
        isAutoHide={false}
        onDismiss={onDismiss}
        {...props}
      />
    </LayerProvider>,
  );
  mounted.push(tree);
  act(() => jest.advanceTimersByTime(1000));
  act(() =>
    findByTestID(tree.root, 't').props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: WIDTH, height: HEIGHT}},
    }),
  );
  return {tree, onDismiss};
}
const drag = (tree: ReactTestRenderer) =>
  tree.root.findAll(
    node =>
      (node.type as {displayName?: string}).displayName === RECORDED_DRAG_SNAP,
  )[0]!;
const queryDrag = (tree: ReactTestRenderer) =>
  tree.root.findAll(
    node =>
      (node.type as {displayName?: string}).displayName === RECORDED_DRAG_SNAP,
  )[0];
const line = (extent: number) =>
  Math.max(extent * TOAST_SWIPE.dismissRatio, TOAST_SWIPE.flickMin);

describe('Toast on the native drag-and-snap view', () => {
  it('hands the view the swipe: either axis, both sides sideways, toward the bottom edge only vertically', () => {
    const {tree} = mount();
    const props = drag(tree).props;
    expect(props).toMatchObject({
      axis: 'either',
      detents: [0],
      canDismiss: true,
      isScrollHandoff: false,
    });
    expect(props.horizontal).toEqual({
      before: DRAG_SNAP_FREE,
      after: DRAG_SNAP_FREE,
      dismissBefore: -line(WIDTH),
      dismissAfter: line(WIDTH),
    });
    expect(props.vertical).toEqual({
      before: 0,
      after: DRAG_SNAP_FREE,
      dismissBefore: Number.NaN,
      dismissAfter: line(HEIGHT),
    });
    expect(props.metrics).toMatchObject({
      claim: TOAST_SWIPE.slop,
      verticalIntent: TOAST_SWIPE.verticalIntent,
      flickVelocity: TOAST_SWIPE.flickVelocity,
      flickMinTravel: TOAST_SWIPE.flickMin,
      projectionFactor: 0,
    });
    expect(props.x).toBeDefined();
    expect(props.y).toBeDefined();
    expect(props.progress).toBeDefined();
    expect(
      findByTestID(tree.root, 't').props.onMoveShouldSetResponder,
    ).toBeUndefined();
  });

  it('at a top region the vertical edge flips: only up dismisses', () => {
    const {tree} = mount({}, {position: 'topEnd'});
    expect(drag(tree).props.vertical).toEqual({
      before: DRAG_SNAP_FREE,
      after: 0,
      dismissBefore: -line(HEIGHT),
      dismissAfter: Number.NaN,
    });
  });

  it('a dismissal from the view runs the exit and dismisses with "manual"', () => {
    const {tree, onDismiss} = mount();
    act(() =>
      drag(tree).props.onDismiss({axis: 'x', direction: -1, velocity: -1.4}),
    );
    act(() => jest.advanceTimersByTime(1000));
    expect(onDismiss).toHaveBeenCalledWith('manual');
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('the exit does not depend on the view’s dismiss-hold: the drag view’s props stay the same while the card is visible (the first change comes once it has faded out and dismissed), so a binary without the hold has nothing visible to re-anchor', () => {
    const {tree, onDismiss} = mount();
    const before = drag(tree).props as Record<string, unknown>;
    act(() =>
      drag(tree).props.onDismiss({axis: 'x', direction: 1, velocity: 1.4}),
    );
    let changedBeforeDismissal = false;
    for (let step = 0; step < 100 && !onDismiss.mock.calls.length; step++) {
      const during = queryDrag(tree)?.props as
        Record<string, unknown> | undefined;
      if (during !== undefined) {
        for (const [key, value] of Object.entries(before)) {
          if (typeof value !== 'function' && during[key] !== value) {
            changedBeforeDismissal = true;
          }
        }
      }
      act(() => jest.advanceTimersByTime(10));
    }
    expect(changedBeforeDismissal).toBe(false);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('the exit continues at the finger’s speed: a spring on the axis it was thrown along, from the release velocity (dp/ms → dp/s)', () => {
    const spring = jest.spyOn(Animated, 'spring');
    const sideways = mount();
    act(() =>
      drag(sideways.tree).props.onDismiss({
        axis: 'x',
        direction: 1,
        velocity: 1.6,
      }),
    );
    expect(spring).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        toValue: WIDTH * TOAST_SWIPE.exitRatio,
        velocity: 1600,
        useNativeDriver: true,
      }),
    );
    spring.mockClear();
    const down = mount();
    act(() =>
      drag(down.tree).props.onDismiss({axis: 'y', direction: 1, velocity: 0.9}),
    );
    expect(spring).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        toValue: HEIGHT * TOAST_SWIPE.exitRatio,
        velocity: 900,
      }),
    );
    act(() => jest.advanceTimersByTime(1000));
    expect(down.onDismiss).toHaveBeenCalledWith('manual');
  });

  it('a binary that sends no velocity exits from rest', () => {
    const spring = jest.spyOn(Animated, 'spring');
    const {tree} = mount();
    act(() =>
      drag(tree).props.onDismiss({axis: 'x', direction: -1, velocity: NaN}),
    );
    expect(spring).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        toValue: -WIDTH * TOAST_SWIPE.exitRatio,
        velocity: 0,
      }),
    );
  });

  it('Reduce Motion: the view lands at once, and a dismissal fades the card out in place (no slide)', () => {
    const {tree, onDismiss} = mount();
    act(() => fakeAccessibilityInfo.set('reduceMotion', true));
    const spring = jest.spyOn(Animated, 'spring');
    const timing = jest.spyOn(Animated, 'timing');
    expect(drag(tree).props.isReduceMotion).toBe(true);
    act(() =>
      drag(tree).props.onDismiss({axis: 'x', direction: 1, velocity: 2}),
    );
    expect(spring).not.toHaveBeenCalled();
    // x, y and the travel back in place in one native step each (the transitions' jump), and the cross-fade out.
    const moves = timing.mock.calls.map(([, config]) => config);
    expect(
      moves.filter(config => config.toValue === 0 && config.duration === 0),
    ).toHaveLength(3);
    expect(
      moves.filter(
        config => config.toValue === 0 && (config.duration ?? 0) > 0,
      ),
    ).toHaveLength(1);
    act(() => jest.advanceTimersByTime(1000));
    expect(onDismiss).toHaveBeenCalledWith('manual');
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('a short swipe settles back natively and the auto-hide clock resumes with the time left', () => {
    const {tree, onDismiss} = mount({isAutoHide: true, autoHideDuration: 5000});
    const face = findByTestID(tree.root, 't');
    act(() => face.props.onTouchStart({nativeEvent: {touches: [{}]}}));
    act(() => jest.advanceTimersByTime(10000));
    expect(onDismiss).not.toHaveBeenCalled();
    // The view took the touch (React Native's touch is cancelled) and settled back on its rest.
    act(() => face.props.onTouchCancel({nativeEvent: {touches: []}}));
    act(() => drag(tree).props.onSnap({index: 0, isChosen: true}));
    act(() => jest.advanceTimersByTime(3900));
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(200));
    expect(onDismiss).toHaveBeenCalledWith('auto');
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('the auto-hide clock holds for the whole native drag: the cancelled touch does not resume it, the settle does', () => {
    const {tree, onDismiss} = mount({isAutoHide: true, autoHideDuration: 5000});
    const face = findByTestID(tree.root, 't');
    act(() => face.props.onTouchStart({nativeEvent: {touches: [{}]}}));
    act(() =>
      drag(tree).props.onDragStateChange({state: 'dragging', axis: 'x'}),
    );
    // The view cancels React Native's touch on its first move; the drag goes on for longer than the clock.
    act(() => face.props.onTouchCancel({nativeEvent: {touches: []}}));
    act(() => jest.advanceTimersByTime(10000));
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => drag(tree).props.onSnap({index: 0, isChosen: true}));
    act(() => jest.advanceTimersByTime(5100));
    expect(onDismiss).toHaveBeenCalledWith('auto');
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('a dismissing native drag never resumes the clock: only the swipe dismisses', () => {
    const {tree, onDismiss} = mount({isAutoHide: true, autoHideDuration: 5000});
    const face = findByTestID(tree.root, 't');
    act(() => face.props.onTouchStart({nativeEvent: {touches: [{}]}}));
    act(() =>
      drag(tree).props.onDragStateChange({state: 'dragging', axis: 'x'}),
    );
    act(() => face.props.onTouchCancel({nativeEvent: {touches: []}}));
    act(() =>
      drag(tree).props.onDismiss({axis: 'x', direction: 1, velocity: 1}),
    );
    act(() => jest.advanceTimersByTime(10000));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledWith('manual');
  });

  it('settles back on the theme’s quick spring, clamped (the view’s settle numbers)', () => {
    const {tree} = mount();
    expect(drag(tree).props.metrics.spring).toEqual(
      springPhysics(ASTRYX_SPRINGS.quick),
    );
  });

  it('a re-render hands the view the same props: its values and spec keep their identity', () => {
    const {tree} = mount();
    const before = drag(tree).props;
    act(() =>
      findByTestID(tree.root, 't').props.onTouchStart({nativeEvent: {}}),
    );
    act(() => findByTestID(tree.root, 't').props.onTouchEnd({nativeEvent: {}}));
    const after = drag(tree).props;
    expect(after.x).toBe(before.x);
    expect(after.y).toBe(before.y);
    expect(after.progress).toBe(before.progress);
    expect(after.metrics).toBe(before.metrics);
  });

  it('falls back to the responder swipe without the view', () => {
    const gestures = createRecordingGestures();
    gestures.state.available = false;
    const {tree} = mount({}, undefined, true);
    expect(queryByTestID(tree.root, 't-drag')).toBeNull();
    expect(
      typeof findByTestID(tree.root, 't').props.onMoveShouldSetResponder,
    ).toBe('function');
  });
});

/** Both paths: the native drag-and-snap view, and no view (the platform layer off, a binary without the controls package). */
describe.each(['native', 'no-view'] as const)(
  'Toast dismissal (%s path)',
  path => {
    function mountOn(props: Partial<ToastProps> = {}) {
      const gestures = createRecordingGestures();
      gestures.state.available = path === 'native';
      return mount(props, undefined, true);
    }
    const message = (tree: ReactTestRenderer) =>
      findByText(tree.root, 'Draft saved');
    function swipeOut(tree: ReactTestRenderer) {
      if (path === 'native') {
        act(() =>
          drag(tree).props.onDismiss({axis: 'x', direction: 1, velocity: 1.5}),
        );
      } else {
        finger(message(tree), 150, 500)
          .drag(150 + WIDTH * 0.4 + 4, 500, 800)
          .release();
      }
    }
    function swipeShort(tree: ReactTestRenderer) {
      if (path === 'native') {
        act(() => drag(tree).props.onSnap({index: 0, isChosen: true}));
      } else {
        finger(message(tree), 150, 500).drag(150, 520, 800).release();
      }
    }

    it('runs the path it says', () => {
      const {tree} = mountOn();
      expect(queryByTestID(tree.root, 't-drag') !== null).toBe(
        path === 'native',
      );
    });

    it('a successful swipe dismisses with "manual", exactly once', () => {
      const {tree, onDismiss} = mountOn();
      swipeOut(tree);
      act(() => jest.advanceTimersByTime(1000));
      expect(onDismiss).toHaveBeenCalledWith('manual');
      expect(onDismiss).toHaveBeenCalledTimes(1);
    });

    it('a short swipe settles back and dismisses nothing', () => {
      const {tree, onDismiss} = mountOn();
      swipeShort(tree);
      act(() => jest.advanceTimersByTime(1000));
      expect(onDismiss).not.toHaveBeenCalled();
      expect(findByTestID(tree.root, 't')).toBeDefined();
    });

    it('the close button dismisses once, even after a swipe dismissed it', () => {
      const first = mountOn();
      press(findByTestID(first.tree.root, 't-dismiss'));
      press(findByTestID(first.tree.root, 't-dismiss'));
      act(() => jest.advanceTimersByTime(1000));
      expect(first.onDismiss).toHaveBeenCalledTimes(1);
      expect(first.onDismiss).toHaveBeenCalledWith('manual');
      const second = mountOn();
      swipeOut(second.tree);
      const button = queryByTestID(second.tree.root, 't-dismiss');
      if (button !== null) {
        press(button);
      }
      act(() => jest.advanceTimersByTime(1000));
      expect(second.onDismiss).toHaveBeenCalledTimes(1);
    });

    it('the action in the end content works and does not dismiss', () => {
      const undo = jest.fn();
      const {tree, onDismiss} = mountOn({
        endContent: <Button id="t-undo" label="Undo" onClick={undo} />,
      });
      press(findByTestID(tree.root, 't-undo'));
      expect(undo).toHaveBeenCalledTimes(1);
      act(() => jest.advanceTimersByTime(1000));
      expect(onDismiss).not.toHaveBeenCalled();
    });
  },
);
