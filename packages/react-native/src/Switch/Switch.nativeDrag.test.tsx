// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The drawn Switch's thumb drag on the platform's drag-and-snap view (a motion drag spec, internal/motion/drag): the
 * view gets the two ends of the thumb's travel, the step flick and the fast timing, and writes the thumb's position
 * natively; a release on the other end commits once, a parent that keeps its value gets the thumb back, taps stay with
 * the track's responder. Without the view the responder drag stays (Switch.test.tsx). Render-model facts with a
 * recording host, not device feel.
 */
import React from 'react';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  createRecordingGestures,
  RECORDED_DRAG_SNAP,
} from '../../test/nativeGestures';
import {restoreCapabilityPackages} from '../../test/platformPackages';
import * as revisionEpoch from '../../platform/src/revisionEpoch';
import {renderWithTheme} from '../../test/render';
import {motionLiveCountForTesting} from '../internal/motion/motion';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {SWITCH_DRAG} from './internal/drag';
import {Switch} from './Switch';
import {switchThumbTravel} from './Switch.styles';
import {findByText, press} from '../../test/tree';

const mounted: ReactTestRenderer[] = [];
// The binary has the drag view's step flick, timed moves and midpoint tie (the Switch's native path needs all three).
beforeEach(() => {
  jest.spyOn(revisionEpoch, 'hasContractFeature').mockReturnValue(true);
});
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  restoreCapabilityPackages();
  jest.restoreAllMocks();
  expect(motionLiveCountForTesting()).toEqual({
    values: 0,
    mappings: 0,
    animations: 0,
  });
});

let setValue: (value: boolean) => void = () => undefined;
/** A controlled switch (or one whose parent keeps its value, `keeps`). */
function Controlled({
  initial,
  keeps = false,
  onChange,
  isDisabled = false,
}: {
  initial: boolean;
  keeps?: boolean;
  onChange: jest.Mock;
  isDisabled?: boolean;
}): React.JSX.Element {
  const [value, set] = React.useState(initial);
  setValue = set;
  return (
    <Switch
      label="Wi-Fi"
      id="s"
      value={value}
      isDisabled={isDisabled}
      onChange={next => {
        onChange(next);
        if (!keeps) {
          set(next);
        }
      }}
    />
  );
}

function mount(
  props: {initial?: boolean; keeps?: boolean; isDisabled?: boolean} = {},
) {
  const gestures = createRecordingGestures();
  const onChange = jest.fn();
  const tree = renderWithTheme(
    <Controlled
      initial={props.initial ?? false}
      keeps={props.keeps ?? false}
      isDisabled={props.isDisabled ?? false}
      onChange={onChange}
    />,
  );
  mounted.push(tree);
  return {tree, onChange, gestures};
}
const drag = (tree: ReactTestRenderer) =>
  tree.root.findAll(
    node =>
      (node.type as {displayName?: string}).displayName === RECORDED_DRAG_SNAP,
  )[0]!;
const track = (tree: ReactTestRenderer): ReactTestInstance =>
  tree.root.find(
    node => typeof node.type === 'string' && node.props.testID === 's-track',
  );
/** The tap layer inside the native view: the track's taps (the track itself takes no responder). */
const tapLayer = (tree: ReactTestRenderer): ReactTestInstance =>
  drag(tree).find(
    node =>
      typeof node.type === 'string' &&
      typeof node.props.onResponderGrant === 'function',
  );
const TRAVEL = switchThumbTravel('md');
let stamp = 1000;
const touch = (x: number, y = 10) => ({
  nativeEvent: {
    pageX: x,
    pageY: y,
    locationX: x,
    locationY: y,
    timestamp: stamp,
    touches: [{}],
    changedTouches: [],
    identifier: 1,
  },
  persist() {},
});

