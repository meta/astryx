// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Item swipe actions (internal/swipe). These tests drive the row's responder handlers through a model of React
 * Native's negotiation (test/responder.ts) with PanResponder computing its gesture from the touch history. They check
 * what the views claim and set (the responder, the row's translation, the accessibility actions), not what VoiceOver
 * or TalkBack do, how the gesture feels or what a device draws.
 */
import React from 'react';
import {Animated, I18nManager, StyleSheet, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {renderWithTheme} from '../../test/render';
import {finger} from '../../test/responder';
import {ModelScrollView, nativeScrollView} from '../../test/scrollModel';
import {findByTestID, findByText, press, queryByTestID} from '../../test/tree';
import {LayerProvider} from '../Layer/LayerProvider';
import {
  createGestureOwnerRegistry,
  GestureOwnerContext,
  GestureOwnerProvider,
} from '../platform/gestureOwner';
import {useScrollGestureOwner} from '../platform/dragOwner';
import {GestureOwnerViewProvider} from '../platform/gestureOwnerView';
import type {OwnerViewProps} from '../../platform/src/index';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {ListItem} from '../List/ListItem';
import {
  commitPoint,
  swipeAxis,
  swipeOffset,
  swipeRelease,
} from './internal/swipe';
import {Button} from '../Button/Button';
import {Item} from './Item';
import {BackGestureView} from '../../platform/src/BackGestureView';
import {ASTRYX_SPRINGS, springPhysics} from '../theme/springs';
import {ITEM_SWIPE} from './Item.styles';
import type {ItemSwipeAction} from './itemSwipe';

// The test renderer has no native animation driver: a natively driven value never re-renders the view it moves.
jest.mock('../internal/nativeDriver', () => ({USE_NATIVE_DRIVER: false}));

const ROW = 300;
const PANEL = 144;

const mounted: renderer.ReactTestRenderer[] = [];
function mount(node: React.ReactElement) {
  const tree = renderWithTheme(node);
  mounted.push(tree);
  return tree;
}
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  jest.restoreAllMocks();
});

const layoutEvent = (width: number, height = 48) => ({
  nativeEvent: {layout: {x: 0, y: 0, width, height}},
});

/** Lays out the swipe frame (ROW wide) and every panel's entries (PANEL wide), as onLayout would on a device. */
function layout(tree: renderer.ReactTestRenderer, id: string) {
  act(() =>
    findByTestID(tree.root, `${id}-swipe`).props.onLayout(layoutEvent(ROW)),
  );
  for (const side of ['leading', 'trailing']) {
    const panel = queryByTestID(tree.root, `${id}-swipe-${side}`);
    const row = panel?.findAll(
      node =>
        typeof node.type === 'string' &&
        typeof node.props.onLayout === 'function',
    )[0];
    if (row) {
      act(() => row.props.onLayout(layoutEvent(PANEL)));
    }
  }
}
const translateX = (tree: renderer.ReactTestRenderer, id: string) => {
  const transform = (StyleSheet.flatten(
    findByTestID(tree.root, `${id}-swipe-row`).props.style,
  )?.transform ?? []) as Array<Record<string, number>>;
  return transform.find(entry => 'translateX' in entry)?.translateX ?? 0;
};
const settle = () => act(() => jest.advanceTimersByTime(3000));

/**
 * A recording touch frame (what a native bridge's gesture-owner view receives): the last `backGesture` each frame was
 * rendered with, by testID. Without a bridge the frame is a plain View, which drops the declaration.
 */
function recordingFrames() {
  const declared = new Map<string, string | undefined>();
  const edgeOwners = new Set<string>();
  function Frame({
    backGesture,
    owns: _owns,
    releasesScroll: _releasesScroll,
    ownsEdge,
    depth: _depth,
    ...props
  }: OwnerViewProps) {
    if (props.testID !== undefined) {
      declared.set(props.testID, backGesture);
    }
    if (props.testID !== undefined && ownsEdge === true) {
      edgeOwners.add(props.testID);
    }
    return <View {...props} />;
  }
  return {declared, edgeOwners, Frame};
}
const label = (
  tree: renderer.ReactTestRenderer,
  words: string,
): ReactTestInstance => findByText(tree.root, words);

function actions(
  overrides: Partial<
    Record<'unread' | 'flag' | 'archive', Partial<ItemSwipeAction>>
  > = {},
) {
  const fired: string[] = [];
  const entry = (
    name: 'unread' | 'flag' | 'archive',
    base: ItemSwipeAction,
  ): ItemSwipeAction => ({
    ...base,
    onActivate: () => {
      fired.push(name);
    },
    ...overrides[name],
  });
  return {
    fired,
    swipeActions: {
      leading: [
        entry('unread', {
          label: 'Unread',
          variant: 'accent',
          onActivate: () => undefined,
        }),
      ],
      trailing: [
        entry('flag', {
          label: 'Flag',
          variant: 'neutral',
          onActivate: () => undefined,
        }),
        entry('archive', {
          label: 'Archive',
          variant: 'destructive',
          hasRemoval: true,
          onActivate: () => undefined,
        }),
      ],
    },
  };
}

