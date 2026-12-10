// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The drawn modal sheet's keyboard lift on Android with the platform's keyboard dock (AstryxKeyboardDock r3): the panel's
 * rise is the dock's native translation following the IME's animated inset, and JavaScript lays the lift out only at the
 * dock's settled report — never from React Native's keyboard event, which carries the END inset ahead of the IME's
 * motion (the Chat New message sheet leapt a keyboard's height above the still-hidden IME). The native arithmetic
 * is KeyboardDockMath (JVM-tested), mirrored here by `dockTranslation` so the props JavaScript hands the dock are checked
 * for where they put the panel on a frame of the IME's show and hide.
 */
import React from 'react';
import {Dimensions, Platform, Text} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {
  KEYBOARD_DOCK_NAME,
  resetPlatformRegistryForTesting,
  setViewRegisteredForTesting,
} from '../../platform/src/testing';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {findByTestID, queryByTestID} from '../../test/tree';
import {KeyboardAccessoryView} from '../KeyboardAccessoryView/KeyboardAccessoryView';
import {InsetsProvider} from '../platform/insets';
import {
  NO_KEYBOARD,
  dockedFrame,
  resetKeyboardFrameForTesting,
  setKeyboardFrameForTesting,
} from '../platform/keyboard';
import {BottomSheet, type BottomSheetProps} from './BottomSheet';
import {SHEET_HEIGHT_FRACTION} from './BottomSheet.styles';

jest.mock('../internal/nativeDriver', () => ({USE_NATIVE_DRIVER: false}));

const H = Dimensions.get('window').height;
const TOP = 24;
/** The navigation bar (gesture navigation's 24 dp; the window's bottom inset under edge-to-edge). */
const BAR = 24;
/** A docked IME's window band, navigation bar included (Pixel 7, gesture navigation: 312 dp). */
const IME = 312;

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
  if (overlapFull <= 0) desired = Math.max(safeRest, now);
  else {
    const floor = Math.min(safeRest, overlapFull);
    const progress = Math.min(1, Math.max(0, now / overlapFull));
    desired = Math.max(floor + (safeRest - floor) * (1 - progress), now);
  }
  const t = laidOut - desired;
  return !isAnimating && Math.abs(t) <= 1.5 ? 0 : t;
}

const mounted: ReactTestRenderer[] = [];
let os: {restore(): void} | null = null;
beforeEach(() => {
  os = jest.replaceProperty(Platform, 'OS', 'android');
  setViewRegisteredForTesting(KEYBOARD_DOCK_NAME, true);
});
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
  resetKeyboardFrameForTesting();
  resetPlatformRegistryForTesting();
  os?.restore();
  jest.restoreAllMocks();
});

