// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The drawn BottomSheet on the native drag-and-snap view (platform/gestures dragSnap, stage 2): with the
 * platform's `DragSnapView`, the panel's content sits in the native view, which gets the sheet's detents, edges,
 * numbers and its offset to drive; the responder drag is off and the content's scroll view stays on (the native view
 * hands the drag to and from it). The view's events move the sheet's state (a chosen stop reports onDetentChange and
 * plays the select haptic; a dismissal closes it; an attempt reports onDismissAttempt), and the screen reader's height
 * steps and detentIndex become snapTo commands. Without the view the drawn drag stays (the fallback). Render-model
 * facts with a recording host (test/nativeGestures); the native view's own behaviour is device evidence.
 */
import React from 'react';
import {Dimensions, Keyboard, Text} from 'react-native';
import type {KeyboardEvent} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {createRecordingPlatform} from '../../test/capabilities';
import {
  createRecordingGestures,
  RECORDED_DRAG_SNAP,
} from '../../test/nativeGestures';
import {restoreCapabilityPackages} from '../../test/platformPackages';
import {renderWithTheme} from '../../test/render';
import {findByTestID, queryByTestID} from '../../test/tree';
import {AstryxCapabilitiesProvider} from '../platform/capabilities/context';
import type {HapticEvent} from '../platform/capabilities/types';
import {
  DRAG_SNAP_FREE,
  DRAG_SNAP_UNBOUNDED,
} from '../platform/gestures/dragSnap';
import {BottomSheet, type BottomSheetProps} from './BottomSheet';
import {
  SHEET_DETENTS,
  SHEET_HEIGHT_FRACTION,
  SHEET_SWIPE,
} from './BottomSheet.styles';
import {detentOffsets, dismissOffset} from './internal/detents';

jest.mock('../internal/nativeDriver', () => ({USE_NATIVE_DRIVER: false}));

const H = Dimensions.get('window').height;
const TALL = H * SHEET_HEIGHT_FRACTION.tall;

const mounted: ReactTestRenderer[] = [];
const restores: Array<() => void> = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  restores.splice(0).forEach(restore => restore());
  restoreCapabilityPackages();
  jest.restoreAllMocks();
});

function mount(
  props: Partial<BottomSheetProps> = {},
  gestures = createRecordingGestures(),
) {
  const onOpenChange = jest.fn();
  const played: HapticEvent[] = [];
  // The haptics the sheet sends to the platform (the module is absent in Jest, so it plays nothing; onHaptic records
  // what the library asked for once the module is scripted available).
  const recordingHaptics = createRecordingPlatform();
  const tree = renderWithTheme(
    <AstryxCapabilitiesProvider onHaptic={event => played.push(event)}>
      <BottomSheet
        id="s"
        label="Route"
        isOpen
        onOpenChange={onOpenChange}
        height="tall"
        snapPoints={[0.5]}
        detentIndex={0}
        {...props}>
        <Text>Body</Text>
      </BottomSheet>
    </AstryxCapabilitiesProvider>,
  );
  restores.push(recordingHaptics.restore);
  mounted.push(tree);
  act(() => jest.runAllTimers());
  return {tree, onOpenChange, gestures, played};
}
const host = (tree: ReactTestRenderer): ReactTestInstance =>
  findByTestID(tree.root, 's-drag');
const hostProps = (tree: ReactTestRenderer) =>
  host(tree).props.hostProps as Record<string, unknown>;
const recorded = (tree: ReactTestRenderer) =>
  tree.root.findAll(
    node =>
      (node.type as {displayName?: string}).displayName === RECORDED_DRAG_SNAP,
  )[0]!;

