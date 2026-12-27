// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The CommandPalette sheet's keyboard lift on Android with the platform's keyboard dock (AstryxKeyboardDock r3): the
 * panel's rise is the dock's native translation following the IME's animated inset, and JavaScript lays the lift out
 * only at the dock's settled report — never from React Native's keyboard event, which carries the END inset ahead of
 * the IME's motion (the palette snapped 3–4 frames early, leaving a scrim band of up to 131 px below it). The
 * native arithmetic is KeyboardDockMath (JVM-tested), mirrored here by `dockTranslation` so the props JavaScript hands
 * the dock are checked for where they put the panel on a frame of the IME's show and hide. iOS keeps the laid-out lift.
 */
import React from 'react';
import {Dimensions, Platform} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {
  KEYBOARD_DOCK_NAME,
  resetPlatformRegistryForTesting,
  setViewRegisteredForTesting,
} from '../../platform/src/testing';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {findByTestID} from '../../test/tree';
import {InsetsProvider} from '../platform/insets';
import {
  NO_KEYBOARD,
  dockedFrame,
  resetKeyboardFrameForTesting,
  setKeyboardFrameForTesting,
} from '../platform/keyboard';
import {CommandPalette} from './CommandPalette';
import {COMMAND_PALETTE_SHEET_FRACTION} from './CommandPalette.styles';
import {commandSource} from './internal/samples';

jest.mock('../internal/nativeDriver', () => ({USE_NATIVE_DRIVER: false}));

const H = Dimensions.get('window').height;
const TOP = 24;
/** The navigation bar (gesture navigation's 24 dp; the window's bottom inset under edge-to-edge). */
const BAR = 24;
/** A docked IME's window band, navigation bar included. */
const IME = 312;
const REST_HEIGHT = Math.min(H - TOP, H * COMMAND_PALETTE_SHEET_FRACTION);
const ROOM = Math.max(0, H - TOP - REST_HEIGHT);
/** The settled lift for this IME: its band less the navigation bar the panel already pads, within the room. */
const LIFT = Math.min(IME - BAR, ROOM);

/** KeyboardDockMath (desiredInset + translation) in dp: positive moves the dock's children down. */
function dockTranslation({
  laidOut,
  rest,
  overlapNow,
  overlapFull,
  isAnimating,
}: {
  laidOut: number;
  rest: number;
  overlapNow: number;
  overlapFull: number;
  isAnimating: boolean;
}): number {
  const safeRest = Math.max(0, rest);
  const now = Math.max(0, overlapNow);
  let desired: number;
  if (overlapFull <= 0) {
    desired = Math.max(safeRest, now);
  } else {
    const floor = Math.min(safeRest, overlapFull);
    const progress = Math.min(1, Math.max(0, now / overlapFull));
    desired = Math.max(floor + (safeRest - floor) * (1 - progress), now);
  }
  const t = laidOut - desired;
  return !isAnimating && Math.abs(t) <= 1.5 ? 0 : t;
}

const mounted: ReactTestRenderer[] = [];
let os: {restore(): void} | null = null;
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
  resetKeyboardFrameForTesting();
  resetPlatformRegistryForTesting();
  os?.restore();
  os = null;
  jest.restoreAllMocks();
});

function mount({isOpen = true}: {isOpen?: boolean} = {}) {
  const tree = renderWithTheme(
    <InsetsProvider insets={{top: TOP, right: 0, bottom: BAR, left: 0}}>
      <CommandPalette
        id="p"
        isOpen={isOpen}
        onOpenChange={() => undefined}
        searchSource={commandSource}
      />
    </InsetsProvider>,
  );
  mounted.push(tree);
  act(() => jest.runAllTimers()); // the entrance
  return tree;
}

type DockProps = {
  bottomInset: number;
  restingInset: number;
  followsKeyboard: boolean;
  pointerEvents?: string;
  onKeyboardDockChange: (event: {
    nativeEvent: {height: number; overlap: number; settled: boolean};
  }) => void;
};
const docks = (tree: ReactTestRenderer): ReactTestInstance[] =>
  tree.root.findAll(node => String(node.type) === KEYBOARD_DOCK_NAME);
const liftDock = (tree: ReactTestRenderer): ReactTestInstance =>
  docks(tree)[0]!;
const liftProps = (tree: ReactTestRenderer): DockProps =>
  liftDock(tree).props as DockProps;
const laidOutLift = (tree: ReactTestRenderer): number =>
  (flattenedStyle(liftDock(tree)).paddingBottom as number | undefined) ?? 0;
const panel = (tree: ReactTestRenderer) =>
  flattenedStyle(findByTestID(tree.root, 'p'));