function mount(props: Partial<BottomSheetProps> = {}) {
  const tree = renderWithTheme(
    <InsetsProvider insets={{top: TOP, right: 0, bottom: BAR, left: 0}}>
      <BottomSheet
        id="s"
        label="New message"
        isOpen
        onOpenChange={jest.fn()}
        height="capped"
        {...props}>
        {props.children ?? <Text>Body</Text>}
      </BottomSheet>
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
/** The window's lift dock: the outermost native dock (a composer's dock inside the panel comes after it). */
const liftDock = (tree: ReactTestRenderer): ReactTestInstance =>
  docks(tree)[0]!;
const liftProps = (tree: ReactTestRenderer): DockProps =>
  liftDock(tree).props as DockProps;
const laidOutLift = (tree: ReactTestRenderer): number =>
  (flattenedStyle(liftDock(tree)).paddingBottom as number | undefined) ?? 0;
const panelHeight = (tree: ReactTestRenderer): number =>
  flattenedStyle(findByTestID(tree.root, 's')).height as number;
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
/** How far above its laid-out place the dock's translation puts the panel's bottom while the IME's inset is `now`. */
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

describe('BottomSheet (Android, native keyboard dock): the keyboard lift follows the IME on the UI thread', () => {
  it('the window holds a touch-through lift dock over the scrim; the window root is never padded', () => {
    const tree = mount();
    expect(liftProps(tree)).toMatchObject({
      followsKeyboard: true,
      pointerEvents: 'box-none',
      bottomInset: BAR,
      restingInset: BAR,
    });
    expect(laidOutLift(tree)).toBe(0);
    expect(
      flattenedStyle(findByTestID(tree.root, 's-modal')).paddingBottom,
    ).toBeUndefined();
    // At rest the translation is 0: the panel sits where it is laid out.
    expect(rise(tree, 0, 0, false)).toBe(0);
  });

  it('show: no lift change on the keyboard event or the start report; the panel rises with the IME frame by frame; the lift lands at the settled report with no move', () => {
    const tree = mount();
    const height = panelHeight(tree);
    const expected = Math.min(
      IME - BAR,
      H - TOP - H * SHEET_HEIGHT_FRACTION.capped,
    );
    // React Native's event: the END inset, ahead of the IME's motion. Nothing is laid out from it.
    keyboardEvent(IME);
    expect(laidOutLift(tree)).toBe(0);
    expect(
      flattenedStyle(findByTestID(tree.root, 's-modal')).paddingBottom,
    ).toBeUndefined();
    expect(panelHeight(tree)).toBe(height);
    // The dock's start report (the IME's end state): still nothing laid out.
    report(tree, IME, false);
    expect(laidOutLift(tree)).toBe(0);
    // Before the IME moves the panel stays; then its bottom stands the body's bottom inset (the navigation bar) below
    // the IME's top on every frame: it starts rising once the IME has covered that inset.
    expect(rise(tree, 0, IME, true)).toBe(0);
    expect(rise(tree, BAR / 2, IME, true)).toBe(0);
    expect(rise(tree, 100, IME, true)).toBe(100 - BAR);
    expect(rise(tree, IME, IME, true)).toBe(expected);
    // Settled: the lift is laid out, the translation is 0 — the panel does not move — and its height never changed.
    report(tree, IME, true);
    expect(laidOutLift(tree)).toBe(expected);
    expect(rise(tree, IME, IME, false)).toBe(expected);
    expect(
      dockTranslation({
        laidOut: liftProps(tree).bottomInset,
        rest: liftProps(tree).restingInset,
        overlapNow: IME,
        overlapFull: IME,
        isAnimating: false,
      }),
    ).toBe(0);
    expect(panelHeight(tree)).toBe(height);
  });

  it('hide: the panel falls with the IME frame by frame from its laid-out lift, and the lift goes at the settled report with no move', () => {
    const tree = mount();
    keyboardEvent(IME);
    report(tree, IME, false);
    report(tree, IME, true);
    const lift = laidOutLift(tree);
    expect(lift).toBeGreaterThan(0);
    // The hide's event and start report change nothing laid out (the old code dropped or held the panel at once).
    keyboardEvent(0);
    report(tree, 0, false);
    expect(laidOutLift(tree)).toBe(lift);
    // Each frame of the IME's fall: the panel's rise is the IME's inset less the navigation bar, down to its rest.
    expect(rise(tree, IME, IME, true)).toBe(lift);
    expect(rise(tree, 200, IME, true)).toBe(200 - BAR);
    expect(rise(tree, BAR / 2, IME, true)).toBe(0);
    expect(rise(tree, 0, IME, true)).toBe(0);
    report(tree, 0, true);
    expect(laidOutLift(tree)).toBe(0);
    expect(rise(tree, 0, IME, false)).toBe(0);
  });

  it('a tall sheet rises only by its room (its top never passes the top limit); the body pads the part under the IME', () => {
    const tree = mount({height: 'tall'});
    const height = panelHeight(tree);
    const room = Math.max(0, H - TOP - H * SHEET_HEIGHT_FRACTION.tall);
    keyboardEvent(IME);
    report(tree, IME, false);
    expect(rise(tree, IME, IME, true)).toBeCloseTo(room);
    report(tree, IME, true);
    expect(laidOutLift(tree)).toBeCloseTo(room);
    expect(rise(tree, IME, IME, false)).toBeCloseTo(room);
    expect(panelHeight(tree)).toBe(height);
    // The body's bottom padding is what the risen IME covers of the panel: its content ends on the IME's top.
    const body = findByTestID(tree.root, 's').findAll(
      node =>
        typeof node.props.onScroll === 'function' &&
        node.props.contentContainerStyle !== undefined,
    )[0]!;
    expect(
      flattenedStyle({
        props: {style: body.props.contentContainerStyle},
      } as unknown as ReactTestInstance).paddingBottom,
    ).toBeCloseTo(16 + (IME - room));
  });

  it("a KeyboardAccessoryView in the body rests on the body's inset (no second navigation bar); its overlap is 0 and its dock is parked (the panel's lift carries it)", () => {
    const tree = mount({
      children: (
        <KeyboardAccessoryView id="composer">
          <Text>c</Text>
        </KeyboardAccessoryView>
      ),
    });
    const composerDock = () =>
      docks(tree).find(node => node.props.testID === 'composer')!;
    expect(composerDock().props).toMatchObject({
      followsKeyboard: false,
      bottomInset: 0,
      restingInset: 0,
    });
    expect(flattenedStyle(composerDock()).paddingBottom).toBe(0);
    keyboardEvent(IME);
    report(tree, IME, false);
    expect(composerDock().props).toMatchObject({
      followsKeyboard: false,
      bottomInset: 0,
      restingInset: 0,
    });
    report(tree, IME, true);
    expect(composerDock().props).toMatchObject({
      followsKeyboard: false,
      bottomInset: 0,
      restingInset: 0,
    });
    expect(flattenedStyle(composerDock()).paddingBottom).toBe(0);
  });

  it("drag during show (Social Comments): a finger dragging the panel down as the IME settles never pads the body's composer", () => {
    // The composer's dock measured its overlap from its window place at the IME animation's end; with the panel still
    // dragged down by the finger that overlap counted the drag (60–118 px on the emulator), the padding landed from that
    // settled report, and the panel's spring back (a translation, no layout) re-reported nothing: the composer stayed
    // parked above the IME. The body's overlap is known (0): nothing the composer's dock reports can pad it.
    const tree = mount({
      height: 'tall',
      children: (
        <KeyboardAccessoryView id="composer">
          <Text>c</Text>
        </KeyboardAccessoryView>
      ),
    });
    const composerDock = () =>
      docks(tree).find(node => node.props.testID === 'composer')!;
    const composerReport = (
      height: number,
      overlap: number,
      settled: boolean,
    ) =>
      act(() =>
        (composerDock().props as Partial<DockProps>).onKeyboardDockChange?.({
          nativeEvent: {height, overlap, settled},
        }),
      );
    keyboardEvent(IME);
    report(tree, IME, false);
    composerReport(IME, 0, false);
    // The finger drags the panel down; the IME settles meanwhile: the composer's dock sees the dragged place.
    report(tree, IME, true);
    composerReport(IME, 23, true);
    expect(flattenedStyle(composerDock()).paddingBottom).toBe(0);
    expect(composerDock().props).toMatchObject({
      bottomInset: 0,
      restingInset: 0,
    });
    // Its translation is 0 on every frame (parked): only the lift dock moves the panel, the composer with it.
    expect(composerDock().props).toMatchObject({followsKeyboard: false});
    // The panel springs back; the hide still pads nothing.
    keyboardEvent(0);
    report(tree, 0, false);
    composerReport(0, 0, false);
    report(tree, 0, true);
    composerReport(0, 0, true);
    expect(flattenedStyle(composerDock()).paddingBottom).toBe(0);
  });

  it('hug sheets, footer sheets and a binary without the dock keep the lift laid out from the keyboard frame', () => {
    const hug = mount({height: 'hug'});
    expect(queryByTestID(hug.root, 's-lift')).toBeNull();
    keyboardEvent(IME);
    expect(
      flattenedStyle(findByTestID(hug.root, 's-modal')).paddingBottom,
    ).toBe(IME);
    keyboardEvent(0);
    const footer = mount({id: 'f', footer: <Text>Done</Text>});
    expect(queryByTestID(footer.root, 'f-lift')).toBeNull();
    resetPlatformRegistryForTesting();
    const older = mount({id: 'o'});
    expect(queryByTestID(older.root, 'o-lift')).toBeNull();
  });
});

describe('BottomSheet (Android, native keyboard dock): a riding footer follows the IME on the UI thread', () => {
  const footerDock = (tree: ReactTestRenderer): ReactTestInstance =>
    docks(tree).find(node => node.props.testID === 's-footer-dock')!;
  const footerProps = (tree: ReactTestRenderer): DockProps =>
    footerDock(tree).props as DockProps;
  const footerPad = (tree: ReactTestRenderer): number =>
    (flattenedStyle(footerDock(tree)).paddingBottom as number | undefined) ?? 0;
  const footerRowPad = (tree: ReactTestRenderer): number =>
    flattenedStyle(
      tree.root.findAll(
        node =>
          node.props.testID === 's-footer' && typeof node.type === 'string',
      )[0]!,
    ).paddingBottom as number;
  const footerReport = (
    tree: ReactTestRenderer,
    height: number,
    settled: boolean,
  ) =>
    act(() =>
      footerProps(tree).onKeyboardDockChange({
        nativeEvent: {height, overlap: height, settled},
      }),
    );
  /** Where the dock's translation puts the footer's content: its height above the window's bottom (the dock's bottom). */
  const footerAbove = (
    tree: ReactTestRenderer,
    now: number,
    full: number,
    isAnimating: boolean,
  ) => {
    const {bottomInset, restingInset} = footerProps(tree);
    return (
      footerPad(tree) -
      dockTranslation({
        laidOut: bottomInset,
        rest: restingInset,
        overlapNow: now,
        overlapFull: full,
        isAnimating,
      })
    );
  };
  const offsetOf = (tree: ReactTestRenderer) =>
    (
      flattenedStyle(findByTestID(tree.root, 's')).transform as Array<{
        translateY: number;
      }>
    )[0]!.translateY;
  const mountFooter = (props: Partial<BottomSheetProps> = {}) =>
    mount({
      height: 'tall',
      snapPoints: [],
      footer: <Text>Reply</Text>,
      ...props,
    });

  it('the footer is a followed dock resting on the navigation bar; no lift dock, no window padding', () => {
    const tree = mountFooter();
    expect(queryByTestID(tree.root, 's-lift')).toBeNull();
    expect(footerProps(tree)).toMatchObject({
      followsKeyboard: true,
      bottomInset: BAR,
      restingInset: BAR,
    });
    expect(footerPad(tree)).toBe(BAR);
    expect(footerAbove(tree, 0, 0, false)).toBe(BAR);
  });

  it('show: no footer change on the keyboard event or the start report; it rides the IME frame by frame; its padding lands at the settled report with no move', () => {
    const tree = mountFooter();
    const row = footerRowPad(tree);
    const height = panelHeight(tree);
    keyboardEvent(IME);
    expect(footerProps(tree)).toMatchObject({
      bottomInset: BAR,
      restingInset: BAR,
    });
    expect(footerPad(tree)).toBe(BAR);
    expect(footerRowPad(tree)).toBe(row);
    footerReport(tree, IME, false);
    expect(footerProps(tree)).toMatchObject({
      bottomInset: BAR,
      restingInset: BAR,
    });
    expect(footerPad(tree)).toBe(BAR);
    // Each frame: the footer's content stands on the IME's drawn top once the IME has covered the navigation bar.
    expect(footerAbove(tree, 0, IME, true)).toBe(BAR);
    expect(footerAbove(tree, BAR / 2, IME, true)).toBe(BAR);
    expect(footerAbove(tree, 100, IME, true)).toBe(100);
    expect(footerAbove(tree, IME, IME, true)).toBe(IME);
    // Settled: the computed overlap is laid out (the IME's band; nothing rests under it) and the translation is 0.
    footerReport(tree, IME, true);
    expect(footerProps(tree)).toMatchObject({
      bottomInset: IME,
      restingInset: BAR,
    });
    expect(footerPad(tree)).toBe(IME);
    expect(footerAbove(tree, IME, IME, false)).toBe(IME);
    expect(
      dockTranslation({
        laidOut: IME,
        rest: BAR,
        overlapNow: IME,
        overlapFull: IME,
        isAnimating: false,
      }),
    ).toBe(0);
    // The panel never moved or resized; the row's own padding never changed.
    expect(
      flattenedStyle(findByTestID(tree.root, 's-modal')).paddingBottom,
    ).toBeUndefined();
    expect(panelHeight(tree)).toBe(height);
    expect(footerRowPad(tree)).toBe(row);
  });

  it('hide: no footer change on the keyboard event; the padding falls at the start report and the footer rides the IME down frame by frame; nothing moves at the settled report', () => {
    const tree = mountFooter();
    keyboardEvent(IME);
    footerReport(tree, IME, false);
    footerReport(tree, IME, true);
    expect(footerPad(tree)).toBe(IME);
    keyboardEvent(0);
    expect(footerProps(tree)).toMatchObject({
      bottomInset: IME,
      restingInset: BAR,
    });
    expect(footerPad(tree)).toBe(IME);
    // The start report: the body grows behind the footer at once; the footer stays on the IME's drawn top.
    footerReport(tree, 0, false);
    expect(footerProps(tree)).toMatchObject({
      bottomInset: BAR,
      restingInset: BAR,
    });
    expect(footerAbove(tree, IME, IME, true)).toBe(IME);
    expect(footerAbove(tree, 200, IME, true)).toBe(200);
    expect(footerAbove(tree, BAR / 2, IME, true)).toBe(BAR);
    expect(footerAbove(tree, 0, IME, true)).toBe(BAR);
    footerReport(tree, 0, true);
    expect(footerProps(tree)).toMatchObject({
      bottomInset: BAR,
      restingInset: BAR,
    });
    expect(footerAbove(tree, 0, IME, false)).toBe(BAR);
  });

  it("hide with the start report's padding not yet committed (a busy JS thread): the footer never goes below its rest on any IME frame (one-frame dip)", () => {
    // The props the dock holds from the keyboard-up commit are all it has until the padding the start report schedules is
    // committed; on the emulator that commit can land after the IME has gone (3-button light, 2/8 runs, the footer
    // 32–58 px below its rest for one frame). Those props alone must floor the footer at its rest.
    const tree = mountFooter();
    keyboardEvent(IME);
    footerReport(tree, IME, false);
    footerReport(tree, IME, true);
    const upProps = footerProps(tree);
    const above = (now: number, isAnimating: boolean) =>
      footerPad(tree) -
      dockTranslation({
        laidOut: upProps.bottomInset,
        rest: upProps.restingInset,
        overlapNow: now,
        overlapFull: IME,
        isAnimating,
      });
    for (const now of [IME, 200, 100, BAR + 1, BAR, BAR / 2, 1, 0])
      expect(above(now, true)).toBeGreaterThanOrEqual(BAR);
    expect(above(BAR / 2, true)).toBe(BAR);
    expect(above(0, true)).toBe(BAR);
    // The IME's animation ended (imeNow 0, not animating) before the commit: the footer stands at its rest.
    expect(above(0, false)).toBe(BAR);
    // Above the rest the footer still rides the IME's drawn top (the hide's same-frame start is kept).
    expect(above(200, true)).toBe(200);
  });

  it("a footer sheet at a lower stop rises to its top stop at the dock's start report (not the keyboard event) and returns on hide", () => {
    const tree = mountFooter({snapPoints: [0.5], detentIndex: 1});
    const half = offsetOf(tree);
    expect(half).toBeGreaterThan(0);
    keyboardEvent(IME);
    act(() => jest.runAllTimers());
    expect(offsetOf(tree)).toBeCloseTo(half);
    footerReport(tree, IME, false);
    act(() => jest.runAllTimers());
    expect(offsetOf(tree)).toBeCloseTo(0);
    // The padding is the IME's band at the top stop, laid out at the settled report.
    expect(footerProps(tree).bottomInset).toBe(BAR);
    footerReport(tree, IME, true);
    expect(footerProps(tree).bottomInset).toBe(IME);
    keyboardEvent(0);
    footerReport(tree, 0, false);
    act(() => jest.runAllTimers());
    expect(offsetOf(tree)).toBeCloseTo(half);
  });

  it("a footer sheet presented from inside a lifted sheet's body (the Tokenizer sheet in Chat New message) rests on the navigation bar, not flush under it", () => {
    // The outer sheet (capped, no footer) lifts natively and its body pads the window's inset itself, so accessories in
    // that body rest on it (AccessoryRestsOnSurfaceContext). The nested sheet's footer is not in that body's padding:
    // it must still rest above the bar (Clear all rested a navigation bar too low, under the 3-button bar).
    // Android draws each modal sheet in its own Modal rendered in place, so the nested sheet sits inside the outer body's
    // React tree (iOS shares one window at the first sheet's place). React Native's Jest Platform.select answers iOS
    // whatever Platform.OS says: answer Android's branch here.
    jest
      .spyOn(Platform, 'select')
      .mockImplementation(((spec: Record<string, unknown>) =>
        'android' in spec
          ? spec.android
          : 'native' in spec
            ? spec.native
            : spec.default) as typeof Platform.select);
    const tree = mount({
      children: (
        <BottomSheet
          id="t"
          label="To"
          isOpen
          onOpenChange={jest.fn()}
          height="tall"
          snapPoints={[]}
          footer={<Text>Clear all</Text>}>
          <KeyboardAccessoryView id="inner-composer">
            <Text>c</Text>
          </KeyboardAccessoryView>
        </BottomSheet>
      ),
    });
    act(() => jest.runAllTimers()); // the nested sheet's entrance
    const innerFooter = docks(tree).find(
      node => node.props.testID === 't-footer-dock',
    )!;
    expect(innerFooter.props).toMatchObject({
      followsKeyboard: true,
      bottomInset: BAR,
      restingInset: BAR,
    });
    expect(flattenedStyle(innerFooter).paddingBottom).toBe(BAR);
    // Keyboard up then hidden again: the footer returns to the bar's top.
    keyboardEvent(IME);
    act(() =>
      (innerFooter.props as DockProps).onKeyboardDockChange({
        nativeEvent: {height: IME, overlap: IME, settled: true},
      }),
    );
    keyboardEvent(0);
    act(() =>
      (
        docks(tree).find(node => node.props.testID === 't-footer-dock')!
          .props as DockProps
      ).onKeyboardDockChange({
        nativeEvent: {height: 0, overlap: 0, settled: false},
      }),
    );
    act(() =>
      (
        docks(tree).find(node => node.props.testID === 't-footer-dock')!
          .props as DockProps
      ).onKeyboardDockChange({
        nativeEvent: {height: 0, overlap: 0, settled: true},
      }),
    );
    expect(
      docks(tree).find(node => node.props.testID === 't-footer-dock')!.props,
    ).toMatchObject({bottomInset: BAR, restingInset: BAR});
    // The nested tall sheet does not lift natively (its footer rides), so an accessory in its body is no longer told the
    // outer body pads for it: it rests above the bar too, as it did before the outer lift went native.
    expect(
      docks(tree).find(node => node.props.testID === 'inner-composer')!.props,
    ).toMatchObject({restingInset: BAR});
    // Nor is it told the outer body's overlap (0): its own dock measures and follows, as outside any sheet.
    expect(
      docks(tree).find(node => node.props.testID === 'inner-composer')!.props,
    ).toMatchObject({followsKeyboard: true});
  });

  it('iOS, hug and no-scrim footer sheets and a binary without the dock keep the footer on the keyboard frame', () => {
    const hug = mount({id: 'h', height: 'hug', footer: <Text>Reply</Text>});
    expect(queryByTestID(hug.root, 'h-footer-dock')).toBeNull();
    const noScrim = mount({
      id: 'n',
      height: 'tall',
      snapPoints: [],
      hasScrim: false,
      footer: <Text>Reply</Text>,
    });
    expect(
      (findByTestID(noScrim.root, 'n-footer-dock').props as DockProps)
        .followsKeyboard,
    ).toBe(false);
    keyboardEvent(IME);
    expect(
      flattenedStyle(findByTestID(noScrim.root, 'n-footer-dock')).paddingBottom,
    ).toBe(IME);
    keyboardEvent(0);
    resetPlatformRegistryForTesting();
    const older = mount({
      id: 'o',
      height: 'tall',
      snapPoints: [],
      footer: <Text>Reply</Text>,
    });
    keyboardEvent(IME);
    expect(
      flattenedStyle(findByTestID(older.root, 'o-footer-dock')).paddingBottom,
    ).toBe(IME);
  });
});
