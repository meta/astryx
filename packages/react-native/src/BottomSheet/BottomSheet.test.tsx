// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * BottomSheet. These tests check what the view tree sets (Modal props, styles, accessibility properties, callbacks,
 * gesture outcomes driven through the responder model, test/responder.ts), not what VoiceOver or TalkBack read, what a device draws, or
 * how a real finger drives the gesture.
 */
import React from 'react';
import {Dimensions, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible, focusableNodes} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme as renderThemed,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {selectingPlatform} from '../../test/platform';
import {finger} from '../../test/responder';
import {findByTestID, press, queryByTestID} from '../../test/tree';
import {Button} from '../Button/Button';
import {ExampleRenderer} from '../examples/ExampleRenderer';
import {authoredStories} from '../examples/stories';
import {EN_US_STRINGS} from '../i18n/strings';
import {LayerProvider} from '../Layer/LayerProvider';
import {InsetsProvider} from '../platform/insets';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {AstryxProvider} from '../theme/AstryxProvider';
import {Text as AstryxText} from '../Text/Text';
import {BottomSheet, type BottomSheetProps} from './BottomSheet';
import {BOTTOM_SHEET_CONTRACT} from './BottomSheet.contract';
import {drawsCloseButton} from './internal/close';
import {SHEET_CLOSE_SIZE} from './internal/closeButton';

/** The drawn Close (internal/closeButton): a circle the size of the touch target, placed at the corner. */
const DRAWN_CLOSE = {
  position: 'absolute',
  width: SHEET_CLOSE_SIZE,
  height: SHEET_CLOSE_SIZE,
  borderRadius: SHEET_CLOSE_SIZE / 2,
};
import {SHEET_HEIGHT_FRACTION, SHEET_STACK} from './BottomSheet.styles';
import {examples} from './BottomSheet.examples';
import {SheetOwnTitleContext} from '../internal/sheetTitle';
import {elevatedSurface} from '../theme/elevated';
import {tokensFor} from '../theme/internal/state';

// The recede and the hug height animation run on the native driver in the app; here the JS driver lets the test read
// where they settle.
jest.mock('../internal/nativeDriver', () => ({USE_NATIVE_DRIVER: false}));

const light = neutralTheme.light;
/** A page with a Button that opens the sheet (the sheet holds no ref to it). */
function Opened({isOpen}: {isOpen: boolean}): React.JSX.Element {
  return (
    <>
      <Button id="open" label="Open filters" onClick={() => undefined} />
      <BottomSheet
        id="s"
        label="Filters"
        isOpen={isOpen}
        onOpenChange={() => undefined}>
        <Text>Body</Text>
      </BottomSheet>
    </>
  );
}

// The open-sheet stack is shared module state, so every tree a test mounts is unmounted after it.
const mounted: ReactTestRenderer[] = [];
function renderWithTheme(
  ...args: Parameters<typeof renderThemed>
): ReactTestRenderer {
  const tree = renderThemed(...args);
  mounted.push(tree);
  return tree;
}
const windowHeight = Dimensions.get('window').height;

function sheet(
  props: Partial<BottomSheetProps> = {},
  onOpenChange: jest.Mock = jest.fn(),
): React.ReactElement {
  return (
    <BottomSheet
      id="s"
      label="Filters"
      isOpen
      onOpenChange={onOpenChange}
      {...props}>
      <Text>Body</Text>
    </BottomSheet>
  );
}
function mount(props: Partial<BottomSheetProps> = {}) {
  const onOpenChange = jest.fn();
  const tree = renderWithTheme(sheet(props, onOpenChange));
  return {tree, onOpenChange};
}
const modals = (tree: ReactTestRenderer) =>
  tree.root.findAll(node => (node.type as unknown) === 'Modal');
const panel = (tree: ReactTestRenderer) => findByTestID(tree.root, 's');
const translateY = (tree: ReactTestRenderer) =>
  (flattenedStyle(panel(tree)).transform as Array<{translateY?: number}>)[0]
    ?.translateY;
const finish = () => act(() => jest.runAllTimers());
/** Runs timers until chained motions (one starting from the end of the last) are done. */
const settle = () => {
  for (let round = 0; round < 6; round += 1) finish();
};

/** A drag on the grab handle through the responder model: `dy` dp down over `ms`. */
function swipe(tree: ReactTestRenderer, dy: number, ms: number, steps = 4) {
  act(() => {
    finger(findByTestID(tree.root, 's-handle'), 200, 100)
      .drag(200, 100 + dy, ms, steps)
      .release();
  });
}

