// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Item swipe actions on the native path: when the engine set provides a native swipe row
 * (platform/gestures), the frame is that host and this test drives its milestone events (begin, threshold, settle,
 * commit) and reads the commands the row sends it (snapTo). Render-model facts: what the host receives and what fires,
 * not how the native gesture feels (the platform package's views own that). The drawn path is Item.swipe.test.tsx.
 */
import React from 'react';
import {Animated, I18nManager} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {
  createRecordingGestures,
  RECORDED_SWIPE_ROW,
  type RecordingGestures,
} from '../../test/nativeGestures';
import {restoreCapabilityPackages} from '../../test/platformPackages';
import {renderWithTheme} from '../../test/render';
import {finger} from '../../test/responder';
import {findByTestID, findByText, queryByTestID} from '../../test/tree';
import {LayerProvider} from '../Layer/LayerProvider';
import {
  SWIPE_ROW_SNAP,
  type NativeSwipeRowProps,
} from '../platform/gestures/swipeRow';
import {Item} from './Item';
import {ASTRYX_SPRINGS, springPhysics} from '../theme/springs';
import {ITEM_SWIPE} from './Item.styles';
import type {ItemSwipeAction} from './itemSwipe';
import {nativeSwipeDrags} from './internal/swipe';
import {
  ListRowGestureContext,
  type ListRowGestures,
} from '../List/internal/reorderHold';
import {setPlatformInfoModuleForTesting} from '../../platform/src/testing';
import type {Spec as PlatformInfoSpec} from '../../platform/src/specs/NativeAstryxPlatformInfo';

/** A binary whose AstryxPlatformInfo constants report the native swipe row at `revision`. */
function swipeRowAtRevision(revision: number) {
  setPlatformInfoModuleForTesting({
    getConstants: () => ({
      version: 3,
      app: {version: '', build: '', identifier: ''},
      components: [{name: 'AstryxSwipeRow', revision}],
    }),
  } as unknown as PlatformInfoSpec);
}

jest.mock('../internal/nativeDriver', () => ({USE_NATIVE_DRIVER: false}));

const ROW = 300;
const PANEL = 144;
const mounted: renderer.ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  restoreCapabilityPackages();
  setPlatformInfoModuleForTesting(undefined);
  jest.restoreAllMocks();
});

function setup(
  behavior: 'reveal' | 'commit' = 'reveal',
  recording: RecordingGestures = createRecordingGestures(),
) {
  const fired: string[] = [];
  const entry = (
    name: string,
    extra: Partial<ItemSwipeAction> = {},
  ): ItemSwipeAction => ({
    label: name,
    onActivate: () => {
      fired.push(name);
    },
    ...extra,
  });
  const swipeActions = {
    leading: [entry('Unread')],
    trailing: [
      entry('Flag', {variant: 'neutral'}),
      entry('Archive', {variant: 'destructive', hasRemoval: true}),
    ],
  };
  const clicks: number[] = [];
  const tree = renderWithTheme(
    <Item
      id="row"
      label="Ada"
      swipeActions={swipeActions}
      swipeBehavior={behavior}
      onClick={() => {
        clicks.push(1);
      }}
    />,
  );
  mounted.push(tree);
  const layoutEvent = (width: number) => ({
    nativeEvent: {layout: {x: 0, y: 0, width, height: 48}},
  });
  act(() =>
    findByTestID(tree.root, 'row-swipe').props.onLayout(layoutEvent(ROW)),
  );
  for (const side of ['leading', 'trailing']) {
    const panel = queryByTestID(tree.root, `row-swipe-${side}`);
    const row = panel?.findAll(
      node =>
        typeof node.type === 'string' &&
        typeof node.props.onLayout === 'function',
    )[0];
    if (row) {
      act(() => row.props.onLayout(layoutEvent(PANEL)));
    }
  }
  const hostProps = () =>
    tree.root.findAll(
      node =>
        typeof node.type === 'string' && node.props.hostProps !== undefined,
    )[0]!.props.hostProps as Omit<NativeSwipeRowProps, 'handleRef'>;
  return {tree, recording, fired, clicks, hostProps};
}

