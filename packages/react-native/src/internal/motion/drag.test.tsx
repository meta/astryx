// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The drag spec (internal/motion/drag): its compilation onto the native drag-and-snap view's props, and the hook that
 * binds it to a component (the view writes the component's roots; JavaScript hears milestones and writes only through
 * the commands). Render-model facts with a stand-in view, not device feel.
 */
import React from 'react';
import {Animated, View} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import type {
  NativeDragSnapHandle,
  NativeDragSnapProps,
} from '../../../platform/src/index';
import {renderWithTheme} from '../../../test/render';
import {ASTRYX_SPRINGS, springPhysics} from '../../theme/springs';
import {
  compileDragSpec,
  motionLiveCountForTesting,
  resolveMotionTransitions,
  useMotionDrag,
  useMotionValue,
} from './motion';
import type {MotionDrag, MotionDragEvents, MotionDragSpec} from './motion';
import {animatedNodeOf} from './motionValue';

const transitions = (reduced = false) =>
  resolveMotionTransitions({
    durations: {fast: 175, medium: 410, slow: 975, exit: 175},
    easeStandard: [0.24, 1, 0.4, 1],
    reduced,
  });

const SPEC: MotionDragSpec = {
  axis: 'either',
  verticalIntent: 1.2,
  claim: 8,
  detents: [0],
  rest: 0,
  x: {before: 'free', after: 'free', dismissBefore: -120, dismissAfter: 120},
  y: {before: 'held', after: {rubber: 24}, dismissAfter: 48},
  rubber: {dimension: 300, coefficient: 0.55},
  dismissFlick: {velocity: 1.2, minTravel: 48},
  settle: transitions().spring('quick', {overshootClamping: true}),
};

const CONTEXT = {isRTL: false, isReduceMotion: false};

describe('compileDragSpec', () => {
  it('compiles the spec onto the view’s props one to one', () => {
    const view = compileDragSpec(SPEC, CONTEXT);
    expect(view).toEqual({
      axis: 'either',
      detents: [0],
      index: 0,
      horizontal: {
        before: -1,
        after: -1,
        dismissBefore: -120,
        dismissAfter: 120,
      },
      vertical: {before: 0, after: 24, dismissBefore: NaN, dismissAfter: 48},
      canDismiss: true,
      isReduceMotion: false,
      isEnabled: true,
      isRTL: false,
      isScrollHandoff: false,
      metrics: {
        claim: 8,
        verticalIntent: 1.2,
        projectionFactor: 0,
        projectionMinTravel: 0,
        stepPerFling: false,
        flickVelocity: 1.2,
        flickMinTravel: 48,
        rubberDimension: 300,
        rubberCoefficient: 0.55,
        spring: springPhysics(ASTRYX_SPRINGS.quick),
      },
    });
  });

  it('axis names, defaults and an unbounded rubber band', () => {
    const view = compileDragSpec(
      {
        axis: 'y',
        detents: [0, 200, 400],
        rest: 2,
        y: {before: {rubber: Infinity}, after: {rubber: 0}},
        release: {project: {factor: 0.16, minTravel: 48}, stepPerFling: true},
        canDismiss: false,
        isEnabled: false,
        isScrollHandoff: true,
        settle: transitions().spring('smooth'),
      },
      {isRTL: true, isReduceMotion: false},
    );
    expect(view.axis).toBe('vertical');
    expect(view.index).toBe(2);
    expect(view.vertical).toEqual({
      before: 1e9,
      after: 0,
      dismissBefore: NaN,
      dismissAfter: NaN,
    });
    // An axis the spec leaves out is held both ways with no dismissal.
    expect(view.horizontal).toEqual({
      before: 0,
      after: 0,
      dismissBefore: NaN,
      dismissAfter: NaN,
    });
    expect(view.metrics).toMatchObject({
      claim: 6,
      verticalIntent: 1,
      projectionFactor: 0.16,
      projectionMinTravel: 48,
      stepPerFling: true,
      flickVelocity: 0,
      rubberDimension: 0,
      rubberCoefficient: 0.55,
    });
    expect(view).toMatchObject({
      canDismiss: false,
      isEnabled: false,
      isScrollHandoff: true,
      isRTL: true,
    });
    expect(compileDragSpec({...SPEC, axis: 'x'}, CONTEXT).axis).toBe(
      'horizontal',
    );
  });

  it('Reduce Motion: the theme’s jump makes the view land at once; the setting alone does too', () => {
    const reduced = compileDragSpec(
      {...SPEC, settle: transitions(true).spring('quick')},
      CONTEXT,
    );
    expect(reduced.isReduceMotion).toBe(true);
    expect(reduced.metrics.spring).toEqual(
      springPhysics(ASTRYX_SPRINGS.smooth),
    );
    expect(
      compileDragSpec(SPEC, {isRTL: false, isReduceMotion: true})
        .isReduceMotion,
    ).toBe(true);
  });

  it('a step flick and a timed move (the theme’s timing as its bezier) compile onto the view’s metrics', () => {
    const view = compileDragSpec(
      {
        ...SPEC,
        release: {flick: {velocity: 0.125}},
        move: transitions().timing('fast'),
        isMoveSettle: true,
      },
      CONTEXT,
    );
    expect(view.metrics).toMatchObject({
      stepFlickVelocity: 0.125,
      stepFlickMinTravel: 0,
      move: {durationMs: 175, easing: [0.24, 1, 0.4, 1], isSettle: true},
    });
    // A spring or Reduce Motion's jump as `move`: no timed move (snapTo springs; the view lands at once).
    expect(
      compileDragSpec({...SPEC, move: transitions().spring('quick')}, CONTEXT)
        .metrics.move,
    ).toBeUndefined();
    expect(
      compileDragSpec(
        {...SPEC, move: transitions(true).timing('fast')},
        CONTEXT,
      ).metrics.move,
    ).toBeUndefined();
    expect(compileDragSpec(SPEC, CONTEXT).metrics).not.toHaveProperty(
      'stepFlickVelocity',
    );
  });

  it('refuses a settle that is not a spring (the view settles from the release velocity)', () => {
    expect(() =>
      compileDragSpec({...SPEC, settle: transitions().timing('fast')}, CONTEXT),
    ).toThrow(/spring/);
    expect(() =>
      compileDragSpec(
        {...SPEC, settle: transitions().decay({velocity: 1})},
        CONTEXT,
      ),
    ).toThrow(/spring/);
  });
});

