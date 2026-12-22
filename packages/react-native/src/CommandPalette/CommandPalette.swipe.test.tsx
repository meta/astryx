// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The phone sheet's swipe down on its handle strip, on both paths: the platform's native drag-and-snap view (a motion
 * drag spec: the view follows the finger and settles back natively, a release past a quarter of the panel or a flick
 * closes, and the panel keeps going at the finger's speed) and, without the view (the platform layer turned off, a
 * binary without the controls package), the drawn responder swipe. Render-model facts with a recording host and a model
 * of React Native's responder negotiation, not device feel.
 */
import React from 'react';
import {Animated} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {
  createRecordingGestures,
  RECORDED_DRAG_SNAP,
} from '../../test/nativeGestures';
import {restoreCapabilityPackages} from '../../test/platformPackages';
import {renderWithTheme} from '../../test/render';
import {finger} from '../../test/responder';
import {findByTestID} from '../../test/tree';
import {motionLiveCountForTesting} from '../internal/motion/motion';
import {DRAG_SNAP_FREE} from '../platform/gestures/dragSnap';
import {ASTRYX_SPRINGS, springPhysics} from '../theme/springs';
import {CommandPalette, type CommandPaletteProps} from './CommandPalette';
import {COMMAND_PALETTE_SWIPE} from './CommandPalette.styles';
import {commandSource} from './internal/samples';
import * as revisionEpoch from '../../platform/src/revisionEpoch';

const PANEL = 600;
const mounted: ReactTestRenderer[] = [];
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

function Palette(
  props: Partial<CommandPaletteProps> & {readonly onOpen: jest.Mock},
): React.JSX.Element {
  const {onOpen, ...rest} = props;
  return (
    <CommandPalette
      id="p"
      isOpen
      onOpenChange={onOpen}
      searchSource={commandSource}
      {...rest}
    />
  );
}

function mount(path: 'native' | 'no-view') {
  const gestures = createRecordingGestures();
  gestures.state.available = path === 'native';
  const onOpen = jest.fn();
  const tree = renderWithTheme(<Palette onOpen={onOpen} />);
  mounted.push(tree);
  act(() => jest.advanceTimersByTime(1000));
  act(() =>
    findByTestID(tree.root, 'p').props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 390, height: PANEL}},
    }),
  );
  return {tree, onOpen};
}
const drag = (tree: ReactTestRenderer) =>
  tree.root.findAll(
    node =>
      (node.type as {displayName?: string}).displayName === RECORDED_DRAG_SNAP,
  )[0];
const handle = (tree: ReactTestRenderer) => findByTestID(tree.root, 'p-handle');