const element = (tree: renderer.ReactTestRenderer): ReactTestInstance =>
  tree.root.find(
    node =>
      Array.isArray(node.props.accessibilityActions) &&
      typeof node.props.onAccessibilityAction === 'function',
  );

describe('Item swipe on the native swipe row', () => {
  it('uses the native host when the engine set provides one, with the panel widths, behavior, metrics and the travel value', () => {
    const {hostProps, recording} = setup();
    expect(recording.snaps).toEqual([]);
    const props = hostProps();
    expect(props).toMatchObject({
      leadingWidth: PANEL,
      trailingWidth: PANEL,
      behavior: 'reveal',
      isRTL: false,
      isReduceMotion: false,
      isEnabled: true,
    });
    expect(props.metrics).toMatchObject({
      commitPastPanel: ITEM_SWIPE.commitPastPanel,
      flingVelocity: ITEM_SWIPE.flingVelocity,
      slideOutMs: ITEM_SWIPE.slideOutMs,
      spring: springPhysics(ASTRYX_SPRINGS.quick),
    });
    expect(props.metrics.axisLock).toBeGreaterThan(0);
    expect(props.offset).toBeInstanceOf(Animated.Value);
  });

  it('keeps the drawn gesture when the engine is unavailable (no host, the responder handlers on the frame)', () => {
    const recording = createRecordingGestures();
    recording.state.available = false;
    const {tree} = setup('reveal', recording);
    expect(
      tree.root.findAll(
        node =>
          (node.type as {displayName?: string}).displayName ===
          RECORDED_SWIPE_ROW,
      ),
    ).toHaveLength(0);
    expect(
      typeof findByTestID(tree.root, 'row-swipe').props
        .onMoveShouldSetResponder,
    ).toBe('function');
  });

  it('rests open on settle, and a tap on a revealed entry fires it and closes the row with snapTo', () => {
    const {hostProps, recording, fired, tree} = setup();
    act(() => hostProps().onBegin({side: 'trailing'}));
    act(() => hostProps().onSettle({index: SWIPE_ROW_SNAP.trailing}));
    const flag = findByText(tree.root, 'Flag');
    const pressable = flag.parent!.parent!;
    act(() => (pressable.props.onPress ?? pressable.props.onClick)());
    expect(fired).toEqual(['Flag']);
    expect(recording.snaps).toEqual([SWIPE_ROW_SNAP.closed]);
  });

  it('a press on the content of a row resting open closes it (snapTo) instead of activating', () => {
    const {hostProps, recording, clicks, tree} = setup();
    act(() => hostProps().onSettle({index: SWIPE_ROW_SNAP.leading}));
    const row = element(tree);
    act(() => row.props.onPress());
    expect(clicks).toEqual([]);
    expect(recording.snaps).toEqual([SWIPE_ROW_SNAP.closed]);
  });

  it('a commit fires the outer entry: one that holds the row out keeps it out, another sends it back (snapTo closed)', () => {
    const {hostProps, recording, fired} = setup('commit');
    act(() => hostProps().onCommit({side: 'trailing'}));
    expect(fired).toEqual(['Archive']);
    expect(recording.snaps).toEqual([]);
    act(() => hostProps().onCommit({side: 'leading'}));
    expect(fired).toEqual(['Archive', 'Unread']);
    expect(recording.snaps).toEqual([SWIPE_ROW_SNAP.closed]);
  });

  it('exposes every entry as an accessibility action; an entry that holds the row out moves it out with snapTo', () => {
    const {recording, fired, tree} = setup();
    const row = element(tree);
    const names = (
      row.props.accessibilityActions as Array<{name: string; label: string}>
    ).map(action => action.label);
    expect(names).toEqual(
      expect.arrayContaining(['Unread', 'Flag', 'Archive']),
    );
    act(() =>
      row.props.onAccessibilityAction({
        nativeEvent: {actionName: 'swipe-trailing-0'},
      }),
    );
    expect(fired).toEqual(['Flag']);
    expect(recording.snaps).toEqual([]);
    act(() =>
      row.props.onAccessibilityAction({
        nativeEvent: {actionName: 'swipe-trailing-1'},
      }),
    );
    expect(fired).toEqual(['Flag', 'Archive']);
    expect(recording.snaps).toEqual([SWIPE_ROW_SNAP.trailingOut]);
  });

  it('with a row resting open, a tap on another row only closes it (snapTo closed): the tapped row does not activate', () => {
    const recording = createRecordingGestures();
    const entry = (name: string): ItemSwipeAction => ({
      label: name,
      onActivate: () => undefined,
    });
    const swipeActions = {trailing: [entry('Flag'), entry('Archive')]};
    const opened: string[] = [];
    const tree = renderWithTheme(
      <LayerProvider>
        <Item
          id="a"
          label="Ada"
          swipeActions={swipeActions}
          onClick={() => opened.push('a')}
        />
        <Item
          id="b"
          label="Bo"
          swipeActions={swipeActions}
          onClick={() => opened.push('b')}
        />
      </LayerProvider>,
    );
    mounted.push(tree);
    const hostOf = (id: string) =>
      tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.hostProps !== undefined &&
          node.props.testID === `${id}-swipe`,
      )[0]!.props.hostProps as Omit<NativeSwipeRowProps, 'handleRef'>;
    act(() => hostOf('a').onBegin({side: 'trailing'}));
    act(() => hostOf('a').onSettle({index: SWIPE_ROW_SNAP.trailing}));
    finger(findByText(tree.root, 'Bo'), 100, 160, 1000).release();
    expect(recording.snaps).toEqual([SWIPE_ROW_SNAP.closed]);
    expect(opened).toEqual([]);
    act(() => hostOf('a').onSettle({index: SWIPE_ROW_SNAP.closed}));
    // No row open: the tap opens it.
    finger(findByText(tree.root, 'Bo'), 100, 160, 2000).release();
    expect(opened).toEqual(['b']);
  });

  it("reports a drag to its List from begin to where it rests or fires (the List's reorder hold), and an unmount mid-drag ends it", () => {
    createRecordingGestures();
    const log: string[] = [];
    let open = 0;
    const gestures: ListRowGestures = {
      begin: () => {
        open += 1;
        log.push(`begin ${open}`);
        return () => {
          open -= 1;
          log.push(`end ${open}`);
        };
      },
    };
    const swipeActions = {
      trailing: [
        {label: 'Flag', onActivate: () => undefined},
        {label: 'Archive', onActivate: () => undefined, hasRemoval: true},
      ],
    };
    const draw = (show: boolean) => (
      <ListRowGestureContext.Provider value={gestures}>
        {show ? <Item id="a" label="Ada" swipeActions={swipeActions} /> : null}
      </ListRowGestureContext.Provider>
    );
    const tree = renderWithTheme(draw(true));
    mounted.push(tree);
    const host = () =>
      tree.root.findAll(
        node =>
          typeof node.type === 'string' && node.props.hostProps !== undefined,
      )[0]!.props.hostProps as Omit<NativeSwipeRowProps, 'handleRef'>;
    act(() => host().onBegin({side: 'trailing'}));
    expect(log).toEqual(['begin 1']);
    act(() => host().onThreshold({isArmed: true}));
    expect(open).toBe(1);
    // Comes to rest open: the drag is over.
    act(() => host().onSettle({index: SWIPE_ROW_SNAP.trailing}));
    expect(log).toEqual(['begin 1', 'end 0']);
    // A drag that fires its outer entry ends at the commit.
    act(() => host().onBegin({side: 'trailing'}));
    act(() => host().onCommit({side: 'trailing'}));
    expect(open).toBe(0);
    // A row removed mid-drag ends its report once.
    act(() => host().onBegin({side: 'trailing'}));
    expect(open).toBe(1);
    act(() => tree.update(draw(false)));
    expect(open).toBe(0);
    expect(log.filter(line => line.startsWith('end')).length).toBe(3);
  });

  it('hands RTL to the host, and no panel for a side without entries', () => {
    jest.replaceProperty(I18nManager, 'isRTL', true);
    createRecordingGestures();
    const tree = renderWithTheme(
      <Item
        id="r"
        label="Ada"
        swipeActions={{
          trailing: [{label: 'Delete', onActivate: () => undefined}],
        }}
      />,
    );
    mounted.push(tree);
    const props = tree.root.findAll(
      node =>
        typeof node.type === 'string' && node.props.hostProps !== undefined,
    )[0]!.props.hostProps as NativeSwipeRowProps;
    expect(props.isRTL).toBe(true);
    // No leading entries: the host is told the leading side has no panel (its drag is not taken).
    expect(props.leadingWidth).toBe(0);
  });

  it('maps backGesture onto the leading side (the back direction): always/atLeadingEdge → none, never → hold without leading entries, unset → panel', () => {
    expect(nativeSwipeDrags(undefined, true)).toEqual({
      leadingDrag: 'panel',
      trailingDrag: 'panel',
    });
    expect(nativeSwipeDrags('always', true)).toEqual({
      leadingDrag: 'none',
      trailingDrag: 'panel',
    });
    expect(nativeSwipeDrags('atLeadingEdge', false)).toEqual({
      leadingDrag: 'none',
      trailingDrag: 'panel',
    });
    expect(nativeSwipeDrags('never', false)).toEqual({
      leadingDrag: 'hold',
      trailingDrag: 'panel',
    });
    // A row with leading entries under `never` still opens them by the drag.
    expect(nativeSwipeDrags('never', true)).toEqual({
      leadingDrag: 'panel',
      trailingDrag: 'panel',
    });
  });

  it('a row with backGesture runs on a revision-2 native row with its drag rules; the leading entries stay accessibility actions', () => {
    swipeRowAtRevision(2);
    const recording = createRecordingGestures();
    const swipeActions = {
      leading: [{label: 'Pin', onActivate: () => undefined}],
      trailing: [{label: 'Delete', onActivate: () => undefined}],
    };
    const tree = renderWithTheme(
      <Item
        id="r"
        label="Ada"
        swipeActions={swipeActions}
        backGesture="always"
      />,
    );
    mounted.push(tree);
    const props = tree.root.findAll(
      node =>
        typeof node.type === 'string' && node.props.hostProps !== undefined,
    )[0]!.props.hostProps as NativeSwipeRowProps;
    expect(props).toMatchObject({leadingDrag: 'none', trailingDrag: 'panel'});
    const actions = (
      element(tree).props.accessibilityActions as ReadonlyArray<{name: string}>
    ).map(action => action.name);
    expect(actions).toContain('swipe-leading-0');
    expect(recording.snaps).toEqual([]);
  });

  it('an unset backGesture sends the revision-1 rule (panel) and needs no revision', () => {
    createRecordingGestures();
    const tree = renderWithTheme(
      <Item
        id="r"
        label="Ada"
        swipeActions={{
          trailing: [{label: 'Delete', onActivate: () => undefined}],
        }}
      />,
    );
    mounted.push(tree);
    const props = tree.root.findAll(
      node =>
        typeof node.type === 'string' && node.props.hostProps !== undefined,
    )[0]!.props.hostProps as NativeSwipeRowProps;
    expect(props).toMatchObject({leadingDrag: 'panel', trailingDrag: 'panel'});
  });

  it('a row with backGesture is drawn where the native row is below revision 2 or unknown: the contract is never silently ignored', () => {
    for (const revision of [1, null]) {
      if (revision === null) {
        setPlatformInfoModuleForTesting(null);
      } else {
        swipeRowAtRevision(revision);
      }
      createRecordingGestures();
      const tree = renderWithTheme(
        <Item
          id={`r${String(revision)}`}
          label="Ada"
          swipeActions={{
            trailing: [{label: 'Delete', onActivate: () => undefined}],
          }}
          backGesture="never"
        />,
      );
      mounted.push(tree);
      expect(
        tree.root.findAll(
          node =>
            (node.type as {displayName?: string}).displayName ===
            RECORDED_SWIPE_ROW,
        ),
      ).toHaveLength(0);
      expect(
        typeof findByTestID(tree.root, `r${String(revision)}-swipe`).props
          .onMoveShouldSetResponder,
      ).toBe('function');
    }
  });
});