describe('useMotionDrag', () => {
  const mounted: ReactTestRenderer[] = [];
  afterEach(() => {
    act(() => mounted.splice(0).forEach(tree => tree.unmount()));
    expect(motionLiveCountForTesting()).toEqual({
      values: 0,
      mappings: 0,
      animations: 0,
    });
  });

  const seen: {props: NativeDragSnapProps | null} = {props: null};
  const commands: Array<[string, unknown]> = [];
  /** A stand-in drag-and-snap view: records its props, takes the commands. */
  function StandInView(props: NativeDragSnapProps): React.JSX.Element {
    seen.props = props;
    React.useImperativeHandle(
      props.ref as React.Ref<NativeDragSnapHandle>,
      () =>
        ({
          snapTo: (options: unknown) => commands.push(['snapTo', options]),
          placeAt: (options: unknown) => commands.push(['placeAt', options]),
        }) as unknown as NativeDragSnapHandle,
    );
    return <View>{props.children}</View>;
  }

  let api: MotionDrag | null = null;
  let roots: {x: unknown; progress: unknown} | null = null;
  function Dragged({
    spec,
    events,
  }: {
    spec: MotionDragSpec;
    events: MotionDragEvents;
  }): React.JSX.Element {
    const x = useMotionValue(0);
    const progress = useMotionValue(0);
    roots = {x, progress};
    const drag = useMotionDrag(spec, {x, progress}, events);
    api = drag;
    return <StandInView {...drag.viewProps} />;
  }

  let setEvents: ((events: MotionDragEvents) => void) | null = null;
  /** Holds the events in state, so a test re-renders the dragged component inside the same theme. */
  function Host({initial}: {initial: MotionDragEvents}): React.JSX.Element {
    const [events, set] = React.useState(initial);
    setEvents = set;
    return <Dragged spec={SPEC} events={events} />;
  }
  function mount(events: MotionDragEvents = {}) {
    const tree = renderWithTheme(<Host initial={events} />);
    mounted.push(tree);
    return tree;
  }

  it('gives the view the compiled spec and the component’s roots to write (no other value)', () => {
    mount();
    const props = seen.props!;
    expect(props).toMatchObject(compileDragSpec(SPEC, CONTEXT));
    expect(props.x).toBe(animatedNodeOf(roots!.x as never));
    expect(props.progress).toBe(animatedNodeOf(roots!.progress as never));
    expect(props.y).toBeUndefined();
    expect(props.x).toBeInstanceOf(Animated.Value);
    expect(api!.values.x).toBe(roots!.x);
  });

  it('forwards the milestones to the latest events; the dismiss velocity reads 0 when the view sends none', () => {
    const first = {onDismiss: jest.fn(), onSnap: jest.fn()};
    mount(first);
    const later = {
      onDismiss: jest.fn(),
      onSnap: jest.fn(),
      onStateChange: jest.fn(),
      onThreshold: jest.fn(),
      onDismissAttempt: jest.fn(),
    };
    act(() => setEvents!(later));
    const props = seen.props!;
    act(() => props.onDismiss!({axis: 'y', direction: 1, velocity: 1.25}));
    act(() =>
      props.onDismiss!({axis: 'x', direction: -1, velocity: Number.NaN}),
    );
    act(() => props.onSnap!({index: 0, isChosen: true}));
    act(() => props.onDragStateChange!({state: 'dragging', axis: 'x'}));
    act(() => props.onThresholdCross!({target: 'dismiss', axis: 'x'}));
    act(() => props.onDismissAttempt!({}));
    expect(first.onDismiss).not.toHaveBeenCalled();
    expect(later.onDismiss).toHaveBeenNthCalledWith(1, {
      axis: 'y',
      direction: 1,
      velocity: 1.25,
    });
    expect(later.onDismiss).toHaveBeenNthCalledWith(2, {
      axis: 'x',
      direction: -1,
      velocity: 0,
    });
    expect(later.onSnap).toHaveBeenCalledWith({index: 0, isChosen: true});
    expect(later.onStateChange).toHaveBeenCalledWith({
      state: 'dragging',
      axis: 'x',
    });
    expect(later.onThreshold).toHaveBeenCalledWith({
      target: 'dismiss',
      axis: 'x',
    });
    expect(later.onDismissAttempt).toHaveBeenCalledTimes(1);
  });

  it('a re-render with the same spec hands the view the same props object', () => {
    mount();
    const before = seen.props;
    act(() => setEvents!({onSnap: () => undefined}));
    const after = seen.props!;
    expect(after.metrics).toBe(before!.metrics);
    expect(after.x).toBe(before!.x);
    expect(after.onDismiss).toBe(before!.onDismiss);
  });

  it('the commands are the only writes: they reach the view', () => {
    mount();
    commands.length = 0;
    act(() => api!.snapTo({index: 0, isAnimated: false}));
    act(() => api!.placeAt({position: 12, index: 0}));
    expect(commands).toEqual([
      ['snapTo', {index: 0, isAnimated: false}],
      ['placeAt', {position: 12, index: 0}],
    ]);
  });
});
