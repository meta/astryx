// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * BottomSheet's native path through the presentation-host seam (platform/presentationHost): which sheet presents, and what the
 * host is handed. The host here is a recording mock; what UIKit does with these props is the platform package's
 * simulator evidence. These tests check what the view sets, not what VoiceOver reads.
 */
import {
  DISMISS_SETTLE_MS,
  isDismissing,
  presentationMayWait,
} from '../platform/presentationSettle';
import React from 'react';
import {Dimensions, Modal, Text, View} from 'react-native';
import renderer, {act, type ReactTestRenderer} from 'react-test-renderer';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {expectAccessible} from '../../test/a11y';
import {findByTestID, press, queryByTestID} from '../../test/tree';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  PresentationHostProvider,
  selectPresentation,
  type PresentationHost,
  type PresentationHostProps,
  type PresentationKind,
} from '../platform/presentationHost';
import {BottomSheet, type BottomSheetProps} from './BottomSheet.ios';
import {SHEET_HEIGHT_FRACTION} from './BottomSheet.styles';
import {NATIVE_SHEET_CORNER, SHEET_CLOSE_SIZE} from './internal/closeButton';
import {detentOffsets, nativeStops} from './internal/detents';
import {NO_KEYBOARD, setKeyboardFrameForTesting} from '../platform/keyboard';
import {
  SheetOwnTitleContext,
  SheetTitleReportContext,
} from '../internal/sheetTitle';

jest.mock('../internal/nativeDriver', () => ({USE_NATIVE_DRIVER: false}));

const W = Dimensions.get('window');
const seen: PresentationHostProps[] = [];
function MockHost(props: PresentationHostProps): React.JSX.Element {
  seen.push(props);
  return <View testID="mock-sheet-host">{props.children}</View>;
}
const host = (
  available = true,
  kinds: ReadonlyArray<PresentationKind> = ['sheet'],
): PresentationHost => ({
  isAvailable: () => available,
  version: () => null,
  supports: kind => available && kinds.includes(kind),
  component: MockHost,
});
const last = () => seen[seen.length - 1]!;
const sheet = () => last().sheet!;

const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  seen.length = 0;
  jest.restoreAllMocks();
});

function mount(
  props: Partial<BottomSheetProps> = {},
  provided: PresentationHost | null = host(),
  mode: 'light' | 'dark' = 'light',
) {
  // One sheet at a time: open sheets share the stack, so an earlier tree left open would be covered by this one.
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  const onOpenChange = jest.fn();
  const element = (next: Partial<BottomSheetProps>) => (
    <PresentationHostProvider host={provided}>
      <BottomSheet
        id="s"
        label="Filters"
        isOpen
        onOpenChange={onOpenChange}
        {...next}>
        <Text>Body</Text>
      </BottomSheet>
    </PresentationHostProvider>
  );
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(themedElement(element(props), {mode}));
  });
  mounted.push(tree);
  const update = (next: Partial<BottomSheetProps>) =>
    act(() => tree.update(themedElement(element({...props, ...next}), {mode})));
  return {tree, onOpenChange, element, update};
}
const modals = (tree: ReactTestRenderer) => tree.root.findAllByType(Modal);

describe('selectPresentation', () => {
  it('auto and native take a host that supports the kind; drawn, no host or an unsupported kind draw', () => {
    expect(selectPresentation('auto', 'sheet', host())).toBe('native');
    expect(selectPresentation('native', 'sheet', host())).toBe('native');
    expect(selectPresentation('drawn', 'sheet', host())).toBe('drawn');
    expect(selectPresentation('auto', 'sheet', null)).toBe('drawn');
    expect(selectPresentation('auto', 'sheet', host(false))).toBe('drawn');
    expect(selectPresentation('native', 'sheet', host(false))).toBe('drawn');
    expect(selectPresentation('auto', 'popover', host())).toBe('drawn');
  });
});

