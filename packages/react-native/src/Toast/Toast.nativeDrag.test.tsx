// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Toast's swipe on the native drag-and-snap view (platform/gestures dragSnap, stage 2): with the
 * platform's `DragSnapView`, the card's face sits in the native view with axis `either`, the dismiss lines of
 * toastLeaves on both sides horizontally and toward the region's edge only vertically, and swipeX, swipeY and the
 * progress to drive; a dismissal runs the card's exit and dismisses with "manual"; a settle back resumes the auto-hide
 * clock. Without the view the responder swipe stays. Render-model facts with a recording host.
 */
import React from 'react';
import {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {
  createRecordingGestures,
  RECORDED_DRAG_SNAP,
} from '../../test/nativeGestures';
import {restoreCapabilityPackages} from '../../test/platformPackages';
import {renderWithTheme} from '../../test/render';
import {findByTestID, queryByTestID} from '../../test/tree';
import {LayerProvider} from '../Layer/LayerProvider';
import type {LayerToastConfig} from '../Layer/LayerProvider.contract';
import {DRAG_SNAP_FREE} from '../platform/gestures/dragSnap';
import {Toast, type ToastProps} from './Toast';
import {TOAST_SWIPE} from './Toast.styles';

jest.mock('../internal/nativeDriver', () => ({USE_NATIVE_DRIVER: false}));

const WIDTH = 300;
const HEIGHT = 56;
const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  restoreCapabilityPackages();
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
    act(() => drag(tree).props.onDismiss({axis: 'x', direction: -1}));
    act(() => jest.advanceTimersByTime(1000));
    expect(onDismiss).toHaveBeenCalledWith('manual');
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