describe('Switch thumb on the native drag-and-snap view', () => {
  it('hands the view the travel’s two ends, the step flick and the theme’s fast timing for every landing', () => {
    const {tree} = mount();
    const props = drag(tree).props;
    expect(props).toMatchObject({
      axis: 'horizontal',
      detents: [0, TRAVEL],
      index: 0,
      isEnabled: true,
      canDismiss: true,
    });
    expect(props.horizontal).toEqual({
      before: 0,
      after: 0,
      dismissBefore: Number.NaN,
      dismissAfter: Number.NaN,
    });
    expect(props.metrics).toMatchObject({
      claim: neutralTheme.light.space.s2,
      stepFlickVelocity: SWITCH_DRAG.flickVelocity,
      stepFlickMinTravel: 0,
      // Left to right on is the higher detent: the exact midpoint turns the switch on, as the drawn rule does.
      nearestTie: 'higher',
      move: {
        durationMs: neutralTheme.light.motion.fast,
        easing: [...neutralTheme.light.motion.easeStandard],
        isSettle: true,
      },
    });
    expect(props.x).toBeDefined();
    // The track's responder takes taps only: no move writes anything.
    expect(typeof tapLayer(tree).props.onStartShouldSetResponder).toBe(
      'function',
    );
  });

  it('on rests on the far end', () => {
    const on = mount({initial: true});
    expect(drag(on.tree).props.index).toBe(1);
  });

  it('a release on the other end commits once; on its own end, or a command’s landing, commits nothing', () => {
    const {tree, onChange} = mount();
    act(() => drag(tree).props.onSnap({index: 0, isChosen: true}));
    act(() => drag(tree).props.onSnap({index: 1, isChosen: false}));
    expect(onChange).not.toHaveBeenCalled();
    act(() => drag(tree).props.onSnap({index: 1, isChosen: true}));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(true);
    // The parent accepted: the view rests where it already is (no command).
    expect(drag(tree).props.index).toBe(1);
  });

  it('a parent that keeps its value gets the thumb back on the view (snapTo, on the fast timing)', () => {
    const {tree, onChange, gestures} = mount({keeps: true});
    gestures.dragCommands.length = 0;
    act(() => drag(tree).props.onSnap({index: 1, isChosen: true}));
    expect(onChange).toHaveBeenCalledWith(true);
    expect(gestures.dragCommands).toEqual([
      {command: 'snapTo', index: 0, animated: true},
    ]);
  });

  it('a value change from the parent moves the thumb natively (the view’s rest), with no command', () => {
    const {tree, gestures} = mount();
    gestures.dragCommands.length = 0;
    act(() => setValue(true));
    expect(drag(tree).props.index).toBe(1);
    expect(gestures.dragCommands).toEqual([]);
  });

  it('a value change keeps the thumb’s style objects (Android puts a re-sent animated prop back to its stale value)', () => {
    const {tree} = mount();
    const thumbStyle = () => tapLayer(tree).props.children.props.style;
    const before = [thumbStyle(), drag(tree).props.style];
    act(() => setValue(true));
    expect([thumbStyle(), drag(tree).props.style]).toEqual(before);
    expect(thumbStyle()).toBe(before[0]);
    expect(drag(tree).props.style).toBe(before[1]);
  });

  it('a tap 50 ms after a drag’s release counts from the value the drag commits when the thumb lands', () => {
    const {tree, onChange} = mount();
    act(() =>
      drag(tree).props.onDragStateChange({state: 'dragging', axis: 'x'}),
    );
    act(() =>
      drag(tree).props.onDragStateChange({state: 'settling', axis: 'x'}),
    );
    act(() => jest.advanceTimersByTime?.(50));
    act(() => {
      stamp += 1;
      tapLayer(tree).props.onResponderGrant(touch(10));
      tapLayer(tree).props.onResponderRelease(touch(10));
    });
    // Nothing yet: the thumb is still landing.
    expect(onChange).not.toHaveBeenCalled();
    act(() => drag(tree).props.onSnap({index: 1, isChosen: true}));
    // The drag turned it on; the tap turns it back off.
    expect(onChange.mock.calls.map(([next]) => next)).toEqual([true, false]);
  });

  it('a drag to on and a tap during its landing end off, and the thumb is sent back to off (snapTo)', () => {
    const {tree, onChange, gestures} = mount();
    gestures.dragCommands.length = 0;
    act(() =>
      drag(tree).props.onDragStateChange({state: 'dragging', axis: 'x'}),
    );
    act(() =>
      drag(tree).props.onDragStateChange({state: 'settling', axis: 'x'}),
    );
    act(() => {
      stamp += 1;
      tapLayer(tree).props.onResponderGrant(touch(10));
      tapLayer(tree).props.onResponderRelease(touch(10));
    });
    act(() => drag(tree).props.onSnap({index: 1, isChosen: true}));
    expect(onChange.mock.calls.map(([next]) => next)).toEqual([true, false]);
    expect(drag(tree).props.index).toBe(0);
    expect(gestures.dragCommands).toEqual([
      {command: 'snapTo', index: 0, animated: true},
    ]);
  });

  it('after a cancelled drag (an unchosen landing) a tap on the track toggles again', () => {
    const {tree, onChange} = mount();
    act(() =>
      drag(tree).props.onDragStateChange({state: 'dragging', axis: 'x'}),
    );
    act(() =>
      drag(tree).props.onDragStateChange({state: 'settling', axis: 'x'}),
    );
    act(() => drag(tree).props.onSnap({index: 0, isChosen: false}));
    act(() => {
      stamp += 1;
      tapLayer(tree).props.onResponderGrant(touch(10));
      tapLayer(tree).props.onResponderRelease(touch(10));
    });
    expect(onChange.mock.calls.map(([next]) => next)).toEqual([true]);
  });

  it('a keyboard’s Space or Enter on the focused track toggles once (the press a tap makes)', () => {
    const {tree, onChange} = mount();
    expect(track(tree).props.focusable).toBe(true);
    act(() =>
      track(tree).props.onClick({
        nativeEvent: {},
        stopPropagation: () => undefined,
      }),
    );
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith(true);
  });

  it('a row press during a drag’s landing waits for the drag, as a track tap does', () => {
    const {tree, onChange} = mount();
    act(() =>
      drag(tree).props.onDragStateChange({state: 'dragging', axis: 'x'}),
    );
    act(() =>
      drag(tree).props.onDragStateChange({state: 'settling', axis: 'x'}),
    );
    press(findByText(tree.root, 'Wi-Fi'));
    expect(onChange).not.toHaveBeenCalled();
    act(() => drag(tree).props.onSnap({index: 1, isChosen: true}));
    expect(onChange.mock.calls.map(([next]) => next)).toEqual([true, false]);
  });

  it('two taps before a re-render turn the switch on and back off', () => {
    const {tree, onChange} = mount({keeps: true});
    const t = tapLayer(tree);
    act(() => {
      stamp += 1;
      t.props.onResponderGrant(touch(10));
      t.props.onResponderRelease(touch(10));
      stamp += 1;
      t.props.onResponderGrant(touch(10));
      t.props.onResponderRelease(touch(10));
    });
    expect(onChange.mock.calls.map(([next]) => next)).toEqual([true, false]);
  });

  it('a quick double toggle hands the view the newest rest each time (the view retargets its timed move), with no command', () => {
    const {tree, gestures} = mount();
    gestures.dragCommands.length = 0;
    act(() => setValue(true));
    expect(drag(tree).props.index).toBe(1);
    act(() => setValue(false));
    expect(drag(tree).props.index).toBe(0);
    expect(gestures.dragCommands).toEqual([]);
  });

  it('a tap on the track toggles; a touch that left the slop (a drag the view took, or a scroll) does not', () => {
    const {tree, onChange} = mount();
    const t = tapLayer(tree);
    stamp += 1;
    act(() => {
      expect(t.props.onStartShouldSetResponder(touch(10))).toBe(true);
      t.props.onResponderGrant(touch(10));
      t.props.onResponderRelease(touch(11));
    });
    expect(onChange).toHaveBeenLastCalledWith(true);
    onChange.mockClear();
    stamp += 1;
    act(() => {
      tapLayer(tree).props.onResponderGrant(touch(10));
      tapLayer(tree).props.onResponderMove(touch(30));
      tapLayer(tree).props.onResponderRelease(touch(30));
    });
    expect(onChange).not.toHaveBeenCalled();
    stamp += 1;
    act(() => {
      tapLayer(tree).props.onResponderGrant(touch(10));
      tapLayer(tree).props.onResponderTerminate(touch(10));
    });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('disabled: the view takes no drag and the track no touch', () => {
    const {tree} = mount({isDisabled: true});
    expect(drag(tree).props.isEnabled).toBe(false);
    expect(tapLayer(tree).props.onStartShouldSetResponder(touch(10))).toBe(
      false,
    );
  });

  it('Reduce Motion: the view lands at once (no timed curve)', () => {
    const {tree} = mount();
    act(() => fakeAccessibilityInfo.set('reduceMotion', true));
    const props = drag(tree).props;
    expect(props.isReduceMotion).toBe(true);
    expect(props.metrics.move).toBeUndefined();
  });

  it('a re-render hands the view and the thumb the same props', () => {
    const {tree} = mount();
    const before = drag(tree).props;
    act(() => setValue(false));
    act(() => drag(tree).props.onStateChange?.({state: 'dragging', axis: 'x'}));
    const after = drag(tree).props;
    expect(after.x).toBe(before.x);
    expect(after.metrics).toBe(before.metrics);
  });

  it.each(['step-flick', 'timed-move', 'nearest-tie'] as const)(
    'a binary without the view’s %s feature keeps the responder drag',
    missing => {
      jest
        .spyOn(revisionEpoch, 'hasContractFeature')
        .mockImplementation(
          (contract, feature) =>
            !(contract === 'AstryxDragSnap' && feature === missing),
        );
      createRecordingGestures();
      const onChange = jest.fn();
      const tree = renderWithTheme(
        <Controlled initial={false} onChange={onChange} />,
      );
      mounted.push(tree);
      expect(
        tree.root.findAll(
          node =>
            (node.type as {displayName?: string}).displayName ===
            RECORDED_DRAG_SNAP,
        ),
      ).toHaveLength(0);
      expect(typeof track(tree).props.onResponderMove).toBe('function');
    },
  );

  it('without the view the responder drag stays (the drawn thumb)', () => {
    const gestures = createRecordingGestures();
    gestures.state.available = false;
    const onChange = jest.fn();
    const tree = renderWithTheme(
      <Controlled initial={false} onChange={onChange} />,
    );
    mounted.push(tree);
    expect(
      tree.root.findAll(
        node =>
          (node.type as {displayName?: string}).displayName ===
          RECORDED_DRAG_SNAP,
      ),
    ).toHaveLength(0);
    expect(typeof track(tree).props.onResponderMove).toBe('function');
  });
});