describe('BottomSheet', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: info, capped (projected), scrim by default; label required; finalFocusRef web-only; snapPoints numbers', () => {
    const core = BOTTOM_SHEET_CONTRACT.core;
    expect([
      core.purpose?.default,
      core.height?.default,
      core.hasScrim?.default,
    ]).toEqual(['info', 'capped', true]);
    expect(core.label?.required).toBe(true);
    expect(BOTTOM_SHEET_CONTRACT.projections.height).toEqual({
      hug: 'hug',
      capped: 'capped',
      tall: 'tall',
    });
    // sheetId: removed with BottomSheetSwitcher, following core's deprecation.
    expect(BOTTOM_SHEET_CONTRACT.webOnly).toEqual(['finalFocusRef', 'sheetId']);
    expect(BOTTOM_SHEET_CONTRACT.core).not.toHaveProperty('sheetId');
    expect(BOTTOM_SHEET_CONTRACT.core.snapPoints).toEqual({
      kind: 'array',
      required: false,
    });
    expect(BOTTOM_SHEET_CONTRACT.typeOverrides).toEqual(['snapPoints']);
  });

  it('closed: no window, nothing drawn', () => {
    const {tree} = mount({isOpen: false});
    expect(modals(tree)).toHaveLength(0);
    expect(queryByTestID(tree.root, 's')).toBeNull();
  });

  it('open: a transparent Modal, a dialog panel named by label, slides up from below the window', () => {
    const {tree} = mount();
    expect(modals(tree)[0]?.props).toMatchObject({
      visible: true,
      transparent: true,
      animationType: 'none',
      statusBarTranslucent: true,
    });
    expectAccessible(panel(tree), {role: 'dialog', label: 'Filters'});
    expect(panel(tree).props.accessibilityViewIsModal).toBe(true);
    expect(flattenedStyle(panel(tree))).toMatchObject({
      backgroundColor: light.color.backgroundSurface,
      borderTopStartRadius: light.radius.page,
    });
    expect(translateY(tree)).toBe(windowHeight);
  });

  it('height budgets: capped and tall are fixed heights, hug a maximum', () => {
    expect(flattenedStyle(panel(mount().tree)).height).toBeCloseTo(
      windowHeight * SHEET_HEIGHT_FRACTION.capped,
    );
    expect(
      flattenedStyle(panel(mount({height: 'tall'}).tree)).height,
    ).toBeCloseTo(windowHeight * SHEET_HEIGHT_FRACTION.tall);
    const hug = flattenedStyle(panel(mount({height: 'hug'}).tree));
    expect(hug.maxHeight).toBeCloseTo(windowHeight * SHEET_HEIGHT_FRACTION.hug);
    expect(hug.height).toBeUndefined();
  });

  it('purpose info: scrim tap, Android back, escape gesture and a far or fast swipe close; a short swipe does not', () => {
    const {tree, onOpenChange} = mount();
    act(() => findByTestID(tree.root, 's-scrim').props.onResponderRelease());
    act(() => modals(tree)[0]?.props.onRequestClose());
    act(() => panel(tree).props.onAccessibilityEscape());
    swipe(tree, 5, 200);
    expect(onOpenChange).toHaveBeenCalledTimes(3);
    // A throw: past 48 dp of travel the release is judged where it would coast (velocity × 499 ms).
    swipe(tree, 60, 30, 3);
    expect(onOpenChange.mock.calls).toEqual([
      [false],
      [false],
      [false],
      [false],
    ]);
  });

  it('purpose form: back and escape close; scrim and swipe do not', () => {
    const {tree, onOpenChange} = mount({purpose: 'form'});
    act(() => findByTestID(tree.root, 's-scrim').props.onResponderRelease());
    swipe(tree, 300, 60);
    expect(onOpenChange).not.toHaveBeenCalled();
    act(() => modals(tree)[0]?.props.onRequestClose());
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('QA-A-3: with onDismissAttempt, back and escape on a form sheet are attempts (the app asks), like swipe and scrim', () => {
    const onDismissAttempt = jest.fn();
    const {tree, onOpenChange} = mount({purpose: 'form', onDismissAttempt});
    act(() => modals(tree)[0]?.props.onRequestClose());
    act(() => panel(tree).props.onAccessibilityEscape());
    act(() => findByTestID(tree.root, 's-scrim').props.onResponderRelease());
    expect(onDismissAttempt).toHaveBeenCalledTimes(3);
    // Each attempt says how it was made.
    expect(onDismissAttempt.mock.calls).toEqual([
      [{reason: 'back'}],
      [{reason: 'escape'}],
      [{reason: 'scrim'}],
    ]);
    // VoiceOver focus inside the window but outside the panel (a layer the sheet opened): the window root takes the escape.
    act(() => findByTestID(tree.root, 's-modal').props.onAccessibilityEscape());
    expect(onDismissAttempt).toHaveBeenLastCalledWith({reason: 'escape'});
    expect(onOpenChange).not.toHaveBeenCalled();
    // A required sheet reports the attempt too when given one; an info sheet still just closes.
    const required = mount({purpose: 'required', onDismissAttempt: jest.fn()});
    act(() => modals(required.tree)[0]?.props.onRequestClose());
    expect(required.onOpenChange).not.toHaveBeenCalled();
    const info = mount({onDismissAttempt: jest.fn()});
    act(() => modals(info.tree)[0]?.props.onRequestClose());
    expect(info.onOpenChange).toHaveBeenCalledWith(false);
  });

  it('review: a required no-scrim sheet holds Android back (the press does not reach the navigator)', () => {
    const {BackHandler} =
      jest.requireActual<typeof import('react-native')>('react-native');
    const add = jest.spyOn(BackHandler, 'addEventListener');
    const onOpenChange = jest.fn();
    renderWithTheme(
      <LayerProvider>
        {sheet({hasScrim: false, purpose: 'required'}, onOpenChange)}
      </LayerProvider>,
    );
    const handler = add.mock.calls.map(call => call[1]).pop();
    expect(handler).toBeDefined();
    expect((handler as unknown as () => boolean | null)()).toBe(true);
    expect(onOpenChange).not.toHaveBeenCalled();
    add.mockRestore();
  });

  it('purpose required: nothing implicit closes it; the panel is an alertdialog', () => {
    const {tree, onOpenChange} = mount({purpose: 'required'});
    act(() => findByTestID(tree.root, 's-scrim').props.onResponderRelease());
    act(() => modals(tree)[0]?.props.onRequestClose());
    expect(panel(tree).props.onAccessibilityEscape).toBeUndefined();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(panel(tree).props.role).toBe('alertdialog');
  });

  it('QA-3: an info sheet always draws a tappable Close, trailing in the grabber strip (rules R19), screen reader or not', () => {
    const {tree, onOpenChange} = mount();
    const row = flattenedStyle(findByTestID(tree.root, 's-close-row'));
    // Drawn, not the 1 × 1 clip it was: the 44 pt circle at the top trailing corner (`end` mirrors under RTL), concentric
    // with the panel's corner radius (radius.page − 22, at least space.s4).
    const inset = Math.max(
      light.space.s4,
      light.radius.page - SHEET_CLOSE_SIZE / 2,
    );
    expect(row).toMatchObject({...DRAWN_CLOSE, top: inset, end: inset});
    const close = findByTestID(tree.root, 's-close');
    expectAccessible(close, {role: 'button', label: EN_US_STRINGS.close});
    press(close);
    expect(onOpenChange).toHaveBeenCalledWith(false);
    fakeAccessibilityInfo.set('screenReader', true);
    expect(
      flattenedStyle(findByTestID(tree.root, 's-close-row')),
    ).toMatchObject(DRAWN_CLOSE);
  });

  it('a sheet with a header owns its toolbar, and closeButton="hidden" (was hasCloseButton={false}) opts out: no drawn Close, only the screen-reader one', () => {
    for (const props of [
      {header: <Text>Cancel · Save</Text>},
      {closeButton: 'hidden' as const},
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
      expectAccessible(findByTestID(tree.root, 's-close'), {
        role: 'button',
        label: EN_US_STRINGS.close,
      });
      fakeAccessibilityInfo.set('screenReader', true);
      expect(
        flattenedStyle(findByTestID(tree.root, 's-close-row')),
      ).toMatchObject(DRAWN_CLOSE);
      fakeAccessibilityInfo.set('screenReader', false);
    }
    expect([
      drawsCloseButton('info', undefined, undefined),
      drawsCloseButton(undefined, null, true),
      drawsCloseButton('info', 'Title', undefined),
      drawsCloseButton('info', undefined, false),
      drawsCloseButton('form', undefined, true),
      drawsCloseButton('required', undefined, true),
    ]).toEqual([true, true, false, false, false, false]);
  });

  it('R19: closeButton="own" (the header has its own Close): the library adds none, so a screen reader hears one Close; the escape gesture still dismisses', () => {
    for (const purpose of ['info', 'form'] as const) {
      const {tree, onOpenChange} = mount({
        purpose,
        closeButton: 'own',
        header: <Text>Edit · Close</Text>,
      });
      expect(queryByTestID(tree.root, 's-close')).toBeNull();
      fakeAccessibilityInfo.set('screenReader', true);
      expect(queryByTestID(tree.root, 's-close')).toBeNull();
      expect(queryByTestID(tree.root, 's-close-row')).toBeNull();
      act(() => panel(tree).props.onAccessibilityEscape());
      expect(onOpenChange).toHaveBeenCalledWith(false);
      fakeAccessibilityInfo.set('screenReader', false);
    }
    // closeButton wins whenever it is given: "auto" with the deprecated hasCloseButton={false} still draws the Close.
    const auto = mount({closeButton: 'auto', hasCloseButton: false});
    expect(
      flattenedStyle(findByTestID(auto.tree.root, 's-close-row')),
    ).toMatchObject(DRAWN_CLOSE);
    // The default keeps the library's screen-reader Close beside a header.
    const {tree} = mount({header: <Text>Edit · Close</Text>});
    fakeAccessibilityInfo.set('screenReader', true);
    expect(queryByTestID(tree.root, 's-close')).not.toBeNull();
    fakeAccessibilityInfo.set('screenReader', false);
  });

  it('A2: a form sheet shows a Close button while a screen reader runs (and keeps the escape gesture); a required sheet never has one', async () => {
    const {tree, onOpenChange} = mount({purpose: 'form'});
    expect(queryByTestID(tree.root, 's-close')).toBeNull();
    fakeAccessibilityInfo.set('screenReader', true);
    expect(
      flattenedStyle(findByTestID(tree.root, 's-close-row')),
    ).toMatchObject(DRAWN_CLOSE);
    const close = findByTestID(tree.root, 's-close');
    expectAccessible(close, {role: 'button', label: EN_US_STRINGS.close});
    press(close);
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(typeof panel(tree).props.onAccessibilityEscape).toBe('function');
    let required!: ReactTestRenderer;
    // A new mount reads the screen-reader setting through a promise; let it settle inside act.
    await act(async () => {
      required = renderer.create(themedElement(sheet({purpose: 'required'})));
    });
    mounted.push(required);
    expect(queryByTestID(required.root, 's-close')).toBeNull();
    expect(panel(required).props.onAccessibilityEscape).toBeUndefined();
  });

  it('footer (library addition): pinned below the scrolling body, outside it, taking the bottom safe-area inset the body then leaves out', () => {
    const {tree} = mount({
      footer: <Text testID="actions">Clear all</Text>,
      header: <Text testID="search">Search</Text>,
    });
    const footer = findByTestID(tree.root, 's-footer');
    const scroll = tree.root.findAll(
      node => (node.type as unknown) === 'RCTScrollView',
    )[0] as ReactTestInstance;
    expect(queryByTestID(footer, 'actions')).not.toBeNull();
    expect(scroll.findAll(node => node === footer)).toHaveLength(0);
    expect(
      queryByTestID(findByTestID(tree.root, 's-header'), 'search'),
    ).not.toBeNull();
    // The footer follows the body in the panel's content.
    const content = footer.parent as ReactTestInstance;
    const order = content.children.filter(
      (child): child is ReactTestInstance => typeof child !== 'string',
    );
    expect(order.indexOf(footer)).toBeGreaterThan(
      order.findIndex(
        child =>
          child.findAll(node => node === scroll).length > 0 || child === scroll,
      ),
    );
    expect(flattenedStyle(footer)).toMatchObject({
      flexDirection: 'row',
      paddingHorizontal: light.space.s4,
      paddingTop: light.space.s3,
    });
  });

  it('content that draws its own visible title (SheetOwnTitleContext): no iOS name heading, the label stays the panel name; a sheet inside is unaffected', () => {
    const ios = selectingPlatform('ios', () => {
      const tree = renderWithTheme(
        <SheetOwnTitleContext.Provider value>
          <BottomSheet id="s" label="Filters" isOpen onOpenChange={jest.fn()}>
            <BottomSheet
              id="inner"
              label="Inner"
              isOpen
              onOpenChange={jest.fn()}>
              <Text>Body</Text>
            </BottomSheet>
          </BottomSheet>
        </SheetOwnTitleContext.Provider>,
      );
      return {tree};
    });
    expect(queryByTestID(ios.tree.root, 's-name')).toBeNull();
    expect(
      ios.tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.accessibilityRole === 'header' &&
          node.props.accessibilityLabel === 'Filters',
      ),
    ).toHaveLength(0);
    expectAccessible(panel(ios.tree), {label: 'Filters'});
    expectAccessible(findByTestID(ios.tree.root, 'inner-name'), {
      role: 'header',
      label: 'Inner',
    });
  });

  it('the name: on iOS a heading element over the handle strip, first in the panel; on Android the panel keeps it and the Text is not an element', () => {
    const ios = selectingPlatform('ios', () => mount());
    const name = findByTestID(ios.tree.root, 's-name');
    // A heading with a real frame (the strip's full width and height), so a screen-reader user hears the title on open.
    expectAccessible(name, {
      accessible: true,
      role: 'header',
      label: 'Filters',
    });
    expect(flattenedStyle(name)).toMatchObject({
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    });
    expect(name.props.pointerEvents).toBe('none');
    expect(
      queryByTestID(findByTestID(ios.tree.root, 's-handle'), 's-name'),
    ).not.toBeNull();
    expect(
      focusableNodes(panel(ios.tree)).map(node => node.props.testID)[0],
    ).toBe('s-name');
    const android = selectingPlatform('android', () => {
      const result = mount();
      const hidden = findByTestID(result.tree.root, 's-name');
      expect(hidden.props).toMatchObject({
        accessible: false,
        importantForAccessibility: 'no',
      });
      expect(hidden.props.accessibilityRole).toBeUndefined();
      expectAccessible(panel(result.tree), {label: 'Filters'});
      expect(
        findByTestID(result.tree.root, 's-handle').props
          .importantForAccessibility,
      ).toBe('no-hide-descendants');
      return result;
    });
    expect(android).toBeTruthy();
  });

  it('Android: the modal window root is at least the window tall, so the first layout (React Native lays a Modal out short of the bars first) already puts the panel at the bottom edge', () => {
    const {height} = Dimensions.get('window');
    const android = selectingPlatform('android', () =>
      flattenedStyle(findByTestID(mount().tree.root, 's-modal')),
    );
    expect(android).toMatchObject({
      flex: 1,
      justifyContent: 'flex-end',
      minHeight: height,
    });
  });

  it('iOS (T1): every sheet with a label gets the heading and, while a screen reader runs, a drawn Close, whatever its content or height', () => {
    for (const props of [
      {label: 'Filter by status', height: 'hug' as const},
      {label: 'Theme', height: 'hug' as const},
      {label: 'Appearance'},
    ]) {
      const {tree} = mount(props);
      expectAccessible(findByTestID(tree.root, 's-name'), {
        role: 'header',
        label: props.label,
      });
      fakeAccessibilityInfo.set('screenReader', true);
      expect(
        flattenedStyle(findByTestID(tree.root, 's-close-row')),
      ).toMatchObject(DRAWN_CLOSE);
      expect(
        focusableNodes(panel(tree))
          .map(node => node.props.testID)
          .slice(0, 2),
      ).toEqual(['s-name', 's-close']);
      fakeAccessibilityInfo.set('screenReader', false);
    }
    // No label: no heading element.
    const {tree} = mount({label: ''});
    expect(queryByTestID(tree.root, 's-name')).toBeNull();
  });

  it('opening moves focus to the sheet’s name; closing returns it to the press control that opened it, once the sheet has left (after its exit)', () => {
    jest.clearAllTimers();
    // The Button's view as the focus event names it (a mocked composite view reports its own props).
    const focusedIDs = () =>
      (
        fakeAccessibilityInfo.focused as Array<{
          testID?: string;
          props?: {testID?: string};
        }>
      ).map(view => view.testID ?? view.props?.testID);
    const tree = renderWithTheme(<Opened isOpen={false} />);
    press(findByTestID(tree.root, 'open'));
    act(() => tree.update(themedElement(<Opened isOpen />)));
    finish();
    expect(focusedIDs()).toEqual(['s-name']);
    act(() => tree.update(themedElement(<Opened isOpen={false} />)));
    // The exit runs first; the focus task is queued when the sheet has left.
    finish();
    act(() => {
      jest.runOnlyPendingTimers();
    });
    expect(focusedIDs()).toEqual(['s-name', 'open']);
  });

  it('a no-scrim sheet (no system window) moves focus to its name when it opens', () => {
    jest.clearAllTimers();
    const focusedIDs = () =>
      (
        fakeAccessibilityInfo.focused as Array<{
          testID?: string;
          props?: {testID?: string};
        }>
      ).map(view => view.testID ?? view.props?.testID);
    const tree = renderWithTheme(
      <LayerProvider>{sheet({hasScrim: false})}</LayerProvider>,
    );
    finish();
    act(() => {
      jest.runOnlyPendingTimers();
    });
    expect(findByTestID(tree.root, 's-name')).toBeTruthy();
    expect(focusedIDs()).toEqual(['s-name']);
  });

  it('the handle is decorative and the panel is the drag region (iOS: the handle holds only the heading element)', () => {
    const {tree} = mount();
    const handle = findByTestID(tree.root, 's-handle');
    expect(handle.props).toMatchObject({accessible: false});
    expect(focusableNodes(handle).map(node => node.props.testID)).toEqual([
      's-name',
    ]);
    const unnamed = findByTestID(mount({label: ''}).tree.root, 's-handle');
    expect(unnamed.props).toMatchObject({
      accessible: false,
      importantForAccessibility: 'no-hide-descendants',
    });
    expect(typeof panel(mount().tree).props.onResponderMove).toBe('function');
    // The strip is a real native view (never flattened away) that takes a touch at its start.
    expect(handle.props.collapsable).toBe(false);
    expect(handle.props.onStartShouldSetResponder()).toBe(true);
  });

  it('closing animates out before the window goes away', () => {
    const onOpenChange = jest.fn();
    let tree!: ReactTestRenderer;
    act(() => {
      tree = renderer.create(themedElement(sheet({}, onOpenChange)));
    });
    mounted.push(tree);
    finish();
    act(() => tree.update(themedElement(sheet({isOpen: false}, onOpenChange))));
    expect(modals(tree)).toHaveLength(1);
    finish();
    expect(modals(tree)).toHaveLength(0);
  });

  it('Reduce Motion: no slide, the panel fades', () => {
    fakeAccessibilityInfo.set('reduceMotion', true);
    const {tree} = mount();
    fakeAccessibilityInfo.set('reduceMotion', true);
    expect(translateY(tree)).toBe(0);
  });

  it('stacking: one scrim (the bottom sheet’s); the covered sheet recedes and dims, on the settle spring', () => {
    const tree = renderWithTheme(
      <>
        <BottomSheet id="a" label="List" isOpen onOpenChange={() => undefined}>
          <Text>A</Text>
        </BottomSheet>
        <BottomSheet
          id="b"
          label="Detail"
          isOpen
          onOpenChange={() => undefined}>
          <Text>B</Text>
        </BottomSheet>
      </>,
    );
    expect(
      flattenedStyle(findByTestID(tree.root, 'a-scrim')).backgroundColor,
    ).toBe(light.color.overlay);
    expect(
      flattenedStyle(findByTestID(tree.root, 'b-scrim')).backgroundColor,
    ).toBeUndefined();
    finish();
    const receded = flattenedStyle(findByTestID(tree.root, 'a-level'));
    expect(receded.transform).toEqual([
      {translateY: -light.space.s2},
      {scale: SHEET_STACK.scale[1]},
    ]);
    expect(flattenedStyle(findByTestID(tree.root, 'a-covered')).opacity).toBe(
      SHEET_STACK.coveredDim,
    );
    expect(
      flattenedStyle(findByTestID(tree.root, 'a-covered')).backgroundColor,
    ).toBe(light.color.overlay);
    expect(
      flattenedStyle(findByTestID(tree.root, 'b-level')).transform,
    ).toEqual([{translateY: -0}, {scale: 1}]);
    expect(flattenedStyle(findByTestID(tree.root, 'b-covered')).opacity).toBe(
      0,
    );
  });

  it('review: a top sheet that closes over another paints no scrim of its own during its exit (one scrim, no dark flash)', () => {
    const element = (isTopOpen: boolean) => (
      <>
        <BottomSheet id="a" label="List" isOpen onOpenChange={() => undefined}>
          <Text>A</Text>
        </BottomSheet>
        <BottomSheet
          id="b"
          label="Detail"
          isOpen={isTopOpen}
          onOpenChange={() => undefined}>
          <Text>B</Text>
        </BottomSheet>
      </>
    );
    const tree = renderWithTheme(element(true));
    finish();
    act(() => tree.update(themedElement(element(false))));
    // b is still on screen, sliding out: only a, which stays, paints the scrim.
    expect(findByTestID(tree.root, 'b-scrim')).toBeTruthy();
    expect(
      flattenedStyle(findByTestID(tree.root, 'b-scrim')).backgroundColor,
    ).toBeUndefined();
    expect(
      flattenedStyle(findByTestID(tree.root, 'a-scrim')).backgroundColor,
    ).toBe(light.color.overlay);
    finish();
  });

  it('stacking: a third sheet pushes the first to the deeper step; popping brings each forward again', () => {
    const element = (third: boolean) => (
      <>
        <BottomSheet id="a" label="Share" isOpen onOpenChange={() => undefined}>
          <Text>A</Text>
        </BottomSheet>
        <BottomSheet
          id="b"
          label="Add to collection"
          isOpen
          onOpenChange={() => undefined}>
          <Text>B</Text>
        </BottomSheet>
        <BottomSheet
          id="c"
          label="New collection"
          isOpen={third}
          onOpenChange={() => undefined}>
          <Text>C</Text>
        </BottomSheet>
      </>
    );
    const tree = renderWithTheme(element(true));
    finish();
    const transform = (id: string) =>
      flattenedStyle(findByTestID(tree.root, `${id}-level`)).transform;
    expect(transform('a')).toEqual([
      {translateY: -light.space.s4},
      {scale: SHEET_STACK.scale[2]},
    ]);
    expect(transform('b')).toEqual([
      {translateY: -light.space.s2},
      {scale: SHEET_STACK.scale[1]},
    ]);
    expect(transform('c')).toEqual([{translateY: -0}, {scale: 1}]);
    act(() => tree.update(themedElement(element(false))));
    finish();
    expect(transform('a')).toEqual([
      {translateY: -light.space.s2},
      {scale: SHEET_STACK.scale[1]},
    ]);
    expect(transform('b')).toEqual([{translateY: -0}, {scale: 1}]);
    expect(queryByTestID(tree.root, 'c')).toBeNull();
  });

  it('stacking under Reduce Motion: the covered sheet does not scale or move; it only dims, at once', () => {
    fakeAccessibilityInfo.set('reduceMotion', true);
    const tree = renderWithTheme(
      <>
        <BottomSheet id="a" label="List" isOpen onOpenChange={() => undefined}>
          <Text>A</Text>
        </BottomSheet>
        <BottomSheet
          id="b"
          label="Detail"
          isOpen
          onOpenChange={() => undefined}>
          <Text>B</Text>
        </BottomSheet>
      </>,
    );
    fakeAccessibilityInfo.set('reduceMotion', true);
    expect(
      flattenedStyle(findByTestID(tree.root, 'a-level')).transform,
    ).toBeUndefined();
    expect(flattenedStyle(findByTestID(tree.root, 'a-covered')).opacity).toBe(
      SHEET_STACK.coveredDim,
    );
  });

  it('stacking: the escape gesture and Android back reach only the top sheet, so each pops one level', () => {
    const closeA = jest.fn();
    const closeB = jest.fn();
    const tree = renderWithTheme(
      <>
        <BottomSheet id="a" label="List" isOpen onOpenChange={closeA}>
          <Text>A</Text>
        </BottomSheet>
        <BottomSheet id="b" label="Detail" isOpen onOpenChange={closeB}>
          <Text>B</Text>
        </BottomSheet>
      </>,
    );
    act(() => findByTestID(tree.root, 'b').props.onAccessibilityEscape());
    expect(closeB).toHaveBeenCalledWith(false);
    expect(closeA).not.toHaveBeenCalled();
    // iOS: the drawn sheets share one window (internal/modalHost), whose close request goes to the top sheet.
    expect(modals(tree)).toHaveLength(1);
    act(() => modals(tree)[0]!.props.onRequestClose());
    expect(closeB).toHaveBeenCalledTimes(2);
    expect(closeA).not.toHaveBeenCalled();
  });

  it('Android: each drawn sheet keeps its own window (a Dialog each, which stack); back goes to the topmost one', () => {
    const closeA = jest.fn();
    const closeB = jest.fn();
    selectingPlatform('android', () => {
      const tree = renderWithTheme(
        <>
          <BottomSheet id="a" label="List" isOpen onOpenChange={closeA}>
            <Text>A</Text>
          </BottomSheet>
          <BottomSheet id="b" label="Detail" isOpen onOpenChange={closeB}>
            <Text>B</Text>
          </BottomSheet>
        </>,
      );
      expect(modals(tree)).toHaveLength(2);
      act(() => modals(tree)[1]!.props.onRequestClose());
      expect(closeB).toHaveBeenCalledWith(false);
      expect(closeA).not.toHaveBeenCalled();
      act(() => tree.unmount());
    });
  });

  it('iOS: stacked drawn sheets draw in one shared Modal, bottom first; only the top is the modal accessibility view and the covered one leaves the tree; the window closes with the last sheet', () => {
    const element = (a: boolean, b: boolean) => (
      <>
        <BottomSheet
          id="a"
          label="List"
          isOpen={a}
          onOpenChange={() => undefined}>
          <Text>A</Text>
        </BottomSheet>
        <BottomSheet
          id="b"
          label="Detail"
          isOpen={b}
          onOpenChange={() => undefined}>
          <Text>B</Text>
        </BottomSheet>
      </>
    );
    const tree = renderWithTheme(element(true, false));
    finish();
    act(() => tree.update(themedElement(element(true, true))));
    finish();
    const windows = modals(tree);
    expect(windows).toHaveLength(1);
    expect(windows[0]!.props.visible).toBe(true);
    const order = windows[0]!
      .findAll(
        node =>
          typeof node.type === 'string' &&
          (node.props.testID === 'a' || node.props.testID === 'b'),
      )
      .map(node => node.props.testID);
    expect(order).toEqual(['a', 'b']);
    expect(findByTestID(tree.root, 'b').props.accessibilityViewIsModal).toBe(
      true,
    );
    expect(findByTestID(tree.root, 'a').props).toMatchObject({
      accessibilityViewIsModal: false,
      accessibilityElementsHidden: true,
      importantForAccessibility: 'no-hide-descendants',
    });
    // The top closes: the first sheet comes back into the tree; the last one closes the window.
    act(() => tree.update(themedElement(element(true, false))));
    finish();
    expect(findByTestID(tree.root, 'a').props.accessibilityViewIsModal).toBe(
      true,
    );
    act(() => tree.update(themedElement(element(false, false))));
    finish();
    expect(modals(tree).filter(modal => modal.props.visible)).toHaveLength(0);
  });

  it('review (iOS shared Modal): the host unmounting while another sheet is open hands the window to it; that sheet keeps its content, back and close', () => {
    const onB = jest.fn();
    const element = (isAMounted: boolean, b: boolean) => (
      <>
        {isAMounted ? (
          <BottomSheet
            id="a"
            label="List"
            isOpen
            onOpenChange={() => undefined}>
            <Text>A</Text>
          </BottomSheet>
        ) : null}
        <BottomSheet id="b" label="Detail" isOpen={b} onOpenChange={onB}>
          <Text>B</Text>
        </BottomSheet>
      </>
    );
    const tree = renderWithTheme(element(true, false));
    finish();
    act(() => tree.update(themedElement(element(true, true))));
    finish();
    expect(modals(tree)).toHaveLength(1);
    // The host (a) leaves the tree while b is open: b takes the window over and draws itself in it.
    act(() => tree.update(themedElement(element(false, true))));
    finish();
    const windows = modals(tree).filter(modal => modal.props.visible);
    expect(windows).toHaveLength(1);
    expect(
      windows[0]!
        .findAll(
          node =>
            typeof node.type === 'string' &&
            (node.props.testID === 'a' || node.props.testID === 'b'),
        )
        .map(node => node.props.testID),
    ).toEqual(['b']);
    expect(findByTestID(tree.root, 'b').props.accessibilityViewIsModal).toBe(
      true,
    );
    // Android back / the escape reach b through the new window.
    act(() => windows[0]!.props.onRequestClose());
    expect(onB).toHaveBeenCalledWith(false);
    act(() => tree.update(themedElement(element(false, false))));
    finish();
    expect(modals(tree).filter(modal => modal.props.visible)).toHaveLength(0);
  });

  it("review (iOS shared Modal): a sheet from under a nested provider keeps its own theme in the host's window", () => {
    const element = (b: boolean) => (
      <>
        <BottomSheet id="a" label="List" isOpen onOpenChange={() => undefined}>
          <AstryxText id="a-text">A</AstryxText>
        </BottomSheet>
        <AstryxProvider mode="dark">
          <BottomSheet
            id="b"
            label="Detail"
            isOpen={b}
            onOpenChange={() => undefined}>
            <AstryxText id="b-text">B</AstryxText>
          </BottomSheet>
        </AstryxProvider>
      </>
    );
    const tree = renderWithTheme(element(false));
    finish();
    act(() => tree.update(themedElement(element(true))));
    finish();
    // The panels are styled where each sheet renders; what the content draws reads the context where it is rendered
    // (the host's place), so the content keeps its own provider through the bridge.
    const surface = (id: string) =>
      flattenedStyle(findByTestID(tree.root, id)).backgroundColor;
    expect(surface('a')).toBe(neutralTheme.light.color.backgroundSurface);
    // Dark on iOS: the elevated level above the dark page (theme/elevated), still from the nested provider's theme.
    expect(surface('b')).toBe(
      elevatedSurface(
        {tokens: tokensFor(neutralTheme, 'dark', null, 390), mode: 'dark'},
        1,
        neutralTheme.dark.color.backgroundSurface,
      ),
    );
    const ink = (id: string) =>
      flattenedStyle(findByTestID(tree.root, id)).color;
    expect(ink('a-text')).toBe(neutralTheme.light.color.textPrimary);
    expect(ink('b-text')).toBe(neutralTheme.dark.color.textPrimary);
  });

  it('a hug sheet whose content changes height while open moves from its old top edge to the new one (switching)', () => {
    const element = (rows: number) => (
      <BottomSheet
        id="s"
        label="Settings"
        isOpen
        onOpenChange={() => undefined}
        height="hug">
        <Text>{`${rows}`}</Text>
      </BottomSheet>
    );
    const tree = renderWithTheme(element(1));
    finish();
    const layout = (height: number) =>
      act(() =>
        panel(tree).props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 400, height}},
        }),
      );
    layout(300);
    finish();
    expect(translateY(tree)).toBe(0);
    // The panel grows by 120: it starts pushed down by the difference, then springs to rest.
    layout(420);
    expect(translateY(tree)).toBeCloseTo(120);
    finish();
    expect(translateY(tree)).toBeCloseTo(0);
    // It shrinks by 200: it starts lifted over the skirt, which reaches up to its bottom edge, then settles.
    layout(220);
    expect(translateY(tree)).toBeCloseTo(-200);
    expect(flattenedStyle(findByTestID(tree.root, 's-skirt')).opacity).toBe(1);
    finish();
    expect(translateY(tree)).toBeCloseTo(0);
  });

  it('no scrim: the panel floats in the LayerProvider with no Modal; in place without one', () => {
    const inLayer = renderWithTheme(
      <LayerProvider>{sheet({hasScrim: false})}</LayerProvider>,
    );
    expect(modals(inLayer)).toHaveLength(0);
    const host = findByTestID(inLayer.root, 'astryx-layer-host');
    expect(
      host.findAll(
        node => node.props.testID === 's' && typeof node.type === 'string',
      ),
    ).toHaveLength(1);
    expect(panel(inLayer).props.accessibilityViewIsModal).toBe(false);
    const inPlace = mount({hasScrim: false});
    expect(modals(inPlace.tree)).toHaveLength(0);
    expect(panel(inPlace.tree)).toBeTruthy();
  });

  it('padding: the theme inset by default, a spacing step when given', () => {
    const content = (tree: ReactTestRenderer) =>
      flattenedStyle({
        props: {
          style: tree.root.find(
            node => (node.type as unknown) === 'RCTScrollView',
          ).props.contentContainerStyle,
        },
      } as never);
    expect(content(mount().tree).padding).toBe(light.space.s4);
    expect(content(mount({padding: 0}).tree).padding).toBe(0);
  });

  it('every height (hug included) ends its content the bottom inset past the padding, so the last row clears the home indicator', () => {
    const insets = {top: 59, right: 0, bottom: 34, left: 0};
    const content = (tree: ReactTestRenderer) =>
      flattenedStyle({
        props: {
          style: tree.root.find(
            node => (node.type as unknown) === 'RCTScrollView',
          ).props.contentContainerStyle,
        },
      } as never);
    const inset = (props: Partial<BottomSheetProps>) =>
      renderWithTheme(
        <InsetsProvider insets={insets}>{sheet(props)}</InsetsProvider>,
      );
    for (const height of ['hug', 'capped', 'tall'] as const) {
      expect(content(inset({height})).paddingBottom).toBe(
        light.space.s4 + insets.bottom,
      );
    }
    expect(content(inset({height: 'hug', padding: 0})).paddingBottom).toBe(
      insets.bottom,
    );
    // The library is inset-free (DECISIONS B3): with no InsetsProvider, or an app that feeds zeros, only the padding remains.
    expect(content(mount({height: 'hug'}).tree).paddingBottom).toBe(
      light.space.s4,
    );
  });

  it('base props on the panel; isHidden keeps it mounted, hidden, with no window', () => {
    const {tree} = mount({isHidden: true});
    expect(modals(tree)).toHaveLength(0);
    expect(panel(tree).props.nativeID).toBe('s');
    expect(flattenedStyle(panel(tree)).display).toBe('none');
    expect(panel(tree).props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing', () => {
    mount();
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(
      sheet(),
      root => [findByTestID(root, 's'), findByTestID(root, 's-scrim')],
      {allowEqual: ['height']},
    );
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(sheet());
    });
    mounted.push(bare);
    expect(findByTestID(bare.root, 's')).toBeTruthy();
  });
});