/** The Modal's content area (B09's ModalHost): the iOS lift pads it; the native lift never does. */
const content = (tree: ReactTestRenderer) =>
  flattenedStyle(
    tree.root.find(
      node =>
        typeof node.type === 'string' &&
        node.props.pointerEvents === 'box-none' &&
        flattenedStyle(node).justifyContent === 'flex-end' &&
        String(node.type) !== KEYBOARD_DOCK_NAME,
    ),
  );
const report = (tree: ReactTestRenderer, height: number, settled: boolean) =>
  act(() =>
    liftProps(tree).onKeyboardDockChange({
      nativeEvent: {height, overlap: height, settled},
    }),
  );
/** The keyboard event React Native sends (Android: the IME less the navigation bar, at the IME's top), ahead of the IME. */
const keyboardEvent = (ime: number) =>
  act(() =>
    setKeyboardFrameForTesting(
      ime > 0
        ? dockedFrame(
            {
              endCoordinates: {
                screenX: 0,
                screenY: H - ime,
                width: 400,
                height: ime - BAR,
              },
              duration: 0,
            },
            H,
            'android',
          )
        : NO_KEYBOARD,
    ),
  );
/** How far above the window's bottom the dock's translation puts the panel's bottom while the IME's inset is `now`. */
const rise = (
  tree: ReactTestRenderer,
  now: number,
  full: number,
  isAnimating: boolean,
) => {
  const {bottomInset, restingInset} = liftProps(tree);
  return (
    laidOutLift(tree) -
    dockTranslation({
      laidOut: bottomInset,
      rest: restingInset,
      overlapNow: now,
      overlapFull: full,
      isAnimating,
    })
  );
};
/** Where the panel's content ends (above the window's bottom): its bottom plus its own bottom padding. */
const contentBottom = (
  tree: ReactTestRenderer,
  now: number,
  full: number,
  isAnimating: boolean,
) => rise(tree, now, full, isAnimating) + (panel(tree).paddingBottom as number);
/** The panel's top edge, from the window's top. */
const panelTop = (
  tree: ReactTestRenderer,
  now: number,
  full: number,
  isAnimating: boolean,
) => H - rise(tree, now, full, isAnimating) - (panel(tree).height as number);