describe('BottomSheet native path', () => {
  it('with no provider the sheet is drawn (a Modal), and the host never renders', () => {
    const {tree} = mount({}, null);
    expect(modals(tree)).toHaveLength(1);
    expect(queryByTestID(tree.root, 'mock-sheet-host')).toBeNull();
  });

  it('an available host presents the content as kind sheet: no drawn Modal, scrim or handle', () => {
    const {tree} = mount();
    expect(last().kind).toBe('sheet');
    expect(modals(tree)).toHaveLength(0);
    expect(findByTestID(tree.root, 'mock-sheet-host')).toBeTruthy();
    expect(queryByTestID(tree.root, 's-scrim')).toBeNull();
    expect(queryByTestID(tree.root, 's-handle')).toBeNull();
    expect(last().isPresented).toBe(true);
  });

  it('presentation="drawn" draws even with a host; "native" without one warns once and draws', () => {
    expect(modals(mount({presentation: 'drawn'}).tree)).toHaveLength(1);
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    expect(
      modals(mount({presentation: 'native'}, host(false)).tree),
    ).toHaveLength(1);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('no native presentation host supports sheets'),
    );
  });

  it('an unavailable host (Android, Jest, no pod), or one without the sheet kind, draws', () => {
    expect(modals(mount({}, host(false)).tree)).toHaveLength(1);
    expect(modals(mount({}, host(true, ['popover'])).tree)).toHaveLength(1);
  });

  it('gap gap-art-sheet-then-picker: from its close until UIKit reports it dismissed (plus the settle), a presentation waits', () => {
    const {update} = mount();
    act(() => last().onPresented?.({}));
    expect(presentationMayWait()).toBe(true); // open: a close in the same handler may race a picker
    update({isOpen: false});
    expect(isDismissing()).toBe(true);
    act(() => jest.advanceTimersByTime(DISMISS_SETTLE_MS * 2));
    expect(isDismissing()).toBe(true); // still on the screen: the host has not reported it gone
    act(() => last().onDismissed({}));
    act(() => jest.advanceTimersByTime(DISMISS_SETTLE_MS));
    expect(isDismissing()).toBe(false);
    expect(presentationMayWait()).toBe(false);
  });

  it('a blocked swipe (form) is reported by the host and changes nothing', () => {
    const {onOpenChange} = mount({purpose: 'form'});
    act(() => last().onDismissAttempt?.({}));
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("the host's attempt reason reaches onDismissAttempt (escape stays escape; anything else, or none, is a swipe)", () => {
    const onDismissAttempt = jest.fn();
    mount({purpose: 'form', onDismissAttempt});
    act(() => last().onDismissAttempt?.({reason: 'escape'}));
    act(() => last().onDismissAttempt?.({reason: 'swipe'}));
    act(() => last().onDismissAttempt?.({}));
    expect(onDismissAttempt.mock.calls).toEqual([
      [{reason: 'escape'}],
      [{reason: 'swipe'}],
      [{reason: 'swipe'}],
    ]);
  });

  it('a hidden sheet stays drawn in place (no host, no window)', () => {
    const {tree} = mount({isHidden: true});
    expect(queryByTestID(tree.root, 'mock-sheet-host')).toBeNull();
    expect(modals(tree)).toHaveLength(0);
  });

  it('maps the heights: tall → the platform full height, capped → the budget, snap points below in the drawn order', () => {
    mount({height: 'tall', snapPoints: [0.5, 0.2]});
    const budget = W.height * SHEET_HEIGHT_FRACTION.tall;
    expect(sheet().tallest).toBe('large');
    expect(sheet().heights).toEqual(
      detentOffsets(budget, [0.5, 0.2], W.height).map(
        offset => budget - offset,
      ),
    );
    expect(sheet().heights![1]).toBeCloseTo(W.height * 0.5);
    expect(sheet().heights![2]).toBeCloseTo(W.height * 0.2);
    // Without detentIndex it opens at the first snap point (0.5), not the tallest stop.
    expect(sheet().selectedIndex).toBe(1);
    seen.length = 0;
    mount({height: 'capped'});
    expect(sheet().tallest).toBe('height');
    expect(sheet().heights).toEqual([W.height * SHEET_HEIGHT_FRACTION.capped]);
  });

  it('every snap point is its own stop and the sheet opens at the first one (M2: peek lost, opened at Expanded)', () => {
    // The doc site's "peek, working height and full" example: three stops, opening at the peek.
    mount({height: 'tall', snapPoints: [0.12, 0.5]});
    expect(sheet().heights).toHaveLength(3);
    expect(sheet().heights![2]).toBeCloseTo(W.height * 0.12);
    expect(sheet().selectedIndex).toBe(2);
  });

  it('detentIndex picks the opening stop; without snap points it opens at full height', () => {
    mount({height: 'tall', snapPoints: [0.12, 0.5], detentIndex: 1});
    expect(sheet().selectedIndex).toBe(1);
    seen.length = 0;
    mount({height: 'tall', snapPoints: [0.12, 0.5], detentIndex: 0});
    expect(sheet().selectedIndex).toBe(0);
    seen.length = 0;
    mount({height: 'capped'});
    expect(sheet().selectedIndex).toBe(0);
  });

  it('hug waits for the content measurement, then presents at that height', () => {
    const {tree} = mount({height: 'hug'});
    expect(sheet().tallest).toBe('fit');
    expect(last().isPresented).toBe(false);
    const scroll = tree.root.findAll(
      node =>
        typeof node.props.onContentSizeChange === 'function' &&
        typeof node.props.automaticallyAdjustKeyboardInsets === 'boolean',
    )[0]!;
    // Chrome (root − viewport) plus the scroll content's own height: independent of the presented view's height.
    act(() =>
      findByTestID(tree.root, 's').props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: W.width, height: 300}},
      }),
    );
    act(() =>
      scroll.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: W.width, height: 200}},
      }),
    );
    expect(last().isPresented).toBe(false);
    act(() => scroll.props.onContentSizeChange(W.width, 140));
    expect(last().isPresented).toBe(true);
    expect(sheet().fitHeight).toBe(240);
    expect(sheet().heights).toEqual([240]);
    // The presented view shrinking the root (and its viewport) by the same amount does not move the fit height.
    act(() =>
      findByTestID(tree.root, 's').props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: W.width, height: 290}},
      }),
    );
    act(() =>
      scroll.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: W.width, height: 190}},
      }),
    );
    expect(sheet().fitHeight).toBe(240);
  });

  it('hug: nothing between the measured root and the content has a zero flex basis (Yoga would lay it out 0 pt tall)', () => {
    // The root has only a maxHeight, so its height comes from its content. A view on the way down with `flex: 1` (React
    // Native's zero basis) or flexBasis 0 is laid out at 0 pt in Yoga: the root then measures 0, remeasure never runs and
    // the sheet is never presented (build 29: the sheet window's LayerProvider root was `flex: 1`). CSS treats that
    // basis as content-sized, so the web preview showed nothing wrong.
    const {tree} = mount({height: 'hug'});
    const root = findByTestID(tree.root, 's');
    const scroll = tree.root.findAll(
      node =>
        typeof node.props.onContentSizeChange === 'function' &&
        typeof node.props.automaticallyAdjustKeyboardInsets === 'boolean',
    )[0]!;
    const zeroBasis: string[] = [];
    for (
      let node: typeof scroll | null = scroll;
      node && node !== root;
      node = node.parent
    ) {
      if (typeof node.type !== 'string') continue;
      const style = flattenedStyle(node) as {
        flex?: number;
        flexBasis?: number | string;
      };
      if (
        (typeof style.flex === 'number' && style.flex > 0) ||
        style.flexBasis === 0
      )
        zeroBasis.push(
          `${node.props.testID ?? node.type} ${JSON.stringify(style).slice(0, 80)}`,
        );
    }
    expect(zeroBasis).toEqual([]);
  });

  it('purpose: only info swipes away; the swipe and escape request close; required has no escape', () => {
    const info = mount();
    expect(last().canDismiss).toBe(true);
    act(() => last().onUserDismiss({reason: 'swipe'}));
    expect(info.onOpenChange).toHaveBeenCalledWith(false);
    act(() => findByTestID(info.tree.root, 's').props.onAccessibilityEscape());
    expect(info.onOpenChange).toHaveBeenCalledTimes(2);
    mount({purpose: 'form'});
    expect(last().canDismiss).toBe(false);
    const required = mount({purpose: 'required'});
    expect(last().canDismiss).toBe(false);
    const panel = findByTestID(required.tree.root, 's');
    expect(panel.props.onAccessibilityEscape).toBeUndefined();
    expectAccessible(panel, {role: 'alertdialog', label: 'Filters'});
  });

  it('a scrim sheet is modal; a no-scrim sheet is undimmed and leaves the page interactive', () => {
    mount();
    expect(last().isModal).toBe(true);
    const free = mount({hasScrim: false});
    expect(last().isModal).toBe(false);
    expect(
      findByTestID(free.tree.root, 's').props.accessibilityViewIsModal,
    ).toBe(false);
  });

  it("the container is the system's: the content root paints no surface, no radius, no shadow", () => {
    const {tree} = mount();
    const style = Object.assign(
      {},
      ...[findByTestID(tree.root, 's').props.style].flat(3).filter(Boolean),
    );
    expect(style.backgroundColor).toBeUndefined();
    expect(style.borderTopStartRadius).toBeUndefined();
    expect(style.boxShadow).toBeUndefined();
  });

  it('passes the app colour mode for the system material', () => {
    mount({}, host(), 'dark');
    expect(last().colorScheme).toBe('dark');
  });

  it('content that draws its own visible title (SheetOwnTitleContext): the strip is not a heading; the label stays the sheet name', () => {
    let tree!: ReactTestRenderer;
    act(() => mounted.splice(0).forEach(open => open.unmount()));
    act(() => {
      tree = renderer.create(
        themedElement(
          <PresentationHostProvider host={host()}>
            <SheetOwnTitleContext.Provider value>
              <BottomSheet
                id="s"
                label="Filters"
                isOpen
                onOpenChange={jest.fn()}>
                <Text>Body</Text>
              </BottomSheet>
            </SheetOwnTitleContext.Provider>
          </PresentationHostProvider>,
        ),
      );
    });
    mounted.push(tree);
    const strip = findByTestID(tree.root, 's-name');
    expect(strip.props.accessible).toBe(false);
    expect(strip.props.accessibilityRole).toBeUndefined();
    expect(
      tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.accessibilityLabel === 'Filters',
      ).length,
    ).toBeGreaterThan(0);
  });

  it('content that owns its title: the title it reports takes screen-reader focus once the sheet is presented (not Close)', () => {
    fakeAccessibilityInfo.reset();
    function Title(): React.JSX.Element {
      const report = React.useContext(SheetTitleReportContext);
      return (
        <Text
          ref={report as never}
          accessibilityRole="header"
          testID="own-title">
          Filters
        </Text>
      );
    }
    let tree!: ReactTestRenderer;
    act(() => mounted.splice(0).forEach(open => open.unmount()));
    act(() => {
      tree = renderer.create(
        themedElement(
          <PresentationHostProvider host={host()}>
            <SheetOwnTitleContext.Provider value>
              <BottomSheet
                id="s"
                label="Filters"
                isOpen
                onOpenChange={jest.fn()}>
                <Title />
              </BottomSheet>
            </SheetOwnTitleContext.Provider>
          </PresentationHostProvider>,
        ),
      );
    });
    mounted.push(tree);
    act(() => jest.runOnlyPendingTimers());
    expect(fakeAccessibilityInfo.focused).toEqual([]);
    act(() => last().onPresented?.({}));
    act(() => jest.runOnlyPendingTimers());
    expect(fakeAccessibilityInfo.focused).toHaveLength(1);
    expect(
      (fakeAccessibilityInfo.focused[0] as {props?: {testID?: string}}).props
        ?.testID,
    ).toBe('own-title');
  });

  it('the name is a heading over the grabber strip; QA-3: info draws a tappable Close in the strip, screen reader or not', () => {
    const {tree, onOpenChange} = mount();
    expectAccessible(findByTestID(tree.root, 's-name'), {
      role: 'header',
      label: 'Filters',
    });
    const row = flattenedStyle(findByTestID(tree.root, 's-close-row'));
    // Concentric with UIKit's corner (measured): a capped sheet is a floating partial stop (36 pt corner: inset 14).
    expect(row).toMatchObject({
      position: 'absolute',
      width: SHEET_CLOSE_SIZE,
      height: SHEET_CLOSE_SIZE,
      top: NATIVE_SHEET_CORNER.floating - SHEET_CLOSE_SIZE / 2,
      end: NATIVE_SHEET_CORNER.floating - SHEET_CLOSE_SIZE / 2,
    });
    press(findByTestID(tree.root, 's-close'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('the Close sits concentric with the large detent’s corner at a tall sheet’s tallest stop (38 pt: inset 16), and with the floating corner once moved to a partial stop', () => {
    const {tree} = mount({height: 'tall', snapPoints: [0.5], detentIndex: 0});
    const inset = () =>
      flattenedStyle(findByTestID(tree.root, 's-close-row')).top;
    expect(inset()).toBe(NATIVE_SHEET_CORNER.large - SHEET_CLOSE_SIZE / 2);
    act(() => last().onStopChange?.({index: 1}));
    expect(inset()).toBe(NATIVE_SHEET_CORNER.floating - SHEET_CLOSE_SIZE / 2);
  });

  it('native: a header or hasCloseButton={false} draws no Close for touch (the screen-reader Close stays)', () => {
    for (const props of [
      {header: <Text>Cancel · Save</Text>},
      {hasCloseButton: false},
    ]) {
      const {tree} = mount(props);
      expect(
        flattenedStyle(findByTestID(tree.root, 's-close-row')),
      ).toMatchObject({
        position: 'absolute',
        width: 1,
        height: 1,
        overflow: 'hidden',
      });
      expect(findByTestID(tree.root, 's-close')).toBeTruthy();
    }
  });

  it('native, R19: closeButton="own" (the header has its own Close): no library Close, not even for screen readers', () => {
    const {tree} = mount({
      header: <Text>Edit · Close</Text>,
      closeButton: 'own',
    });
    expect(queryByTestID(tree.root, 's-close')).toBeNull();
  });

  it('replace (one value names the open sheet): the replaced sheet stays presented beneath its replacer, uncovered, and is retained (faded) once the replacer is up; Back brings it forward; closing the flow drops both in one update', () => {
    act(() => mounted.splice(0).forEach(tree => tree.unmount()));
    let setStep!: (step: 'a' | 'b' | null) => void;
    function Flow(): React.JSX.Element {
      const [step, set] = React.useState<'a' | 'b' | null>('a');
      setStep = set;
      return (
        <PresentationHostProvider host={host()}>
          <BottomSheet
            id="a"
            label="A"
            height="capped"
            isOpen={step === 'a'}
            onOpenChange={open => (open ? undefined : set(null))}>
            <Text>A</Text>
          </BottomSheet>
          <BottomSheet
            id="b"
            label="B"
            height="capped"
            isOpen={step === 'b'}
            onOpenChange={open => (open ? undefined : set(null))}>
            <Text>B</Text>
          </BottomSheet>
        </PresentationHostProvider>
      );
    }
    let tree!: ReactTestRenderer;
    act(() => {
      tree = renderer.create(themedElement(<Flow />));
    });
    mounted.push(tree);
    const props = (id: string) =>
      [...seen].reverse().find(entry => entry.testID === `${id}-host`)!;
    act(() => props('a').onPresented?.({}));
    act(() => setStep('b'));
    // A is held presented (the native host presents B from it), not covered (no large-detent cover), not yet faded.
    expect(props('a').isPresented).toBe(true);
    expect(props('a').sheet?.covered).toBeUndefined();
    expect(props('a').sheet?.retained).toBeUndefined();
    expect(props('b').isPresented).toBe(true);
    act(() => props('b').onPresented?.({}));
    expect(props('a').sheet?.retained).toBe(true);
    // Back: A comes forward (no longer retained) and B is dismissed.
    act(() => setStep('a'));
    expect(props('a').sheet?.retained).toBeUndefined();
    expect(props('a').isPresented).toBe(true);
    expect(props('b').isPresented).toBe(false);
    act(() => props('b').onDismissed({}));
    // Forward again, then the flow closes: both hosts drop their presentation in the same update.
    act(() => setStep('b'));
    act(() => props('b').onPresented?.({}));
    act(() => setStep(null));
    expect([props('a').isPresented, props('b').isPresented]).toEqual([
      false,
      false,
    ]);
  });

  it('QA-4: only a sheet whose bottom stays at the window bottom insets its ScrollView for the keyboard; a lifted hug sheet does not', () => {
    const insets = (props: object) => {
      const {tree} = mount(props);
      return tree.root.findAll(
        node => (node.type as unknown) === 'RCTScrollView',
      )[0]!.props.automaticallyAdjustKeyboardInsets;
    };
    expect(insets({height: 'hug'})).toBe(false);
    expect(insets({height: 'capped'})).toBe(true);
    expect(insets({height: 'tall'})).toBe(true);
  });

  it('footer (library addition): pinned after the scrolling body inside the system sheet', () => {
    const {tree} = mount({footer: <Text testID="actions">Clear all</Text>});
    const footer = findByTestID(tree.root, 's-footer');
    expect(queryByTestID(footer, 'actions')).not.toBeNull();
    const scroll = tree.root.findAll(
      node => (node.type as unknown) === 'RCTScrollView',
    )[0];
    expect(scroll?.findAll(node => node === footer)).toHaveLength(0);
  });

  it('footer: rides the keyboard in a tall sheet (the keyboard’s full height — UIKit does not move the sheet), nothing in a lifted hug sheet; the bottom inset at rest', () => {
    const dock = (tree: ReactTestRenderer) =>
      flattenedStyle(findByTestID(tree.root, 's-footer-dock'));
    const tall = mount({
      height: 'tall',
      footer: <Text testID="actions">Post</Text>,
    });
    expect(dock(tall.tree).paddingBottom).toBe(0);
    act(() =>
      setKeyboardFrameForTesting({top: 508, height: 336, duration: 250}),
    );
    expect(dock(tall.tree).paddingBottom).toBe(336);
    // The footer itself keeps only its own spacing: the inset and the keyboard are the accessory's, never both.
    expect(
      flattenedStyle(findByTestID(tall.tree.root, 's-footer')).paddingBottom,
    ).toBeLessThan(100);
    act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
    expect(dock(tall.tree).paddingBottom).toBe(0);
    const hug = mount({
      height: 'hug',
      footer: <Text testID="actions">Post</Text>,
    });
    act(() =>
      setKeyboardFrameForTesting({top: 508, height: 336, duration: 250}),
    );
    expect(dock(hug.tree).paddingBottom).toBe(0);
    act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
  });

  it('a form sheet gets Close while a screen reader runs', () => {
    const {tree} = mount({purpose: 'form'});
    expect(queryByTestID(tree.root, 's-close')).toBeNull();
    fakeAccessibilityInfo.set('screenReader', true);
    expect(findByTestID(tree.root, 's-close')).toBeTruthy();
  });

  it('closing keeps the host mounted until it reports the sheet gone', () => {
    const {tree, update} = mount();
    act(() => last().onPresented?.({}));
    update({isOpen: false});
    expect(last().isPresented).toBe(false);
    expect(queryByTestID(tree.root, 'mock-sheet-host')).not.toBeNull();
    act(() => last().onDismissed({}));
    expect(queryByTestID(tree.root, 'mock-sheet-host')).toBeNull();
  });

  it('QA-8 / rules R17: the grabber shows only on a resizable sheet (more than one stop); a one-stop sheet has none', () => {
    mount({height: 'hug'});
    expect(sheet().heights!.length).toBe(1);
    expect(sheet().grabber).toBe(false);
    mount({height: 'tall'});
    expect(sheet().heights!.length).toBe(1);
    expect(sheet().grabber).toBe(false);
    mount({height: 'tall', snapPoints: [0.5]});
    expect(sheet().heights!.length).toBeGreaterThan(1);
    expect(sheet().grabber).toBe(true);
  });

  it('stacking: a covered native sheet keeps its own detent — the host is never asked to move it to the large detent', () => {
    const element = (isDetailOpen: boolean) => (
      <PresentationHostProvider host={host()}>
        <BottomSheet id="a" label="Share" isOpen onOpenChange={() => undefined}>
          <Text>A</Text>
        </BottomSheet>
        <BottomSheet
          id="b"
          label="Add to collection"
          isOpen={isDetailOpen}
          onOpenChange={() => undefined}
          height="hug">
          <Text>B</Text>
        </BottomSheet>
      </PresentationHostProvider>
    );
    const tree = renderWithTheme(element(false));
    mounted.push(tree);
    const hostOf = (id: string) =>
      [...seen].reverse().find(props => props.testID === `${id}-host`)!;
    expect(hostOf('a').sheet?.covered).toBeUndefined();
    const before = hostOf('a').sheet;
    act(() => tree.update(themedElement(element(true))));
    expect(hostOf('a').sheet?.covered).toBeUndefined();
    expect(hostOf('a').sheet?.selectedIndex).toBe(before?.selectedIndex);
    expect(hostOf('a').sheet?.heights).toEqual(before?.heights);
    expect(hostOf('b').sheet?.covered).toBeUndefined();
    act(() => tree.update(themedElement(element(false))));
    expect(hostOf('a').sheet?.covered).toBeUndefined();
  });

  it('a no-scrim native sheet never stacks: it is not covered and covers nothing', () => {
    const tree = renderWithTheme(
      <PresentationHostProvider host={host()}>
        <BottomSheet
          id="a"
          label="Places"
          isOpen
          onOpenChange={() => undefined}>
          <Text>A</Text>
        </BottomSheet>
        <BottomSheet
          id="b"
          label="Route"
          isOpen
          hasScrim={false}
          onOpenChange={() => undefined}>
          <Text>B</Text>
        </BottomSheet>
      </PresentationHostProvider>,
    );
    mounted.push(tree);
    const hostOf = (id: string) =>
      [...seen].reverse().find(props => props.testID === `${id}-host`)!;
    expect(hostOf('a').sheet?.covered).toBeUndefined();
    expect(hostOf('b').sheet?.covered).toBeUndefined();
  });
});

describe('nativeStops', () => {
  it('hug uses the measured content height (capped by the budget), budget until measured', () => {
    expect(
      nativeStops({
        height: 'hug',
        budget: 700,
        fitHeight: 0,
        snapPoints: undefined,
        windowHeight: 800,
      }),
    ).toEqual({tallest: 'fit', heights: [700]});
    expect(
      nativeStops({
        height: 'hug',
        budget: 700,
        fitHeight: 300,
        snapPoints: undefined,
        windowHeight: 800,
      }),
    ).toEqual({tallest: 'fit', heights: [300]});
    expect(
      nativeStops({
        height: 'hug',
        budget: 700,
        fitHeight: 900,
        snapPoints: undefined,
        windowHeight: 800,
      }).heights,
    ).toEqual([700]);
  });
  it('snap points at or above the tallest stop and stops closer than 48 dp merge, as in the drawn sheet', () => {
    expect(
      nativeStops({
        height: 'capped',
        budget: 500,
        fitHeight: 0,
        snapPoints: [0.9, 0.3, 0.31],
        windowHeight: 800,
      }).heights,
    ).toEqual([500, 248]);
  });
});