describe('BottomSheet on the native drag-and-snap view', () => {
  it('hands the native view the sheet’s detents, edges and numbers, and its offset to drive', () => {
    const {tree} = mount();
    const offsets = detentOffsets(TALL, [0.5], H);
    const props = hostProps(tree);
    expect(props).toMatchObject({
      axis: 'vertical',
      detents: offsets,
      index: 0,
      canDismiss: true,
      isScrollHandoff: true,
      isEnabled: true,
    });
    expect(props.vertical).toEqual({
      before: expect.any(Number),
      after: DRAG_SNAP_FREE,
      dismissBefore: Number.NaN,
      dismissAfter: dismissOffset(offsets, TALL),
    });
    expect(props.metrics).toMatchObject({
      claim: SHEET_SWIPE.claim,
      projectionFactor: SHEET_DETENTS.projectionFactor,
      projectionMinTravel: SHEET_DETENTS.projectionMinTravel,
      stepPerFling: true,
      rubberDimension: TALL,
    });
    expect(props.y).toBeDefined();
    // The responder drag is off; the content's scroll view stays on (and nests on Android).
    expect(
      findByTestID(tree.root, 's').props.onMoveShouldSetResponderCapture,
    ).toBeUndefined();
    expect(
      findByTestID(tree.root, 's-handle').props.onStartShouldSetResponder,
    ).toBeUndefined();
    const scroll = tree.root.findAll(
      node =>
        typeof node.props.scrollEnabled === 'boolean' &&
        typeof node.props.onContentSizeChange === 'function',
    )[0]!;
    expect(scroll.props.scrollEnabled).toBe(true);
    expect(scroll.props.nestedScrollEnabled).toBe(true);
    // No JavaScript scroll handler: the native view hands the drag to and from the content natively.
    expect(scroll.props.onScroll).toBeUndefined();
  });

  it('an undismissable sheet rubber-bands below its lowest stop without limit and reports an attempt', () => {
    const onDismissAttempt = jest.fn();
    const {tree, onOpenChange} = mount({purpose: 'form', onDismissAttempt});
    expect(hostProps(tree)).toMatchObject({canDismiss: false});
    expect((hostProps(tree).vertical as {after: number}).after).toBe(
      DRAG_SNAP_UNBOUNDED,
    );
    act(() => (recorded(tree).props.onDismissAttempt as () => void)());
    expect(onDismissAttempt).toHaveBeenCalledTimes(1);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('a drag onto another stop reports onDetentChange and plays select; a dismissal closes the sheet', () => {
    const onDetentChange = jest.fn();
    const {tree, onOpenChange, played} = mount({onDetentChange});
    // The host's events are one object each (the platform's principle 9).
    act(() =>
      (
        recorded(tree).props.onDragStateChange as (event: {
          state: string;
          axis: 'y';
        }) => void
      )({state: 'dragging', axis: 'y'}),
    );
    act(() =>
      (
        recorded(tree).props.onSnap as (event: {
          index: number;
          isChosen: boolean;
        }) => void
      )({index: 1, isChosen: true}),
    );
    expect(onDetentChange).toHaveBeenCalledWith(1);
    expect(played.map(event => event.kind)).toContain('selection');
    expect(hostProps(tree).index).toBe(1);
    // A stop the app asked for (not chosen) is not reported back.
    act(() =>
      (
        recorded(tree).props.onSnap as (event: {
          index: number;
          isChosen: boolean;
        }) => void
      )({index: 0, isChosen: false}),
    );
    expect(onDetentChange).toHaveBeenCalledTimes(1);
    act(() =>
      (
        recorded(tree).props.onDismiss as (event: {
          axis: string;
          direction: number;
        }) => void
      )({axis: 'y', direction: 1}),
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('the screen reader’s height steps and a new detentIndex become snapTo commands', () => {
    const gestures = createRecordingGestures();
    let setIndex!: (index: number) => void;
    function Harness() {
      const [index, set] = React.useState(0);
      setIndex = set;
      return (
        <BottomSheet
          id="s"
          label="Route"
          isOpen
          onOpenChange={() => undefined}
          height="tall"
          snapPoints={[0.5]}
          detentIndex={index}>
          <Text>Body</Text>
        </BottomSheet>
      );
    }
    const tree = renderWithTheme(<Harness />);
    mounted.push(tree);
    act(() => jest.runAllTimers());
    act(() => setIndex(1));
    expect(gestures.dragCommands).toContainEqual({
      command: 'snapTo',
      index: 1,
      animated: true,
    });
    gestures.dragCommands.length = 0;
    act(() =>
      findByTestID(tree.root, 's-height').props.onAccessibilityAction({
        nativeEvent: {actionName: 'increment'},
      }),
    );
    expect(gestures.dragCommands).toContainEqual({
      command: 'snapTo',
      index: 0,
      animated: true,
    });
  });

  it('a detentIndex in the same commit as new stops rides the index prop, and a snap nobody chose does not undo it', () => {
    const gestures = createRecordingGestures();
    let setShape!: (shape: Partial<BottomSheetProps>) => void;
    function Harness() {
      const [shape, set] = React.useState<Partial<BottomSheetProps>>({
        height: 'hug',
      });
      setShape = set;
      return (
        <BottomSheet
          id="s"
          label="Route"
          isOpen
          onOpenChange={() => undefined}
          {...shape}>
          <Text>Body</Text>
        </BottomSheet>
      );
    }
    const tree = renderWithTheme(<Harness />);
    mounted.push(tree);
    act(() => jest.runAllTimers());
    expect((hostProps(tree).detents as number[]).length).toBe(1);
    gestures.dragCommands.length = 0;
    // hug → tall with a snap point and detentIndex 1, all in one commit (Android ran a snapTo here before the props,
    // against the single old detent, and its clamped snap(0) won).
    act(() => setShape({height: 'tall', snapPoints: [0.5], detentIndex: 1}));
    expect(hostProps(tree).detents).toEqual(detentOffsets(TALL, [0.5], H));
    expect(hostProps(tree).index).toBe(1);
    expect(
      gestures.dragCommands.filter(command => command.command === 'snapTo'),
    ).toEqual([]);
    // A stale snap the person did not choose (a command clamped against old detents) leaves the requested stop.
    act(() =>
      (
        recorded(tree).props.onSnap as (event: {
          index: number;
          isChosen: boolean;
        }) => void
      )({index: 0, isChosen: false}),
    );
    expect(hostProps(tree).index).toBe(1);
    // New snap points with the same count and a new detentIndex: again the prop, no command.
    act(() => setShape({height: 'tall', snapPoints: [0.4], detentIndex: 0}));
    expect(hostProps(tree).detents).toEqual(detentOffsets(TALL, [0.4], H));
    expect(hostProps(tree).index).toBe(0);
    expect(
      gestures.dragCommands.filter(command => command.command === 'snapTo'),
    ).toEqual([]);
    // Same stops, a new detentIndex: still the animated command.
    act(() => setShape({height: 'tall', snapPoints: [0.4], detentIndex: 1}));
    expect(gestures.dragCommands).toContainEqual({
      command: 'snapTo',
      index: 1,
      animated: true,
    });
    // A stop the person chooses still wins.
    act(() =>
      (
        recorded(tree).props.onSnap as (event: {
          index: number;
          isChosen: boolean;
        }) => void
      )({index: 0, isChosen: true}),
    );
    expect(hostProps(tree).index).toBe(0);
  });

  it("a footer sheet: the keyboard raising or restoring it waits for a native drag's release; a native snap the person chose while raised is kept on hide", () => {
    const gestures = createRecordingGestures();
    const registered = new Map<string, Set<(event: KeyboardEvent) => void>>();
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((
      name: string,
      listener: (event: KeyboardEvent) => void,
    ) => {
      const set = registered.get(name) ?? new Set();
      set.add(listener);
      registered.set(name, set);
      return {remove: () => set.delete(listener)};
    }) as never);
    const emit = (name: string, event: Partial<KeyboardEvent>) =>
      act(() =>
        registered
          .get(name)
          ?.forEach(listener => listener(event as KeyboardEvent)),
      );
    const {tree} = mount(
      {detentIndex: 1, footer: <Text>Reply</Text>},
      gestures,
    );
    gestures.dragCommands.length = 0;
    const dragState = (state: string) =>
      act(() =>
        (
          recorded(tree).props.onDragStateChange as (event: {
            state: string;
            axis: 'y';
          }) => void
        )({state, axis: 'y'}),
      );
    const snap = (index: number, isChosen: boolean) =>
      act(() =>
        (
          recorded(tree).props.onSnap as (event: {
            index: number;
            isChosen: boolean;
          }) => void
        )({index, isChosen}),
      );
    // Keyboard up mid-drag: no snapTo under the finger, through the release's settle, until the drag's snap; then applied.
    dragState('dragging');
    emit('keyboardWillShow', {
      endCoordinates: {screenX: 0, screenY: H - 300, width: 400, height: 300},
      duration: 250,
    });
    expect(
      gestures.dragCommands.filter(entry => entry.command === 'snapTo'),
    ).toHaveLength(0);
    dragState('settling');
    dragState('idle');
    expect(
      gestures.dragCommands.filter(entry => entry.command === 'snapTo'),
    ).toHaveLength(0);
    snap(1, true);
    expect(gestures.dragCommands).toContainEqual({
      command: 'snapTo',
      index: 0,
      animated: true,
    });
    snap(0, false);
    gestures.dragCommands.length = 0;
    // The person drags to the half stop and back to the top (chosen snaps): the hide restores nothing.
    snap(1, true);
    snap(0, true);
    emit('keyboardWillHide', {duration: 250});
    expect(
      gestures.dragCommands.filter(entry => entry.command === 'snapTo'),
    ).toHaveLength(0);
  });

  it("native event order: a keyboard hide during a drag waits through 'settling' and 'idle' for the snap; the person's chosen stop wins and is reported", () => {
    const gestures = createRecordingGestures();
    const registered = new Map<string, Set<(event: KeyboardEvent) => void>>();
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((
      name: string,
      listener: (event: KeyboardEvent) => void,
    ) => {
      const set = registered.get(name) ?? new Set();
      set.add(listener);
      registered.set(name, set);
      return {remove: () => set.delete(listener)};
    }) as never);
    const emit = (name: string, event: Partial<KeyboardEvent>) =>
      act(() =>
        registered
          .get(name)
          ?.forEach(listener => listener(event as KeyboardEvent)),
      );
    const onDetentChange = jest.fn();
    const {tree} = mount(
      {detentIndex: 1, footer: <Text>Reply</Text>, onDetentChange},
      gestures,
    );
    const dragState = (state: string) =>
      act(() =>
        (
          recorded(tree).props.onDragStateChange as (event: {
            state: string;
            axis: 'y';
          }) => void
        )({state, axis: 'y'}),
      );
    const snap = (index: number, isChosen: boolean) =>
      act(() =>
        (
          recorded(tree).props.onSnap as (event: {
            index: number;
            isChosen: boolean;
          }) => void
        )({index, isChosen}),
      );
    // Raised by the keyboard (a command settle: settling, idle, a non-chosen snap).
    emit('keyboardWillShow', {
      endCoordinates: {screenX: 0, screenY: H - 300, width: 400, height: 300},
      duration: 250,
    });
    expect(gestures.dragCommands).toContainEqual({
      command: 'snapTo',
      index: 0,
      animated: true,
    });
    dragState('settling');
    dragState('idle');
    snap(0, false);
    gestures.dragCommands.length = 0;
    // The person drags; the keyboard hides mid-drag; the release settles to their stop (1).
    dragState('dragging');
    emit('keyboardWillHide', {duration: 250});
    dragState('settling');
    expect(
      gestures.dragCommands.filter(entry => entry.command === 'snapTo'),
    ).toHaveLength(0);
    dragState('idle');
    expect(
      gestures.dragCommands.filter(entry => entry.command === 'snapTo'),
    ).toHaveLength(0);
    snap(1, true);
    // Their stop wins: no restore command, and it is reported.
    expect(
      gestures.dragCommands.filter(entry => entry.command === 'snapTo'),
    ).toHaveLength(0);
    expect(onDetentChange).toHaveBeenLastCalledWith(1);
  });

  it("a pan that ends with no snap ('idle' alone: a content scroll the view passes through, a dismiss release) does not leave the keyboard raise switched off", () => {
    const gestures = createRecordingGestures();
    const registered = new Map<string, Set<(event: KeyboardEvent) => void>>();
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((
      name: string,
      listener: (event: KeyboardEvent) => void,
    ) => {
      const set = registered.get(name) ?? new Set();
      set.add(listener);
      registered.set(name, set);
      return {remove: () => set.delete(listener)};
    }) as never);
    const emit = (name: string, event: Partial<KeyboardEvent>) =>
      act(() =>
        registered
          .get(name)
          ?.forEach(listener => listener(event as KeyboardEvent)),
      );
    let setOpen!: (open: boolean) => void;
    function Harness() {
      const [isOpen, set] = React.useState(true);
      setOpen = set;
      return (
        <BottomSheet
          id="s"
          label="Route"
          isOpen={isOpen}
          onOpenChange={set}
          height="tall"
          snapPoints={[0.5]}
          detentIndex={1}
          footer={<Text>Reply</Text>}>
          <Text>Body</Text>
        </BottomSheet>
      );
    }
    const tree = renderWithTheme(<Harness />);
    mounted.push(tree);
    act(() => jest.runAllTimers());
    const dragState = (state: string) =>
      act(() =>
        (
          recorded(tree).props.onDragStateChange as (event: {
            state: string;
            axis: 'y';
          }) => void
        )({state, axis: 'y'}),
      );
    gestures.dragCommands.length = 0;
    // A content scroll: 'dragging' then 'idle', no snap.
    dragState('dragging');
    dragState('idle');
    act(() => jest.runOnlyPendingTimers());
    emit('keyboardWillShow', {
      endCoordinates: {screenX: 0, screenY: H - 300, width: 400, height: 300},
      duration: 250,
    });
    expect(gestures.dragCommands).toContainEqual({
      command: 'snapTo',
      index: 0,
      animated: true,
    });
    // A dismiss release ('dragging', 'idle', onDismiss), then the sheet opens again at the half stop: the raise still works.
    emit('keyboardWillHide', {duration: 250});
    dragState('dragging');
    dragState('idle');
    act(() => (recorded(tree).props.onDismiss as () => void)?.());
    act(() => jest.runAllTimers());
    act(() => setOpen(true));
    act(() => jest.runAllTimers());
    gestures.dragCommands.length = 0;
    emit('keyboardWillShow', {
      endCoordinates: {screenX: 0, screenY: H - 300, width: 400, height: 300},
      duration: 250,
    });
    expect(gestures.dragCommands).toContainEqual({
      command: 'snapTo',
      index: 0,
      animated: true,
    });
  });

  it('falls back to the drawn drag when the engine is unavailable', () => {
    const gestures = createRecordingGestures();
    gestures.state.available = false;
    const {tree} = mount({}, gestures);
    expect(queryByTestID(tree.root, 's-drag')).toBeNull();
    expect(
      typeof findByTestID(tree.root, 's').props.onMoveShouldSetResponderCapture,
    ).toBe('function');
  });
});