describe('CommandPalette sheet swipe on the native drag-and-snap view', () => {
  it('the handle strip is the view: down only, past a quarter of the panel or a flick closes, the theme’s smooth spring', () => {
    const {tree} = mount('native');
    const props = drag(tree)!.props;
    expect(props).toMatchObject({
      axis: 'vertical',
      detents: [0],
      index: 0,
      canDismiss: true,
      isEnabled: true,
    });
    expect(props.vertical).toEqual({
      before: 0,
      after: DRAG_SNAP_FREE,
      dismissBefore: Number.NaN,
      dismissAfter: PANEL * COMMAND_PALETTE_SWIPE.dismissFraction,
    });
    expect(props.metrics).toMatchObject({
      claim: COMMAND_PALETTE_SWIPE.claim,
      flickVelocity: COMMAND_PALETTE_SWIPE.dismissVelocity,
      flickMinTravel: 0,
      projectionFactor: 0,
      spring: springPhysics(ASTRYX_SPRINGS.smooth),
    });
    expect(props.y).toBeInstanceOf(Animated.Value);
    // No responder on the strip: the drag never runs in JavaScript.
    expect(handle(tree).props.onMoveShouldSetResponder).toBeUndefined();
  });

  it('a dismissal closes once, and the panel keeps going down at the finger’s speed', () => {
    const spring = jest.spyOn(Animated, 'spring');
    const {tree, onOpen} = mount('native');
    act(() =>
      drag(tree)!.props.onDismiss({axis: 'y', direction: 1, velocity: 1.1}),
    );
    // Nothing re-renders while the panel leaves (a commit would write its rest position for a frame): the palette
    // closes once the exit has settled.
    expect(onOpen).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(2000));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledWith(false);
    expect(spring).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        toValue: PANEL,
        velocity: 1100,
        useNativeDriver: true,
      }),
    );
  });

  it('on a binary without the view’s dismiss-hold feature a dismissal still closes once and carries the panel down', () => {
    jest
      .spyOn(revisionEpoch, 'hasContractFeature')
      .mockImplementation(
        (contract, feature) =>
          !(contract === 'AstryxDragSnap' && feature === 'dismiss-hold'),
      );
    const spring = jest.spyOn(Animated, 'spring');
    const {tree, onOpen} = mount('native');
    act(() =>
      drag(tree)!.props.onDismiss({axis: 'y', direction: 1, velocity: 1.1}),
    );
    act(() => jest.advanceTimersByTime(2000));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(spring).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({toValue: PANEL, velocity: 1100}),
    );
  });

  it('a dismissing drag keeps the view’s props while the panel leaves (no re-anchor stops the exit), and reopening keeps them', () => {
    const gestures = createRecordingGestures();
    gestures.state.available = true;
    let setOpen: (open: boolean) => void = () => undefined;
    function Toggled(): React.JSX.Element {
      const [open, set] = React.useState(true);
      setOpen = set;
      return (
        <Palette onOpen={jest.fn((next: boolean) => set(next))} isOpen={open} />
      );
    }
    const tree = renderWithTheme(<Toggled />);
    mounted.push(tree);
    const before = drag(tree)!.props;
    act(() =>
      drag(tree)!.props.onDismiss({axis: 'y', direction: 1, velocity: 1.1}),
    );
    const leaving = drag(tree);
    if (leaving !== undefined) {
      expect(leaving.props.isEnabled).toBe(true);
      expect(leaving.props.index).toBe(before.index);
      expect(leaving.props.vertical).toEqual(before.vertical);
    }
    act(() => setOpen(true));
    expect(drag(tree)!.props.isEnabled).toBe(true);
  });

  it('the scrim fades natively with the panel’s exit (the theme’s exit timing), before the palette closes', () => {
    const timing = jest.spyOn(Animated, 'timing');
    const {tree, onOpen} = mount('native');
    const scrim = findByTestID(tree.root, 'p-modal-scrim');
    const scrimStyle = scrim.props.style;
    act(() =>
      drag(tree)!.props.onDismiss({axis: 'y', direction: 1, velocity: 1.1}),
    );
    expect(timing).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({toValue: 0, useNativeDriver: true}),
    );
    expect(onOpen).not.toHaveBeenCalled();
    // The scrim's style is the same object: nothing re-rendered it.
    expect(findByTestID(tree.root, 'p-modal-scrim').props.style).toBe(
      scrimStyle,
    );
  });

  it('a short release settles back natively and closes nothing', () => {
    const {tree, onOpen} = mount('native');
    act(() => drag(tree)!.props.onSnap({index: 0, isChosen: true}));
    act(() => jest.advanceTimersByTime(1000));
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('an opening starts with the panel in place, whatever the last dismissal left (one native step)', () => {
    const gestures = createRecordingGestures();
    gestures.state.available = true;
    let setOpen: (open: boolean) => void = () => undefined;
    function Toggled(): React.JSX.Element {
      const [open, set] = React.useState(false);
      setOpen = set;
      return <Palette onOpen={jest.fn()} isOpen={open} />;
    }
    const tree = renderWithTheme(<Toggled />);
    mounted.push(tree);
    const timing = jest.spyOn(Animated, 'timing');
    act(() => setOpen(true));
    expect(timing).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({toValue: 0, duration: 0, useNativeDriver: true}),
    );
  });

  it('a re-render (the keyboard dock, a query) hands the view the same props', () => {
    const {tree} = mount('native');
    const before = drag(tree)!.props;
    act(() =>
      findByTestID(tree.root, 'p').props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 390, height: PANEL}},
      }),
    );
    const after = drag(tree)!.props;
    expect(after.y).toBe(before.y);
    expect(after.metrics).toBe(before.metrics);
  });
});

describe.each(['native', 'no-view'] as const)(
  'CommandPalette sheet (%s path)',
  path => {
    it('runs the path it says', () => {
      const {tree} = mount(path);
      expect(drag(tree) !== undefined).toBe(path === 'native');
    });
  },
);

describe('CommandPalette sheet swipe without the view (drawn)', () => {
  it('a shorter drag does not close', () => {
    const short = mount('no-view');
    finger(handle(short.tree), 100, 20).drag(100, 120, 800).release();
    expect(short.onOpen).not.toHaveBeenCalled();
  });

  it('a drag down past a quarter of the panel closes', () => {
    const far = mount('no-view');
    finger(handle(far.tree), 100, 20)
      // PanResponder counts from the grant (the first of the drag's 8 steps), so the finger goes a step past the line.
      .drag(100, 20 + PANEL * COMMAND_PALETTE_SWIPE.dismissFraction + 40, 800)
      .release();
    expect(far.onOpen).toHaveBeenCalledWith(false);
  });

  it('a flick closes sooner', () => {
    const {tree, onOpen} = mount('no-view');
    finger(handle(tree), 100, 20).drag(100, 80, 30, 3).release();
    expect(onOpen).toHaveBeenCalledWith(false);
  });
});