describe('BottomSheet keyboard and form examples (G2)', () => {
  const textFields = (tree: ReturnType<typeof renderWithTheme>) =>
    tree.root.findAll(node => String(node.type) === 'TextInput');
  // A page example or a Storybook story (the keyboard example moved to the Storybook), drawn as an example.
  const open = (id: string) => {
    const example = authoredStories(examples).find(entry => entry.id === id)!
      .example as (typeof examples.examples)[number];
    const tree = renderWithTheme(
      <ExampleRenderer example={example} stateProps={{isOpen: true}} />,
    );
    act(() => jest.runAllTimers());
    return {example, tree};
  };

  it('the keyboard example holds a real text field in a tall sheet, so the keyboard lift can be judged', () => {
    const {example, tree} = open('keyboard');
    expect(example.props.height).toBe('tall');
    expect(textFields(tree)).toHaveLength(1);
    act(() => tree.unmount());
  });

  it('the form sheet example is a real form (a text field) and says it does not swipe-dismiss, by design', () => {
    const {example, tree} = open('protect-form');
    expect(example.props.purpose).toBe('form');
    expect(textFields(tree).length).toBeGreaterThan(0);
    expect(example.description).toMatch(/swipe/);
    expect(example.description).toMatch(/by design/);
    expect(example.source).toContain('<TextInput');
    act(() => tree.unmount());
    // The Basic example's `form` story (Storybook) says the same.
    const basic = examples.examples.find(entry => entry.id === 'default')!;
    expect(
      examples.stories?.some(
        story =>
          story.id === 'form' && (story.example ?? 'default') === 'default',
      ),
    ).toBe(true);
    expect(basic.description).toMatch(/form.*by design/s);
  });
});