describe('Item swipe decisions (core useSwipeAction numbers)', () => {
  it('decides the axis once, just past the touch slop; only a drag more horizontal than vertical is the row’s', () => {
    const slop = neutralTheme.light.space.s2;
    expect(swipeAxis(slop, 0, slop)).toBe('pending'); // at the slop nothing is decided, as for the doc site's stack
    expect(swipeAxis(-slop, slop, slop)).toBe('pending');
    expect(swipeAxis(slop + 1, 0, slop)).toBe('horizontal');
    expect(swipeAxis(-11, 10, slop)).toBe('horizontal');
    expect(swipeAxis(10, 10, slop)).toBe('vertical'); // a tie is the scroller's
    expect(swipeAxis(4, -12, slop)).toBe('vertical');
  });

  it('commits past the panel + 48 or half the row; resists 0.35 past it; rests past half the panel; a fling fires', () => {
    expect(commitPoint(PANEL, ROW)).toBe(PANEL + 48);
    expect(commitPoint(40, ROW)).toBe(ROW / 2);
    expect(swipeOffset(100, 192)).toBe(100);
    expect(swipeOffset(292, 192)).toBeCloseTo(192 + 100 * 0.35);
    const release = (
      raw: number,
      velocity = 0,
      behavior: 'reveal' | 'commit' = 'reveal',
    ) =>
      swipeRelease({raw, velocity, panelWidth: PANEL, commitPx: 192, behavior});
    expect(release(71)).toBe('close');
    expect(release(72)).toBe('rest');
    expect(release(191)).toBe('rest');
    expect(release(192)).toBe('fire');
    expect(release(44, 0.6)).toBe('fire');
    expect(release(43, 2)).toBe('close'); // a flick shorter than 44 dp is not a fling
    expect(release(100, 0.59)).toBe('rest');
    expect(release(100, 0, 'commit')).toBe('close'); // commit never rests
  });
});