describe('CommandPalette (Android, native keyboard dock): the sheet follows the IME on the UI thread', () => {
  beforeEach(() => {
    os = jest.replaceProperty(Platform, 'OS', 'android');
    setViewRegisteredForTesting(KEYBOARD_DOCK_NAME, true);
  });

  it('the sheet sits in a touch-through dock filling the window; at rest nothing moves and the layout is the laid-out lift’s', () => {
    const tree = mount();
    expect(liftProps(tree)).toMatchObject({
      followsKeyboard: true,
      pointerEvents: 'box-none',
      bottomInset: BAR,
      restingInset: BAR,
    });
    expect(flattenedStyle(liftDock(tree))).toMatchObject({
      position: 'absolute',
      top: 0,
      bottom: 0,
      justifyContent: 'flex-end',
    });
    expect(laidOutLift(tree)).toBe(0);
    expect(content(tree).paddingBottom).toBeUndefined();
    expect(panel(tree)).toMatchObject({
      height: H * COMMAND_PALETTE_SHEET_FRACTION,
      paddingBottom: BAR,
    });
    expect(rise(tree, 0, 0, false)).toBe(0);
  });

  it('show: no lift change on the keyboard event or the start report; the panel never stands above the IME; it lands at the settled report with no move', () => {
    const tree = mount();
    keyboardEvent(IME);
    expect(laidOutLift(tree)).toBe(0);
    expect(content(tree).paddingBottom).toBeUndefined();
    expect(panel(tree)).toMatchObject({
      height: REST_HEIGHT,
      paddingBottom: BAR,
    });
    report(tree, IME, false);
    expect(laidOutLift(tree)).toBe(0);
    expect(panel(tree)).toMatchObject({
      height: REST_HEIGHT,
      paddingBottom: BAR,
    });
    // Before the IME moves the panel stays; on every frame its bottom is at or under the IME's top (no scrim band), and
    // it rises only by its room, in step with the IME's last `ROOM` dp.
    expect(rise(tree, 0, IME, true)).toBe(0);
    for (let now = 0; now <= IME; now += 8) {
      const r = rise(tree, now, IME, true);
      expect(r).toBeLessThanOrEqual(now + 1e-6);
      expect(r).toBeGreaterThanOrEqual(-1e-6);
    }
    expect(rise(tree, IME, IME, true)).toBeCloseTo(LIFT, 6);
    const endTop = panelTop(tree, IME, IME, true);
    // Settled: the lift is laid out, the translation is 0 and nothing moves; the content ends on the IME's top.
    report(tree, IME, true);
    expect(laidOutLift(tree)).toBeCloseTo(LIFT, 6);
    expect(rise(tree, IME, IME, false)).toBeCloseTo(LIFT, 6);
    expect(panelTop(tree, IME, IME, false)).toBeCloseTo(endTop, 6);
    expect(contentBottom(tree, IME, IME, false)).toBeCloseTo(IME, 6);
  });

  it('settled positions are the laid-out lift’s: panel top at the window’s top inset, content ending on the IME', () => {
    const tree = mount();
    keyboardEvent(IME);
    report(tree, IME, false);
    report(tree, IME, true);
    // The old layout: Modal content padded by the keyboard, panel height min(window − top − keyboard, 92 %), padding 0.
    const oldHeight = Math.min(
      H - TOP - IME,
      H * COMMAND_PALETTE_SHEET_FRACTION,
    );
    expect(panelTop(tree, IME, IME, false)).toBeCloseTo(H - IME - oldHeight, 6);
    expect(contentBottom(tree, IME, IME, false)).toBeCloseTo(IME, 6);
  });

  it('hide: no lift change on the keyboard event or the start report; the panel descends with the IME, never above it; rest at the settled report with no move', () => {
    const tree = mount();
    keyboardEvent(IME);
    report(tree, IME, false);
    report(tree, IME, true);
    keyboardEvent(0);
    expect(laidOutLift(tree)).toBeCloseTo(LIFT, 6);
    report(tree, 0, false);
    expect(laidOutLift(tree)).toBeCloseTo(LIFT, 6);
    expect(panel(tree).paddingBottom).toBeCloseTo(IME - LIFT, 6);
    expect(rise(tree, IME, IME, true)).toBeCloseTo(LIFT, 6);
    for (let now = IME; now >= 0; now -= 8) {
      const r = rise(tree, now, IME, true);
      expect(r).toBeLessThanOrEqual(Math.max(now, 0) + 1e-6);
      expect(r).toBeGreaterThanOrEqual(-1e-6);
    }
    expect(rise(tree, 0, IME, true)).toBeCloseTo(0, 6);
    report(tree, 0, true);
    expect(laidOutLift(tree)).toBe(0);
    expect(panel(tree)).toMatchObject({
      height: REST_HEIGHT,
      paddingBottom: BAR,
    });
    expect(liftProps(tree)).toMatchObject({
      bottomInset: BAR,
      restingInset: BAR,
    });
    expect(rise(tree, 0, IME, false)).toBe(0);
  });

  it('a closed palette forgets the lift: the next opening starts at rest', () => {
    const tree = mount();
    keyboardEvent(IME);
    report(tree, IME, true);
    keyboardEvent(0);
    act(() =>
      tree.update(
        <InsetsProvider insets={{top: TOP, right: 0, bottom: BAR, left: 0}}>
          <CommandPalette
            id="p"
            isOpen={false}
            onOpenChange={() => undefined}
            searchSource={commandSource}
          />
        </InsetsProvider>,
      ),
    );
    act(() => jest.runAllTimers());
    act(() =>
      tree.update(
        <InsetsProvider insets={{top: TOP, right: 0, bottom: BAR, left: 0}}>
          <CommandPalette
            id="p"
            isOpen
            onOpenChange={() => undefined}
            searchSource={commandSource}
          />
        </InsetsProvider>,
      ),
    );
    act(() => jest.runAllTimers());
    expect(laidOutLift(tree)).toBe(0);
    expect(panel(tree)).toMatchObject({
      height: REST_HEIGHT,
      paddingBottom: BAR,
    });
  });
});

describe('CommandPalette keyboard lift elsewhere: unchanged', () => {
  it('iOS: no dock; the Modal content pads the keyboard and the sheet shrinks to fit', () => {
    os = jest.replaceProperty(Platform, 'OS', 'ios');
    const tree = mount();
    expect(docks(tree)).toHaveLength(0);
    act(() =>
      setKeyboardFrameForTesting({top: H - 400, height: 400, duration: 0}),
    );
    expect(content(tree).paddingBottom).toBe(400);
    expect(panel(tree)).toMatchObject({
      height: Math.min(H - TOP - 400, H * COMMAND_PALETTE_SHEET_FRACTION),
      paddingBottom: 0,
    });
  });

  it('Android without the dock (older binary): the laid-out lift from the shared frame', () => {
    os = jest.replaceProperty(Platform, 'OS', 'android');
    const tree = mount();
    expect(docks(tree)).toHaveLength(0);
    keyboardEvent(IME);
    expect(content(tree).paddingBottom).toBe(IME);
  });
});