describe('BottomSheet pattern examples: a stacked nested menu and the multi-step flow (replace)', () => {
  const label = (tree: ReactTestRenderer, text: string) =>
    tree.root.find(
      node =>
        node.props.accessibilityLabel === text && typeof node.type === 'string',
    );
  // Presented sheets: the dialog panels drawn in visible windows (iOS draws them all in one shared Modal).
  const openSheets = (tree: ReactTestRenderer) =>
    modals(tree)
      .filter(modal => modal.props.visible)
      .flatMap(modal =>
        modal.findAll(
          node =>
            typeof node.type === 'string' &&
            (node.props.role === 'dialog' || node.props.role === 'alertdialog'),
        ),
      ).length;
  const render = (id: string, isOpen = false) => {
    const example = examples.examples.find(entry => entry.id === id)!;
    const tree = renderWithTheme(
      <ExampleRenderer
        example={example}
        stateProps={isOpen ? {isOpen: true} : {}}
      />,
    );
    finish();
    return tree;
  };
  afterEach(() => {
    act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  });

  it('stacked (a nested menu): each row opens its sub-menu over the last, which stays open and recedes; Back and Cancel return one level', () => {
    const tree = render('stacked');
    press(label(tree, 'Share photo'));
    finish();
    expect(openSheets(tree)).toBe(1);
    press(label(tree, 'Add to collection, 1 selected'));
    finish();
    expect(openSheets(tree)).toBe(2);
    press(label(tree, 'New collection'));
    finish();
    expect(openSheets(tree)).toBe(3);
    press(label(tree, EN_US_STRINGS.cancel));
    finish();
    expect(openSheets(tree)).toBe(2);
    // Back (naming the parent it returns to) closes the sub-menu.
    press(
      tree.root
        .findAll(
          node =>
            node.props.accessibilityLabel === 'Share' &&
            node.props.accessibilityRole === 'button' &&
            typeof node.type === 'string',
        )
        .slice(-1)[0]!,
    );
    finish();
    expect(openSheets(tree)).toBe(1);
    expect(label(tree, 'Add to collection, 1 selected')).toBeTruthy();
  });

  it('multi-step (replace): Continue hands the step over to the next — the one it leaves is retained beneath, inert and hidden, and fades; Back hands it back; Done closes the flow', () => {
    const tree = render('multi-step', true);
    expect(openSheets(tree)).toBe(1);
    const first = modals(tree).find(modal => modal.props.visible)!;
    const firstPanel = () =>
      tree.root.findAll(
        node =>
          node.props.role === 'dialog' &&
          node.props.accessibilityLabel === 'Choose a time' &&
          typeof node.type === 'string',
      )[0]!;
    press(label(tree, 'Continue'));
    // Both are up: "Choose a time" is retained beneath (no exit motion), inert and out of the accessibility tree.
    expect(openSheets(tree)).toBe(2);
    const {
      pointerEvents,
      importantForAccessibility,
      accessibilityElementsHidden,
    } = firstPanel().props as Record<string, unknown>;
    expect({
      pointerEvents,
      importantForAccessibility,
      accessibilityElementsHidden,
    }).toEqual({
      pointerEvents: 'none',
      importantForAccessibility: 'no-hide-descendants',
      accessibilityElementsHidden: true,
    });
    // One scrim: the retained sheet keeps painting it; the replacer paints none.
    const painted = () =>
      modals(tree)
        .filter(modal => modal.props.visible)
        .filter(
          modal =>
            flattenedStyle(
              modal.findAll(
                node =>
                  node.props.onResponderRelease !== undefined &&
                  node.props.importantForAccessibility === 'no',
              )[0]!,
            ).backgroundColor !== undefined,
        );
    expect(painted().map(modal => modal === first)).toEqual([true]);
    settle();
    expect(Number(flattenedStyle(firstPanel()).opacity)).toBe(0);
    // Back: the first step comes forward (fades back in) and "Your details" leaves.
    press(
      tree.root
        .findAll(
          node =>
            node.props.accessibilityLabel === EN_US_STRINGS.back &&
            typeof node.type === 'string',
        )
        .slice(-1)[0]!,
    );
    settle();
    expect(openSheets(tree)).toBe(1);
    expect(Number(flattenedStyle(firstPanel()).opacity)).toBe(1);
    // Forward to the end and Done: the flow leaves together.
    press(label(tree, 'Continue'));
    settle();
    press(
      tree.root
        .findAll(
          node =>
            node.props.accessibilityLabel === 'Continue' &&
            typeof node.type === 'string',
        )
        .slice(-1)[0]!,
    );
    settle();
    press(
      tree.root
        .findAll(
          node =>
            node.props.accessibilityLabel === EN_US_STRINGS.done &&
            typeof node.type === 'string',
        )
        .slice(-1)[0]!,
    );
    settle();
    expect(openSheets(tree)).toBe(0);
  });

  it('multi-step: each step moves focus into the new sheet (its name)', () => {
    jest.clearAllTimers();
    const tree = render('multi-step', true);
    act(() => {
      jest.runOnlyPendingTimers();
    });
    const before = fakeAccessibilityInfo.focused.length;
    press(label(tree, 'Continue'));
    finish();
    act(() => {
      jest.runOnlyPendingTimers();
    });
    const focused = fakeAccessibilityInfo.focused.slice(before) as Array<{
      props?: {accessibilityLabel?: string};
      accessibilityLabel?: string;
    }>;
    expect(
      focused.map(
        view => view.props?.accessibilityLabel ?? view.accessibilityLabel,
      ),
    ).toContain('Your details');
  });

  it('multi-step: a step dismissed by the escape gesture closes the flow (one value names the open step)', () => {
    const tree = render('multi-step', true);
    press(label(tree, 'Continue'));
    settle();
    const panels = tree.root.findAll(
      node =>
        node.props.accessibilityViewIsModal === true &&
        typeof node.props.onAccessibilityEscape === 'function' &&
        typeof node.type === 'string',
    );
    act(() => panels[panels.length - 1]!.props.onAccessibilityEscape());
    settle();
    expect(openSheets(tree)).toBe(0);
  });
});

describe('BottomSheetSwitcher removal (following core’s deprecation)', () => {
  it('is no longer exported, and BottomSheet takes no sheetId', () => {
    const library = require('../index') as Record<string, unknown>;
    expect(library).not.toHaveProperty('BottomSheetSwitcher');
    expect(library).not.toHaveProperty('BOTTOM_SHEET_SWITCHER_CONTRACT');
    expect(require('./index')).not.toHaveProperty('BottomSheetSwitcher');
    expect(Object.keys(BOTTOM_SHEET_CONTRACT.core)).not.toContain('sheetId');
  });
});