describe('Item swipe gesture', () => {
  it('a horizontal drag on a pressable row takes the touch from the press (cancelled), follows the finger and rests open past half the panel', () => {
    const onClick = jest.fn();
    const {fired, swipeActions} = actions();
    const tree = mount(
      <Item
        id="i"
        label="Report"
        onClick={onClick}
        swipeActions={swipeActions}
      />,
    );
    layout(tree, 'i');
    const touch = finger(label(tree, 'Report'), 200, 100);
    expect(touch.responder()?.props.testID).toBe('i'); // the Pressable takes the touch start
    touch.move(194, 101); // inside the axis lock: nothing decided
    expect(touch.responder()?.props.testID).toBe('i');
    touch.move(185, 102);
    expect(touch.responder()?.props.testID).toBe('i-swipe');
    touch.drag(100, 104, 400);
    expect(translateX(tree, 'i')).toBe(-100);
    touch.release();
    settle();
    expect(translateX(tree, 'i')).toBe(-PANEL);
    expect(onClick).not.toHaveBeenCalled();
    expect(fired).toEqual([]);
    // Resting open: the entries are real buttons; the panel stays hidden from assistive technology.
    const panel = findByTestID(tree.root, 'i-swipe-trailing');
    expect(panel.props.accessibilityElementsHidden).toBe(true);
    expect(panel.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(panel.props.pointerEvents).toBe('box-none');
    press(findByTestID(tree.root, 'i-swipe-trailing-0'));
    settle();
    expect(fired).toEqual(['flag']);
    expect(translateX(tree, 'i')).toBe(0);
  });

  it('a short release springs back; a long drag past the commit point fires the outermost entry and holds out (hasRemoval)', () => {
    const {fired, swipeActions} = actions();
    const tree = mount(
      <Item id="i" label="Report" swipeActions={swipeActions} />,
    );
    layout(tree, 'i');
    finger(label(tree, 'Report'), 200, 100).drag(140, 100, 600).release();
    settle();
    expect(translateX(tree, 'i')).toBe(0);
    const long = finger(label(tree, 'Report'), 250, 100).drag(
      250 - 230,
      100,
      900,
    );
    // Past the commit point (192) the row moves 0.35 dp per dp of finger.
    expect(translateX(tree, 'i')).toBeCloseTo(-(192 + (230 - 192) * 0.35));
    long.release();
    settle();
    expect(fired).toEqual(['archive']);
    expect(translateX(tree, 'i')).toBe(-(ROW + ITEM_SWIPE.slideOutOvershoot));
    // Held out: a new drag is not claimed.
    const again = finger(label(tree, 'Report'), 200, 100).drag(100, 100);
    expect(again.responder()?.props.testID).not.toBe('i-swipe');
  });

  it('isFullSwipeAllowed={false}: a long drag and a fling only reveal (rest open), nothing fires', () => {
    const {fired, swipeActions} = actions();
    const tree = mount(
      <Item
        id="i"
        label="Report"
        isFullSwipeAllowed={false}
        swipeActions={swipeActions}
      />,
    );
    layout(tree, 'i');
    const long = finger(label(tree, 'Report'), 250, 100).drag(
      250 - 230,
      100,
      900,
    );
    long.release();
    settle();
    expect(fired).toEqual([]);
    expect(translateX(tree, 'i')).toBe(-PANEL);
    // A fling on a fresh row: still no fire.
    const other = mount(
      <Item
        id="j"
        label="Digest"
        isFullSwipeAllowed={false}
        swipeActions={swipeActions}
      />,
    );
    layout(other, 'j');
    finger(label(other, 'Digest'), 200, 100).drag(140, 100, 50, 5).release();
    settle();
    expect(fired).toEqual([]);
  });

  it('a fling (0.6 dp/ms from 44 dp) fires the outermost entry; a leading drag uncovers the leading side', () => {
    const {fired, swipeActions} = actions({archive: {hasRemoval: false}});
    const tree = mount(
      <Item id="i" label="Report" swipeActions={swipeActions} />,
    );
    layout(tree, 'i');
    finger(label(tree, 'Report'), 200, 100).drag(140, 100, 50, 5).release();
    settle();
    expect(fired).toEqual(['archive']);
    expect(translateX(tree, 'i')).toBe(0); // without hasRemoval it springs back after firing
    const lead = finger(label(tree, 'Report'), 100, 100).drag(200, 100, 600);
    expect(translateX(tree, 'i')).toBe(100);
    lead.release();
    settle();
    expect(translateX(tree, 'i')).toBe(PANEL);
  });

  it('commit: nothing rests; a release short of the commit point springs back, past it slides out and fires', () => {
    const fired: string[] = [];
    const tree = mount(
      <Item
        id="i"
        label="Digest"
        swipeBehavior="commit"
        swipeActions={{
          trailing: [
            {
              label: 'Delete',
              variant: 'destructive',
              onActivate: () => {
                fired.push('delete');
              },
            },
          ],
        }}
      />,
    );
    layout(tree, 'i');
    finger(label(tree, 'Digest'), 250, 100).drag(150, 100, 800).release();
    settle();
    expect(translateX(tree, 'i')).toBe(0);
    expect(
      findByTestID(tree.root, 'i-swipe-trailing').props.pointerEvents,
    ).toBe('none');
    finger(label(tree, 'Digest'), 290, 100).drag(60, 100, 900).release();
    settle();
    expect(fired).toEqual(['delete']);
    expect(translateX(tree, 'i')).toBe(0);
  });

  it('vertical-scroll lock: a mostly vertical drag is never claimed, and stays locked when it turns sideways', () => {
    const {swipeActions} = actions();
    const tree = mount(
      <Item
        id="i"
        label="Report"
        onClick={() => undefined}
        swipeActions={swipeActions}
      />,
    );
    layout(tree, 'i');
    const touch = finger(label(tree, 'Report'), 200, 100).move(196, 115);
    expect(touch.responder()?.props.testID).not.toBe('i-swipe');
    touch.drag(80, 120);
    expect(touch.responder()?.props.testID).not.toBe('i-swipe');
    expect(translateX(tree, 'i')).toBe(0);
    // A diagonal at exactly 45° is the scroller's too.
    const diagonal = finger(label(tree, 'Report'), 200, 100).move(188, 112);
    expect(diagonal.responder()?.props.testID).not.toBe('i-swipe');
  });

  it('a drag toward a side with no entries is not claimed (it stays an ancestor’s: a back swipe)', () => {
    const tree = mount(
      <Item
        id="i"
        label="Report"
        swipeActions={{
          trailing: [{label: 'Delete', onActivate: () => undefined}],
        }}
      />,
    );
    layout(tree, 'i');
    const touch = finger(label(tree, 'Report'), 100, 100).drag(200, 100);
    expect(touch.responder()).toBeNull();
    expect(queryByTestID(tree.root, 'i-swipe-leading')).toBeNull();
  });

  it('once claimed the row refuses to hand the touch over (a scroll view or a stack asking mid-drag)', () => {
    const {swipeActions} = actions();
    const tree = mount(
      <Item id="i" label="Report" swipeActions={swipeActions} />,
    );
    layout(tree, 'i');
    finger(label(tree, 'Report'), 200, 100).drag(150, 100);
    expect(
      findByTestID(tree.root, 'i-swipe').props.onResponderTerminationRequest(),
    ).toBe(false);
  });

  it('a resting row closes on a vertical drag on it, a tap on its content, and a touch on another swipe row', () => {
    const onClick = jest.fn();
    const {swipeActions} = actions();
    const tree = mount(
      <View>
        <Item
          id="a"
          label="Alpha"
          onClick={onClick}
          swipeActions={swipeActions}
        />
        <Item id="b" label="Beta" swipeActions={swipeActions} />
      </View>,
    );
    layout(tree, 'a');
    layout(tree, 'b');
    const open = () => {
      finger(label(tree, 'Alpha'), 200, 100).drag(100, 100, 600).release();
      settle();
      expect(translateX(tree, 'a')).toBe(-PANEL);
    };
    open();
    finger(label(tree, 'Alpha'), 100, 100).move(102, 130);
    settle();
    expect(translateX(tree, 'a')).toBe(0);
    open();
    press(findByTestID(tree.root, 'a'));
    settle();
    expect(translateX(tree, 'a')).toBe(0);
    expect(onClick).not.toHaveBeenCalled();
    open();
    finger(label(tree, 'Beta'), 100, 160).release();
    settle();
    expect(translateX(tree, 'a')).toBe(0);
  });

  it('under a LayerProvider a resting row closes on a touch anywhere outside it', () => {
    const {swipeActions} = actions();
    const tree = mount(
      <LayerProvider>
        <Item id="i" label="Report" swipeActions={swipeActions} />
        <View testID="elsewhere" />
      </LayerProvider>,
    );
    layout(tree, 'i');
    finger(label(tree, 'Report'), 200, 100).drag(100, 100, 600).release();
    settle();
    expect(translateX(tree, 'i')).toBe(-PANEL);
    // A touch on the row itself (here: a tap on the resting row) is not an outside touch; the tap closes it anyway.
    finger(findByTestID(tree.root, 'elsewhere'), 50, 400).release();
    settle();
    expect(translateX(tree, 'i')).toBe(0);
  });

  it('a touch outside an open row only closes it: the row or button it lands on does not activate (Mail, Messages); the next tap does', () => {
    const openRow = jest.fn();
    const button = jest.fn();
    const {swipeActions, fired} = actions();
    const tree = mount(
      <LayerProvider>
        <Item
          id="a"
          label="Alpha"
          onClick={() => undefined}
          swipeActions={swipeActions}
        />
        <Item
          id="b"
          label="Beta"
          onClick={openRow}
          swipeActions={swipeActions}
        />
        <Button id="c" label="Compose" onClick={button} />
      </LayerProvider>,
    );
    layout(tree, 'a');
    layout(tree, 'b');
    // Each touch starts at its own time: a touch's key is its start event's timestamp (distinct on a device).
    let t = 0;
    const at = () => (t += 1000);
    const open = () => {
      finger(label(tree, 'Alpha'), 200, 100, at())
        .drag(100, 100, 600)
        .release();
      settle();
      expect(translateX(tree, 'a')).toBe(-PANEL);
    };
    open();
    // A tap on another row: the open row closes; the tapped row does not open.
    finger(label(tree, 'Beta'), 100, 160, at()).release();
    settle();
    expect(translateX(tree, 'a')).toBe(0);
    expect(openRow).not.toHaveBeenCalled();
    // With no row open, the same tap opens it.
    finger(label(tree, 'Beta'), 100, 160, at()).release();
    settle();
    expect(openRow).toHaveBeenCalledTimes(1);
    // A button elsewhere: the same.
    open();
    finger(findByTestID(tree.root, 'c'), 60, 260, at()).release();
    settle();
    expect(translateX(tree, 'a')).toBe(0);
    expect(button).not.toHaveBeenCalled();
    finger(findByTestID(tree.root, 'c'), 60, 260, at()).release();
    settle();
    expect(button).toHaveBeenCalledTimes(1);
    // The open row's own entries still take their tap.
    open();
    finger(
      findByTestID(tree.root, 'a-swipe-trailing-0'),
      250,
      100,
      at(),
    ).release();
    settle();
    expect(fired).toEqual(['flag']);
  });

  it("screen-reader actions are not touches: with a row open, another row's activate and the open row's own actions run", () => {
    const openRow = jest.fn();
    const {swipeActions, fired} = actions();
    const tree = mount(
      <LayerProvider>
        <Item
          id="a"
          label="Alpha"
          onClick={() => undefined}
          swipeActions={swipeActions}
        />
        <Item
          id="b"
          label="Beta"
          onClick={openRow}
          swipeActions={swipeActions}
        />
      </LayerProvider>,
    );
    layout(tree, 'a');
    layout(tree, 'b');
    finger(label(tree, 'Alpha'), 200, 100).drag(100, 100, 600).release();
    settle();
    expect(translateX(tree, 'a')).toBe(-PANEL);
    const element = (id: string) => findByTestID(tree.root, id);
    act(() =>
      element('a').props.onAccessibilityAction({
        nativeEvent: {actionName: 'swipe-trailing-0'},
      }),
    );
    settle();
    expect(fired).toEqual(['flag']);
    act(() =>
      element('b').props.onAccessibilityAction({
        nativeEvent: {actionName: 'activate'},
      }),
    );
    expect(openRow).toHaveBeenCalledTimes(1);
  });

  it('RTL: leading is a drag toward the left; the row moves with the finger', () => {
    jest.replaceProperty(I18nManager, 'isRTL', true);
    const {swipeActions} = actions();
    const tree = mount(
      <Item id="i" label="Report" swipeActions={swipeActions} />,
    );
    layout(tree, 'i');
    finger(label(tree, 'Report'), 200, 100).drag(100, 100, 600).release();
    settle();
    expect(translateX(tree, 'i')).toBe(-PANEL);
    expect(queryByTestID(tree.root, 'i-swipe-leading')).not.toBeNull();
    // The leading panel's entries sit at its inline start (the right edge under RTL) — the same styles, mirrored by
    // React Native's row direction.
  });

  it('a release settles on the theme\u2019s quick spring, clamped, continuing at the finger\u2019s speed (dp/s)', () => {
    const spring = jest.spyOn(Animated, 'spring');
    const {swipeActions} = actions();
    const tree = mount(
      <Item id="i" label="Report" swipeActions={swipeActions} />,
    );
    layout(tree, 'i');
    // 80 dp left over 400 ms (0.2 dp/ms): past half the panel, not a fling, so the row rests open.
    finger(label(tree, 'Report'), 200, 100).drag(120, 100, 400).release();
    const call = spring.mock.calls.find(
      ([, config]) => (config as {toValue: number}).toValue === -PANEL,
    );
    expect(call).toBeDefined();
    const config = call![1] as Animated.SpringAnimationConfig & {
      velocity: number;
    };
    expect(config).toMatchObject({
      ...springPhysics(ASTRYX_SPRINGS.quick),
      overshootClamping: true,
    });
    // Moving left (toward the rest), at the drag's last speed: about −200 dp/s.
    expect(config.velocity).toBeLessThan(-150);
    expect(config.velocity).toBeGreaterThan(-250);
    settle();
    expect(translateX(tree, 'i')).toBe(-PANEL);
    spring.mockRestore();
  });

  it('Reduce Motion: every settle jumps, with no spring or slide', () => {
    fakeAccessibilityInfo.set('reduceMotion', true);
    const spring = jest.spyOn(Animated, 'spring');
    const timing = jest.spyOn(Animated, 'timing');
    const {fired, swipeActions} = actions();
    const tree = mount(
      <Item id="i" label="Report" swipeActions={swipeActions} />,
    );
    fakeAccessibilityInfo.set('reduceMotion', true); // the provider reads the setting after mount
    layout(tree, 'i');
    finger(label(tree, 'Report'), 200, 100).drag(100, 100, 600).release();
    expect(translateX(tree, 'i')).toBe(-PANEL); // no timers advanced
    finger(label(tree, 'Report'), 250, 100).drag(20, 100, 900).release();
    expect(fired).toEqual(['archive']);
    expect(translateX(tree, 'i')).toBe(-(ROW + ITEM_SWIPE.slideOutOvershoot));
    expect(spring).not.toHaveBeenCalled();
    expect(timing).not.toHaveBeenCalled();
  });

  it('a disabled row, a hidden row and a row without entries have no swipe frame', () => {
    const {swipeActions} = actions();
    expect(
      queryByTestID(
        mount(<Item id="d" label="x" isDisabled swipeActions={swipeActions} />)
          .root,
        'd-swipe',
      ),
    ).toBeNull();
    expect(
      queryByTestID(
        mount(<Item id="h" label="x" isHidden swipeActions={swipeActions} />)
          .root,
        'h-swipe',
      ),
    ).toBeNull();
    expect(
      queryByTestID(
        mount(
          <Item id="e" label="x" swipeActions={{leading: [], trailing: []}} />,
        ).root,
        'e-swipe',
      ),
    ).toBeNull();
  });

  it('responder order: the row claims in the bubble phase before a slop-and-ratio ancestor (the doc site’s back swipe); a capture-phase ancestor (an edge band) wins', () => {
    const {swipeActions} = actions();
    const slop = neutralTheme.light.space.s2;
    const grants: string[] = [];
    // Stand-ins for the doc site's stack (the example app's transition/useBackSwipe): the content swipe claims in the
    // bubble phase once a move toward the trailing edge passes the slop with |dx| > 1.5 × |dy|; the edge band claims in
    // the capture phase from the leading 24 dp.
    let origin = {x: 0, y: 0};
    const at = (event: {nativeEvent: {pageX: number; pageY: number}}) => ({
      dx: event.nativeEvent.pageX - origin.x,
      dy: event.nativeEvent.pageY - origin.y,
    });
    const tree = mount(
      <View
        testID="stack"
        onStartShouldSetResponderCapture={(event: {
          nativeEvent: {pageX: number; pageY: number};
        }) => {
          origin = {x: event.nativeEvent.pageX, y: event.nativeEvent.pageY};
          return false;
        }}
        onMoveShouldSetResponderCapture={(event: {
          nativeEvent: {pageX: number; pageY: number};
        }) => origin.x < 24 && at(event).dx > slop}
        onMoveShouldSetResponder={(event: {
          nativeEvent: {pageX: number; pageY: number};
        }) => {
          const {dx, dy} = at(event);
          return dx > slop && dx > 1.5 * Math.abs(dy);
        }}
        onResponderGrant={() => {
          grants.push(origin.x < 24 ? 'band' : 'content');
        }}>
        <Item
          id="i"
          label="Report"
          onClick={() => undefined}
          swipeActions={swipeActions}
        />
        <Item
          id="t"
          label="Trailing only"
          onClick={() => undefined}
          swipeActions={{trailing: swipeActions.trailing}}
        />
      </View>,
    );
    layout(tree, 'i');
    layout(tree, 't');
    // One dp at a time toward the trailing edge: the row decides on the move that passes the slop, in the bubble phase before the stack.
    const mid = finger(label(tree, 'Report'), 100, 100);
    for (let x = 101; x <= 140; x++) {
      mid.move(x, 100, x * 10);
    }
    expect(mid.responder()?.props.testID).toBe('i-swipe');
    mid.drag(200, 100, 600);
    expect(grants).toEqual([]);
    mid.release();
    settle();
    expect(translateX(tree, 'i')).toBe(PANEL);
    // The same drag on a row with no leading entries is the stack's: the back swipe still works over such rows.
    const back = finger(label(tree, 'Trailing only'), 100, 160);
    for (let x = 101; x <= 140; x++) {
      back.move(x, 160);
    }
    expect(back.responder()?.props.testID).toBe('stack');
    expect(grants).toEqual(['content']);
    back.release();
    // From the edge band the stack's capture phase comes first, even over a row with leading entries.
    const edge = finger(label(tree, 'Report'), 10, 100);
    for (let x = 11; x <= 40; x++) {
      edge.move(x, 100);
    }
    expect(edge.responder()?.props.testID).toBe('stack');
    expect(grants).toEqual(['content', 'band']);
    edge.release();
  });
});

describe('Item swipe inside a vertical scroll view (G1: rows in a SectionList / page ScrollView)', () => {
  /** A user-driven vertical scroll event, as iOS sends while the finger drags the list (it drifted a point). */
  const drift = (y: number) => ({
    contentOffset: {x: 0, y},
    contentSize: {width: ROW, height: 2000},
    layoutMeasurement: {width: ROW, height: 600},
  });
  const list = (children: React.ReactNode) => (
    <LayerProvider>
      <ModelScrollView testID="list">{children}</ModelScrollView>
    </LayerProvider>
  );

  it('the list takes the touch on a scroll event before the row’s slop: the row still follows the drag, rests open, and the press is cancelled', () => {
    const onClick = jest.fn();
    const {swipeActions} = actions();
    const tree = mount(
      list(
        <Item
          id="i"
          label="Report"
          onClick={onClick}
          swipeActions={swipeActions}
        />,
      ),
    );
    layout(tree, 'i');
    const touch = finger(label(tree, 'Report'), 250, 100);
    touch.move(246, 100);
    touch.scroll(findByTestID(tree.root, 'list'), drift(1));
    expect(touch.responder()?.props.testID).toBe('list'); // React Native now asks only the list's ancestors
    touch.drag(150, 101, 600);
    expect(translateX(tree, 'i')).toBe(-100);
    touch.release();
    settle();
    expect(translateX(tree, 'i')).toBe(-PANEL);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('commits past the commit point from the same race, and a leading drag uncovers the leading side', () => {
    const {fired, swipeActions} = actions({archive: {hasRemoval: false}});
    const tree = mount(
      list(
        <Item
          id="i"
          label="Report"
          onClick={() => undefined}
          swipeActions={swipeActions}
        />,
      ),
    );
    layout(tree, 'i');
    const touch = finger(label(tree, 'Report'), 280, 100).move(277, 100);
    touch.scroll(findByTestID(tree.root, 'list'), drift(1));
    touch.drag(30, 102, 900).release();
    settle();
    expect(fired).toEqual(['archive']);
    const lead = finger(label(tree, 'Report'), 60, 100).move(63, 100);
    lead.scroll(findByTestID(tree.root, 'list'), drift(2));
    lead.drag(160, 100, 600).release();
    settle();
    expect(translateX(tree, 'i')).toBe(PANEL);
  });

  it('a scroll event after the row claimed asks the row to let go, and it refuses', () => {
    const {swipeActions} = actions();
    const tree = mount(
      list(
        <Item
          id="i"
          label="Report"
          onClick={() => undefined}
          swipeActions={swipeActions}
        />,
      ),
    );
    layout(tree, 'i');
    const touch = finger(label(tree, 'Report'), 250, 100).drag(200, 101, 200);
    expect(touch.responder()?.props.testID).toBe('i-swipe');
    touch.scroll(findByTestID(tree.root, 'list'), drift(1));
    expect(touch.responder()?.props.testID).toBe('i-swipe');
    touch.drag(150, 102, 300).release();
    settle();
    expect(translateX(tree, 'i')).toBe(-PANEL);
  });

  it('a vertical drag scrolls the list: the row neither claims nor follows it', () => {
    const {swipeActions} = actions();
    const tree = mount(
      list(
        <Item
          id="i"
          label="Report"
          onClick={() => undefined}
          swipeActions={swipeActions}
        />,
      ),
    );
    layout(tree, 'i');
    const touch = finger(label(tree, 'Report'), 200, 100).move(200, 104);
    touch.scroll(findByTestID(tree.root, 'list'), drift(4));
    touch.drag(190, 300, 400);
    expect(touch.responder()?.props.testID).toBe('list');
    expect(translateX(tree, 'i')).toBe(0);
  });

  it('a navigator’s claim (recorded through the gesture-owner protocol) keeps the row from following a touch it was shut out of', () => {
    const {swipeActions} = actions();
    const registry = createGestureOwnerRegistry();
    let key = 0;
    const tree = mount(
      <GestureOwnerContext.Provider value={registry}>
        <View
          testID="navigator"
          onStartShouldSetResponderCapture={(event: {
            nativeEvent: {timestamp: number};
          }) => {
            key = event.nativeEvent.timestamp;
            return false;
          }}
          onMoveShouldSetResponderCapture={() => true}
          onResponderGrant={() => registry.claim(key, 'navigator')}>
          <Item id="i" label="Report" swipeActions={swipeActions} />
        </View>
      </GestureOwnerContext.Provider>,
    );
    layout(tree, 'i');
    const touch = finger(label(tree, 'Report'), 250, 100, 5).drag(
      150,
      100,
      400,
    );
    expect(touch.responder()?.props.testID).toBe('navigator');
    expect(translateX(tree, 'i')).toBe(0);
  });

  it('registers as a gesture owner: wants a horizontal drag toward a side with entries, never a vertical one', () => {
    const registry = createGestureOwnerRegistry();
    const tree = mount(
      <GestureOwnerContext.Provider value={registry}>
        <Item
          id="t"
          label="Trailing only"
          swipeActions={{
            trailing: [{label: 'Delete', onActivate: () => undefined}],
          }}
        />
      </GestureOwnerContext.Provider>,
    );
    layout(tree, 't');
    finger(label(tree, 'Trailing only'), 100, 100, 7);
    expect(registry.wants(7, 'left')).toBe(true);
    expect(registry.wants(7, 'right')).toBe(false); // no leading entries: a back swipe may take it
    expect(registry.wants(7, 'down')).toBe(false);
    expect(registry.wants(8, 'left')).toBe(false); // another touch
  });

  it("backGesture 'always': a closed row gives the back direction away; an open row keeps it (close first), then gives it away again once closed", () => {
    const registry = createGestureOwnerRegistry();
    const {swipeActions} = actions();
    const frames = recordingFrames();
    const tree = mount(
      <GestureOwnerViewProvider component={frames.Frame}>
        <GestureOwnerContext.Provider value={registry}>
          <Item
            id="b"
            label="Back row"
            swipeActions={swipeActions}
            backGesture="always"
          />
        </GestureOwnerContext.Provider>
      </GestureOwnerViewProvider>,
    );
    layout(tree, 'b');
    expect(frames.declared.get('b-swipe')).toBe('always');
    finger(label(tree, 'Back row'), 100, 100, 21);
    expect(registry.wants(21, 'right')).toBe(false); // closed: the back gesture may take it
    expect(registry.wants(21, 'left')).toBe(true); // the trailing side still swipes open
    // Open the trailing side; then a back-direction drag is the row's (it closes the row first).
    finger(label(tree, 'Back row'), 250, 100, 22).drag(150, 100, 400).release();
    settle();
    expect(translateX(tree, 'b')).toBeLessThan(0);
    finger(label(tree, 'Back row'), 100, 100, 23);
    expect(registry.wants(23, 'right')).toBe(true);
    // Open, the frame declares `never` (not nothing), so no enclosing declaration speaks for the row.
    expect(frames.declared.get('b-swipe')).toBe('never');
    // Never an edge owner, open or closed: on Android that is what would exclude the row from the system back gesture.
    expect(frames.edgeOwners.size).toBe(0);
  });

  it('an undeclared row inside a BackGestureView declares nothing while closed (the enclosing value speaks) and never while open (close first)', () => {
    const {swipeActions} = actions();
    const frames = recordingFrames();
    const tree = mount(
      <GestureOwnerViewProvider component={frames.Frame}>
        <BackGestureView backGesture="always">
          <Item id="u" label="Plain row" swipeActions={swipeActions} />
        </BackGestureView>
      </GestureOwnerViewProvider>,
    );
    layout(tree, 'u');
    expect(frames.declared.has('u-swipe')).toBe(true);
    expect(frames.declared.get('u-swipe')).toBeUndefined();
    finger(label(tree, 'Plain row'), 250, 100, 31)
      .drag(150, 100, 400)
      .release();
    settle();
    expect(translateX(tree, 'u')).toBeLessThan(0);
    expect(frames.declared.get('u-swipe')).toBe('never');
  });
});

describe('Item swipe inside a horizontal scroller (G2: commit rows in the States strip)', () => {
  // A horizontal strip that speaks the protocol (useScrollGestureOwner, as the library's own scrollers and the doc
  // site's strips do), 300 wide over 900 of content. The native scroll view's side is test/scrollModel
  // `nativeScrollView`: an enabled one takes a drag past its slop (Android: intercept and JS cancel; iOS: its pan
  // scrolls and its scroll events negotiate). Responder- and source-model facts, not device feel.
  function Strip({children}: {children: React.ReactNode}) {
    const owner = useScrollGestureOwner({isRTL: false});
    return (
      <ModelScrollView
        testID="strip"
        horizontal
        {...(owner.scrollProps as object)}>
        {children}
      </ModelScrollView>
    );
  }
  const strip = (tree: renderer.ReactTestRenderer) =>
    findByTestID(tree.root, 'strip');
  function stage({
    leading = true,
    offset = 0,
  }: {leading?: boolean; offset?: number} = {}) {
    const fired: string[] = [];
    const tree = mount(
      <GestureOwnerProvider>
        <Strip>
          <Item
            id="row"
            label="Weekly digest"
            swipeBehavior="commit"
            swipeActions={{
              ...(leading
                ? {
                    leading: [
                      {
                        label: 'Read',
                        variant: 'accent',
                        onActivate: () => {
                          fired.push('read');
                        },
                      },
                    ],
                  }
                : null),
              trailing: [
                {
                  label: 'Delete',
                  variant: 'destructive',
                  onActivate: () => {
                    fired.push('delete');
                  },
                },
              ],
            }}
          />
          <View testID="elsewhere" />
        </Strip>
      </GestureOwnerProvider>,
    );
    layout(tree, 'row');
    act(() => strip(tree).props.onLayout(layoutEvent(300)));
    act(() => strip(tree).props.onContentSizeChange(900, 48));
    if (offset) {
      act(() =>
        strip(tree).props.onScroll({
          nativeEvent: {contentOffset: {x: offset, y: 0}},
        }),
      );
    }
    return {tree, fired};
  }
  const stripScroll = (x: number) => ({
    contentOffset: {x, y: 0},
    contentSize: {width: 900, height: 48},
    layoutMeasurement: {width: 300, height: 48},
  });

  it.each(['android', 'ios'] as const)(
    '%s order: a leftward drag that starts on a commit row (entries on both sides) is the row’s: the strip defers from the touch start and the row commits',
    platform => {
      const {tree, fired} = stage();
      const touch = finger(label(tree, 'Weekly digest'), 200, 24, 0);
      const native = nativeScrollView(strip(tree));
      touch.drag(188, 24, 40, 2); // past the slop
      expect(native.pan(touch, platform, stripScroll(12))).toBe(false); // the strip's scroll view is off for this touch
      touch.drag(-60, 24, 400, 10).release();
      settle();
      expect(fired).toEqual(['delete']);
      expect(strip(tree).props.scrollEnabled).toBe(true); // the touch is over: the strip scrolls again
    },
  );

  it('a rightward drag on the same row commits its leading entry (nothing pops: the row owns that direction)', () => {
    const {tree, fired} = stage();
    const touch = finger(label(tree, 'Weekly digest'), 40, 24, 0);
    const native = nativeScrollView(strip(tree));
    touch.drag(290, 24, 400, 12);
    expect(native.pan(touch, 'android')).toBe(false);
    touch.release();
    settle();
    expect(fired).toEqual(['read']);
  });

  it('a drag that starts elsewhere in the strip is the strip’s', () => {
    const {tree} = stage();
    const touch = finger(findByTestID(tree.root, 'elsewhere'), 200, 24, 0);
    const native = nativeScrollView(strip(tree));
    touch.drag(150, 24, 200, 6);
    expect(native.pan(touch, 'android')).toBe(true);
  });

  it('a row that owns only one direction: the opposite way stays the strip’s; its own way, once the row claims, the strip defers', () => {
    const {tree, fired} = stage({leading: false, offset: 100}); // the strip can scroll both ways
    const back = finger(label(tree, 'Weekly digest'), 100, 24, 0);
    const native = nativeScrollView(strip(tree));
    back.drag(200, 24, 200, 8); // rightward: the row has no leading entries
    expect(back.responder()?.props.testID).not.toBe('row-swipe');
    expect(native.pan(back, 'android')).toBe(true);
    const forward = finger(label(tree, 'Weekly digest'), 250, 24, 1000);
    forward.drag(235, 24, 40, 3);
    expect(forward.responder()?.props.testID).toBe('row-swipe');
    // The row holds the touch: the strip turns its scroll view off and stops claiming the touch from scroll events
    // (whether the native scroll view had already begun is a race the JS side cannot settle; see swipe.tsx).
    expect(strip(tree).props.scrollEnabled).toBe(false);
    expect(strip(tree).props.onScrollShouldSetResponder()).toBe(false); // disableScrollViewPanResponder
    forward.drag(0, 24, 400, 10).release();
    settle();
    expect(fired).toEqual(['delete']);
  });

  it('the row’s grant blocks the native responder (Android: its ancestors may no longer intercept the drag it holds)', () => {
    const {tree} = stage();
    const frame = findByTestID(tree.root, 'row-swipe');
    let blocks: unknown;
    act(() => {
      blocks = frame.props.onResponderGrant();
    });
    expect(blocks).toBe(true);
  });
});

describe('Item swipe accessibility actions', () => {
  it('a pressable row carries activate plus one action per enabled entry; each runs its verb without the gesture', () => {
    const onClick = jest.fn();
    const {fired, swipeActions} = actions({flag: {isDisabled: true}});
    const tree = mount(
      <Item
        id="i"
        label="Report"
        description="Finance"
        onClick={onClick}
        swipeActions={swipeActions}
      />,
    );
    const row = findByTestID(tree.root, 'i');
    expect(row.props.accessibilityActions).toEqual([
      {name: 'activate'},
      {name: 'swipe-leading-0', label: 'Unread'},
      {name: 'swipe-trailing-1', label: 'Archive'},
    ]);
    act(() =>
      row.props.onAccessibilityAction({
        nativeEvent: {actionName: 'swipe-trailing-1'},
      }),
    );
    act(() =>
      row.props.onAccessibilityAction({
        nativeEvent: {actionName: 'swipe-leading-0'},
      }),
    );
    expect(fired).toEqual(['archive', 'unread']);
    act(() =>
      row.props.onAccessibilityAction({nativeEvent: {actionName: 'activate'}}),
    );
    expect(onClick).toHaveBeenCalledTimes(1);
    // VoiceOver's double-tap on iOS (accessibilityActivate reaches only onAccessibilityTap) presses it the same way.
    act(() => row.props.onAccessibilityTap());
    expect(onClick).toHaveBeenCalledTimes(2);
    expect(row.props.accessibilityLabel).toBe('Report, Finance');
  });

  it('a static row with swipe actions becomes one element named by its words, carrying the actions', () => {
    const {fired, swipeActions} = actions();
    const tree = mount(
      <Item
        id="i"
        label="Report"
        description="Finance"
        endContent="2h"
        swipeActions={swipeActions}
      />,
    );
    const row = findByTestID(tree.root, 'i');
    expect(row.props.accessible).toBe(true);
    expect(row.props.accessibilityLabel).toBe('Report, Finance, 2h');
    expect(
      row.props.accessibilityActions.map(
        (action: {name: string}) => action.name,
      ),
    ).toEqual(['swipe-leading-0', 'swipe-trailing-0', 'swipe-trailing-1']);
    act(() =>
      row.props.onAccessibilityAction({
        nativeEvent: {actionName: 'swipe-trailing-0'},
      }),
    );
    expect(fired).toEqual(['flag']);
  });

  it('a row without swipe actions keeps its old element (no actions; a static row is not an element)', () => {
    const tree = mount(<Item id="i" label="Report" />);
    expect(findByTestID(tree.root, 'i').props.accessible).toBe(false);
    expect(
      findByTestID(tree.root, 'i').props.accessibilityActions,
    ).toBeUndefined();
    expect(
      findByTestID(tree.root, 'i').props.onAccessibilityTap,
    ).toBeUndefined();
  });

  it('ListItem passes swipe actions through to its Item', () => {
    const {fired, swipeActions} = actions();
    const tree = mount(
      <ListItem
        id="l"
        label="Report"
        onClick={() => undefined}
        swipeActions={swipeActions}
        swipeBehavior="commit"
      />,
    );
    const row = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        Array.isArray(node.props.accessibilityActions),
    )[0]!;
    act(() =>
      row.props.onAccessibilityAction({
        nativeEvent: {actionName: 'swipe-leading-0'},
      }),
    );
    expect(fired).toEqual(['unread']);
  });
});
