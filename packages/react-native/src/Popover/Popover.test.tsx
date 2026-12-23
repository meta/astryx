// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Popover. These tests check what the view tree sets (surfaces, styles, accessibility properties, callbacks,
 * announcements), not what VoiceOver or TalkBack read or what a device draws. Jest runs with fake timers; RN's Jest
 * mocks never call measureInWindow back, so the layer tests stub it.
 */
import React from 'react';
import {BackHandler, ScrollView, Text} from 'react-native';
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
import {findByTestID, press, queryByTestID, textContent} from '../../test/tree';
import {Button} from '../Button/Button';
import {LayerProvider} from '../Layer/LayerProvider';
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {selectingPlatform} from '../../test/platform';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {Popover, type PopoverProps} from './Popover';
import {ScrollableArea} from '../ScrollableArea/ScrollableArea';
import {
  ChromeScrollProvider,
  createChromeScroll,
} from '../platform/chromeScroll';
import {CHROME_SCROLL_REST_MS} from '../platform/internal/chromeScrollRest';
import {POPOVER_CONTRACT} from './Popover.contract';
import {examples} from './Popover.examples';

type Measure = (
  callback: (x: number, y: number, width: number, height: number) => void,
) => void;
const light = neutralTheme.light;
const mounted: ReactTestRenderer[] = [];
function track(tree: ReactTestRenderer): ReactTestRenderer {
  mounted.push(tree);
  return tree;
}
function element(
  props: Partial<PopoverProps> = {},
  layer = false,
): React.ReactElement {
  const popover = (
    <Popover
      id="p"
      label="Recent files"
      content={<Text>Inside</Text>}
      {...props}>
      <Button label="Recent" variant="secondary" />
    </Popover>
  );
  return layer ? <LayerProvider id="layers">{popover}</LayerProvider> : popover;
}
const mount = (props: Partial<PopoverProps> = {}, layer = false) =>
  track(renderThemed(element(props, layer)));
const wrapper = (tree: ReactTestRenderer) => findByTestID(tree.root, 'p');
const surface = (tree: ReactTestRenderer) =>
  queryByTestID(tree.root, 'p-surface');
function tap(node: ReactTestInstance, move = 0): void {
  act(() =>
    node.props.onTouchStart({
      nativeEvent: {pageX: 10, pageY: 10, touches: [{}]},
    }),
  );
  if (move) {
    act(() =>
      node.props.onTouchMove({
        nativeEvent: {pageX: 10 + move, pageY: 10, touches: [{}]},
      }),
    );
  }
  act(() => node.props.onTouchEnd({nativeEvent: {}}));
}
function stubMeasure(
  node: ReactTestInstance,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  const owner = node.instance ? node : node.parent;
  (owner?.instance as {measureInWindow: Measure}).measureInWindow = callback =>
    callback(x, y, width, height);
}
/** Opens a layer popover: measure the wrapper, then let the surface measure itself. */
function measureInLayer(tree: ReactTestRenderer): void {
  stubMeasure(wrapper(tree), 40, 100, 80, 44);
  act(() =>
    wrapper(tree).props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 80, height: 44}},
    }),
  );
  const shown = surface(tree);
  if (shown) {
    act(() =>
      shown.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 200, height: 120}},
      }),
    );
  }
}

// Host views the anchor can measure (no callback: no layout), tagged so the focus events name them (a mocked
// composite view reports its own props instead).
const NODE_MOCK = {
  createNodeMock: (node: React.ReactElement<{testID?: string}>) => ({
    testID: node.props.testID,
    measureInWindow: () => {},
  }),
};
const focusedIDs = () =>
  (
    fakeAccessibilityInfo.focused as Array<{
      testID?: string;
      props?: {testID?: string};
    }>
  ).map(view => view.testID ?? view.props?.testID);
const runTimers = () =>
  act(() => {
    jest.runOnlyPendingTimers();
  });
/** The in-place surface measures itself, then draws (and only then takes focus). */
function placeSurface(tree: ReactTestRenderer): void {
  act(() =>
    (surface(tree) as ReactTestInstance).props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 200, height: 120}},
    }),
  );
}

describe('Popover', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: core defaults; width, role, anchorRef and xstyle are web-only', () => {
    const core = POPOVER_CONTRACT.core;
    expect([
      core.placement?.default,
      core.alignment?.default,
      core.padding?.default,
      core.presentation?.default,
    ]).toEqual(['below', 'start', 3, 'popover']);
    expect([
      core.isEnabled?.default,
      core.isModal?.default,
      core.hasCloseButton?.default,
      core.hasAutoFocus?.default,
      core.hasLightDismiss?.default,
      core.hasEscapeDismiss?.default,
    ]).toEqual([true, true, true, true, true, true]);
    expect(core.closeButtonLabel?.default).toBe('Close popover');
    expect(POPOVER_CONTRACT.webOnly).toEqual([
      'anchorRef',
      'width',
      'role',
      'xstyle',
    ]);
  });

  it('uncontrolled: a still tap on the trigger toggles; a moving touch does not; onOpenChange each time', () => {
    const onOpenChange = jest.fn();
    const tree = mount({onOpenChange});
    expect(surface(tree)).toBeNull();
    tap(wrapper(tree), 30);
    expect(surface(tree)).toBeNull();
    tap(wrapper(tree));
    expect(surface(tree)).not.toBeNull();
    tap(wrapper(tree));
    expect(surface(tree)).toBeNull();
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });

  it('isEnabled={false}: the trigger takes no touches', () => {
    const tree = mount({isEnabled: false});
    expect(wrapper(tree).props.onTouchEnd).toBeUndefined();
  });

  it('controlled: isOpen decides; a tap asks through onOpenChange', () => {
    const onOpenChange = jest.fn();
    const tree = mount({isOpen: true, onOpenChange});
    expect(surface(tree)).not.toBeNull();
    tap(wrapper(tree));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(surface(tree)).not.toBeNull();
  });

  it('surface: a dialog, modal per isModal, popover colours, padding step 3 by default', () => {
    const tree = mount({isOpen: true});
    const shown = surface(tree) as ReactTestInstance;
    expectAccessible(shown, {role: 'dialog'});
    expect(shown.props.accessibilityViewIsModal).toBe(true);
    expect(flattenedStyle(shown)).toMatchObject({
      backgroundColor: light.color.backgroundPopover,
      borderRadius: light.radius.container,
      padding: light.space.s3,
    });
    // core usePopover `surface`: shadow.low and no border (web parity).
    expect(flattenedStyle(shown).boxShadow).toEqual(light.shadow.low);
    expect(flattenedStyle(shown).borderWidth).toBeUndefined();
    expect(
      flattenedStyle(
        surface(
          mount({isOpen: true, padding: 0, isModal: false}),
        ) as ReactTestInstance,
      ),
    ).toMatchObject({padding: 0});
  });

  it('in a LayerProvider: drawn in the host after measuring; a touch outside closes; touches in the trigger or surface do not', () => {
    const onOpenChange = jest.fn();
    const tree = mount({onOpenChange}, true);
    tap(wrapper(tree));
    measureInLayer(tree);
    const host = findByTestID(tree.root, 'astryx-layer-host');
    expect(
      host.findAll(
        node =>
          node.props.testID === 'p-surface' && typeof node.type === 'string',
      ),
    ).toHaveLength(1);
    act(() => (surface(tree) as ReactTestInstance).props.onTouchStart());
    act(() =>
      findByTestID(tree.root, 'layers').props.onTouchStart({nativeEvent: {}}),
    );
    expect(surface(tree)).not.toBeNull();
    act(() =>
      findByTestID(tree.root, 'layers').props.onTouchStart({nativeEvent: {}}),
    );
    expect(surface(tree)).toBeNull();
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });

  describe('an open popover follows its trigger once the scroll around it comes to rest (a mouse wheel included)', () => {
    const popoverIn = (
      wrap: (popover: React.ReactElement) => React.ReactElement,
    ) =>
      track(
        renderThemed(
          <LayerProvider id="layers">
            {wrap(
              <Popover
                id="p"
                label="Recent files"
                content={<Text>Inside</Text>}>
                <Button label="Recent" variant="secondary" />
              </Popover>,
            )}
          </LayerProvider>,
        ),
      );
    const top = (tree: ReactTestRenderer) =>
      flattenedStyle(surface(tree) as ReactTestInstance).top as number;

    it("a screen's scroll (a ChromeScrollProvider's source): the popover moves by what the trigger moved, at the source's rest", () => {
      const source = createChromeScroll();
      const tree = popoverIn(popover => (
        <ChromeScrollProvider source={source}>{popover}</ChromeScrollProvider>
      ));
      tap(wrapper(tree));
      measureInLayer(tree);
      const opened = top(tree);
      expect(typeof opened).toBe('number');
      // Three wheel notches scroll the page 100 up: the trigger is now 100 higher.
      stubMeasure(wrapper(tree), 40, 0, 80, 44);
      act(() => source.scrollY.setValue(40));
      act(() => source.scrollY.setValue(100));
      act(() => jest.advanceTimersByTime(CHROME_SCROLL_REST_MS - 1));
      expect(top(tree)).toBe(opened);
      act(() => jest.advanceTimersByTime(1));
      expect(top(tree)).toBe(opened - 100);
    });

    it("a ScrollableArea: the popover moves at the scroll view's rest; the scroll view takes a scroll handler only while it is open", () => {
      const tree = popoverIn(popover => (
        <ScrollableArea label="Results">{popover}</ScrollableArea>
      ));
      const scroller = () => tree.root.findAllByType(ScrollView)[0]!;
      expect(scroller().props.onScroll).toBeUndefined();
      tap(wrapper(tree));
      measureInLayer(tree);
      const opened = top(tree);
      stubMeasure(wrapper(tree), 40, 0, 80, 44);
      for (const y of [40, 80, 100]) {
        act(() =>
          scroller().props.onScroll({nativeEvent: {contentOffset: {x: 0, y}}}),
        );
        act(() => jest.advanceTimersByTime(16));
      }
      expect(top(tree)).toBe(opened);
      act(() => jest.advanceTimersByTime(CHROME_SCROLL_REST_MS));
      expect(top(tree)).toBe(opened - 100);
      act(() =>
        findByTestID(tree.root, 'layers').props.onTouchStart({nativeEvent: {}}),
      );
      expect(surface(tree)).toBeNull();
      expect(scroller().props.onScroll).toBeUndefined();
    });
  });

  it('after a tap-open, the first touch outside closes it (the opening touch leaves no inside mark)', () => {
    const onOpenChange = jest.fn();
    const tree = mount({onOpenChange}, true);
    tap(wrapper(tree));
    measureInLayer(tree);
    expect(surface(tree)).not.toBeNull();
    act(() =>
      findByTestID(tree.root, 'layers').props.onTouchStart({nativeEvent: {}}),
    );
    expect(surface(tree)).toBeNull();
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
    // Reopened by a tap on the trigger, it again closes on the first outside touch.
    tap(wrapper(tree));
    measureInLayer(tree);
    act(() =>
      findByTestID(tree.root, 'layers').props.onTouchStart({nativeEvent: {}}),
    );
    expect(surface(tree)).toBeNull();
  });

  it('hasLightDismiss={false}: a touch outside leaves it open', () => {
    const tree = mount({hasLightDismiss: false}, true);
    tap(wrapper(tree));
    measureInLayer(tree);
    act(() =>
      findByTestID(tree.root, 'layers').props.onTouchStart({nativeEvent: {}}),
    );
    expect(surface(tree)).not.toBeNull();
  });

  it('open: a named region: the name is its first element, then a reachable close, then the content (no container label, X5)', () => {
    const tree = mount({isOpen: true});
    const shown = surface(tree) as ReactTestInstance;
    // No half-merge: the surface is a container, not one element, and carries no label of its own.
    expect(shown.props.accessibilityLabel).toBeUndefined();
    expect(shown.props.accessible).toBeUndefined();
    expect(focusableNodes(shown).map(node => node.props.testID)).toEqual([
      'p-name',
      'p-close',
    ]);
    // The content follows them in reading order.
    expect(textContent(shown).indexOf('Inside')).toBeGreaterThan(
      textContent(shown).indexOf('Recent files'),
    );
    expectAccessible(findByTestID(tree.root, 'p-name'), {accessible: true});
    expect(textContent(findByTestID(tree.root, 'p-name'))).toBe('Recent files');
    expectAccessible(findByTestID(tree.root, 'p-close'), {
      role: 'button',
      label: 'Close popover',
    });
    // Without a screen reader the close is in the tree but drawn 1 × 1 and clipped (core keeps it out of sight).
    expect(
      flattenedStyle(findByTestID(tree.root, 'p-close-row')),
    ).toMatchObject({
      position: 'absolute',
      width: 1,
      height: 1,
      overflow: 'hidden',
    });
  });

  it('the close button dismisses; drawn as a row while a screen reader runs', () => {
    const onOpenChange = jest.fn();
    const tree = mount({isOpen: true, onOpenChange});
    press(findByTestID(tree.root, 'p-close'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    fakeAccessibilityInfo.set('screenReader', true);
    expect(
      flattenedStyle(findByTestID(tree.root, 'p-close-row')),
    ).toMatchObject({flexDirection: 'row', justifyContent: 'flex-end'});
  });

  it('escape: Android back (BackHandler) and the VoiceOver escape gesture close; not with hasEscapeDismiss={false}', () => {
    const add = jest.spyOn(BackHandler, 'addEventListener');
    const onOpenChange = jest.fn();
    const tree = mount({isOpen: true, onOpenChange});
    const handler = add.mock.calls.at(-1)?.[1] as (() => boolean) | undefined;
    let consumed: boolean | undefined;
    act(() => {
      consumed = handler?.();
    });
    expect(consumed).toBe(true);
    act(() =>
      (surface(tree) as ReactTestInstance).props.onAccessibilityEscape(),
    );
    expect(onOpenChange.mock.calls).toEqual([[false], [false]]);
    add.mockClear();
    const kept = mount({isOpen: true, hasEscapeDismiss: false});
    expect(add).not.toHaveBeenCalled();
    expect(
      (surface(kept) as ReactTestInstance).props.onAccessibilityEscape,
    ).toBeUndefined();
  });

  it('screen reader: the trigger box is one button named by the child’s label, expanded state, activate toggles; close button shown', () => {
    const onOpenChange = jest.fn();
    const tree = mount({onOpenChange});
    expect(
      findByTestID(tree.root, 'p-trigger').props.accessible,
    ).toBeUndefined();
    fakeAccessibilityInfo.set('screenReader', true);
    const trigger = findByTestID(tree.root, 'p-trigger');
    expectAccessible(trigger, {
      role: 'button',
      label: 'Recent',
      state: {expanded: false},
      accessible: true,
    });
    act(() =>
      trigger.props.onAccessibilityAction({
        nativeEvent: {actionName: 'activate'},
      }),
    );
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expectAccessible(findByTestID(tree.root, 'p-trigger'), {
      state: {expanded: true},
    });
    expectAccessible(findByTestID(tree.root, 'p-close'), {
      role: 'button',
      label: 'Close popover',
    });
  });

  it('Android under a screen reader (A2): the close is a button element at least the touch floor square; activate closes', () => {
    selectingPlatform('android', () => {
      const onOpenChange = jest.fn();
      const tree = mount({isOpen: true, onOpenChange});
      expect(queryByTestID(tree.root, 'p-close-target')).toBeNull();
      fakeAccessibilityInfo.set('screenReader', true);
      const target = findByTestID(tree.root, 'p-close-target');
      expectAccessible(target, {
        role: 'button',
        label: 'Close popover',
        accessible: true,
      });
      expect(flattenedStyle(target)).toMatchObject({
        minWidth: MIN_TOUCH_TARGET,
        minHeight: MIN_TOUCH_TARGET,
      });
      // The drawn IconButton inside is not a second element (touch still presses it).
      const hiders = target.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.importantForAccessibility === 'no-hide-descendants',
      );
      expect(hiders.some(node => queryByTestID(node, 'p-close') !== null)).toBe(
        true,
      );
      expect(
        focusableNodes(surface(tree) as ReactTestInstance).map(
          node => node.props.testID,
        ),
      ).toEqual(['p-name', 'p-close-target']);
      act(() =>
        target.props.onAccessibilityAction({
          nativeEvent: {actionName: 'activate'},
        }),
      );
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
  });

  /** Android, unlabelled, in place, NODE_MOCK hosts (focus events name their testIDs). */
  function mountAndroid(props: Partial<PopoverProps> = {}): ReactTestRenderer {
    let tree!: ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        themedElement(
          <Popover id="p" isOpen content={<Text>Inside</Text>} {...props}>
            <Button label="Recent" variant="secondary" />
          </Popover>,
        ),
        NODE_MOCK,
      );
    });
    return track(tree);
  }
  const frame = () =>
    act(() => {
      jest.advanceTimersByTime(16);
    });
  const nextTask = () =>
    act(() => {
      jest.advanceTimersByTime(0);
    });

  it('Android (T1): focus moves in once the placed surface has laid out, then once more on the next frame', () => {
    jest.clearAllTimers();
    selectingPlatform('android', () => {
      const tree = mountAndroid();
      fakeAccessibilityInfo.set('screenReader', true);
      placeSurface(tree); // measured: drawn at its position
      nextTask();
      // Placed but not yet laid out at its position: nothing is sent.
      expect(focusedIDs()).toEqual([]);
      // The surface's layout at its placed position arrives.
      act(() =>
        (surface(tree) as ReactTestInstance).props.onLayout({
          nativeEvent: {layout: {x: 12, y: 60, width: 200, height: 120}},
        }),
      );
      nextTask();
      expect(focusedIDs()).toEqual(['p-close-target']);
      frame();
      expect(focusedIDs()).toEqual(['p-close-target', 'p-close-target']);
      // One retry only.
      frame();
      frame();
      expect(focusedIDs()).toEqual(['p-close-target', 'p-close-target']);
    });
  });

  it('Android (T1): when placing does not move the surface (no new layout), the next frame counts as laid out', () => {
    jest.clearAllTimers();
    selectingPlatform('android', () => {
      const tree = mountAndroid({label: 'Recent files'});
      fakeAccessibilityInfo.set('screenReader', true);
      placeSurface(tree);
      nextTask();
      expect(focusedIDs()).toEqual([]);
      frame();
      expect(focusedIDs()[0]).toBe('p-name');
      frame();
      frame();
      expect(focusedIDs()).toEqual(['p-name', 'p-name']);
    });
  });

  it('Android (T1): a modal popover takes focus under a screen reader even with hasAutoFocus={false}', () => {
    jest.clearAllTimers();
    selectingPlatform('android', () => {
      const modal = mountAndroid({hasAutoFocus: false});
      fakeAccessibilityInfo.set('screenReader', true);
      placeSurface(modal);
      frame();
      nextTask();
      expect(focusedIDs()).toEqual(['p-close-target']);
    });
  });

  it('Android (T1): a non-modal popover with hasAutoFocus={false} takes no focus under a screen reader', () => {
    jest.clearAllTimers();
    selectingPlatform('android', () => {
      const plain = mountAndroid({hasAutoFocus: false, isModal: false});
      fakeAccessibilityInfo.set('screenReader', true);
      placeSurface(plain);
      frame();
      frame();
      expect(focusedIDs()).toEqual([]);
    });
  });

  it('Android (T1): without a screen reader flag, an enabled accessibility service draws the close as a ≥ 48 dp element in flow and moves focus in', () => {
    jest.clearAllTimers();
    selectingPlatform('android', () => {
      const onOpenChange = jest.fn();
      const tree = mountAndroid({hasAutoFocus: false, onOpenChange});
      // No service: clipped to the 1 dp hidden box, no target, no focus.
      expect(
        flattenedStyle(findByTestID(tree.root, 'p-close-row')),
      ).toMatchObject({
        position: 'absolute',
        width: 1,
        height: 1,
        overflow: 'hidden',
      });
      expect(queryByTestID(tree.root, 'p-close-target')).toBeNull();
      fakeAccessibilityInfo.set('accessibilityService', true);
      const row = flattenedStyle(findByTestID(tree.root, 'p-close-row'));
      expect(row).toMatchObject({
        flexDirection: 'row',
        justifyContent: 'flex-end',
      });
      expect(row).not.toHaveProperty('position');
      expect(row).not.toHaveProperty('overflow');
      const target = findByTestID(tree.root, 'p-close-target');
      expectAccessible(target, {
        role: 'button',
        label: 'Close popover',
        accessible: true,
      });
      expect(MIN_TOUCH_TARGET).toBeGreaterThanOrEqual(44);
      expect(flattenedStyle(target)).toMatchObject({
        minWidth: MIN_TOUCH_TARGET,
        minHeight: MIN_TOUCH_TARGET,
      });
      // The trigger box is the element too (activation sends no touch).
      expectAccessible(findByTestID(tree.root, 'p-trigger'), {
        role: 'button',
        label: 'Recent',
      });
      placeSurface(tree);
      frame();
      nextTask();
      expect(focusedIDs()).toEqual(['p-close-target']);
      act(() =>
        target.props.onAccessibilityAction({
          nativeEvent: {actionName: 'activate'},
        }),
      );
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
  });

  it('iOS (T1): an accessibility-service flag changes nothing; focus timing stays the next task after placing', () => {
    jest.clearAllTimers();
    const tree = mountAndroid({label: 'Recent files'});
    fakeAccessibilityInfo.set('accessibilityService', true);
    expect(
      flattenedStyle(findByTestID(tree.root, 'p-close-row')),
    ).toMatchObject({position: 'absolute', width: 1, height: 1});
    placeSurface(tree);
    nextTask();
    expect(focusedIDs()).toEqual(['p-name']);
    frame();
    expect(focusedIDs()).toEqual(['p-name']);
  });

  it('iOS keeps the IconButton as the close element under a screen reader (no wrapper)', () => {
    const tree = mount({isOpen: true});
    fakeAccessibilityInfo.set('screenReader', true);
    expect(queryByTestID(tree.root, 'p-close-target')).toBeNull();
    expectAccessible(findByTestID(tree.root, 'p-close'), {
      role: 'button',
      label: 'Close popover',
    });
  });

  it('hasCloseButton={false}: no close button, with or without a screen reader', async () => {
    expect(
      queryByTestID(
        mount({isOpen: true, hasCloseButton: false}).root,
        'p-close',
      ),
    ).toBeNull();
    fakeAccessibilityInfo.set('screenReader', true);
    let tree!: ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        themedElement(element({isOpen: true, hasCloseButton: false})),
      );
    });
    track(tree);
    expect(queryByTestID(tree.root, 'p-close')).toBeNull();
  });

  it('hasAutoFocus: once the surface is placed, focus moves to its name; on close it returns to the trigger box (screen reader)', async () => {
    jest.clearAllTimers(); // earlier tests leave popovers mounted; only this tree's focus tasks count
    fakeAccessibilityInfo.set('screenReader', true);
    let tree!: ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(themedElement(element()), NODE_MOCK);
    });
    track(tree);
    const trigger = () => findByTestID(tree.root, 'p-trigger');
    await act(async () => {
      trigger().props.onAccessibilityAction({
        nativeEvent: {actionName: 'activate'},
      });
    });
    runTimers();
    // Still measuring (invisible): nothing is focused yet.
    expect(focusedIDs()).toEqual([]);
    placeSurface(tree);
    runTimers();
    expect(focusedIDs()).toEqual(['p-name']);
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
    await act(async () => {
      trigger().props.onAccessibilityAction({
        nativeEvent: {actionName: 'activate'},
      });
    });
    runTimers();
    expect(focusedIDs()).toEqual(['p-name', 'p-trigger']);
  });

  it('without a label the close button takes focus; without a screen reader focus returns to the child press control', async () => {
    jest.clearAllTimers();
    let tree!: ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        themedElement(
          <Popover id="p" content={<Text>Inside</Text>}>
            <Button id="recent" label="Recent" variant="secondary" />
          </Popover>,
        ),
        NODE_MOCK,
      );
    });
    track(tree);
    tap(wrapper(tree));
    placeSurface(tree);
    runTimers();
    expect(focusedIDs()).toEqual(['p-close']);
    press(findByTestID(tree.root, 'p-close'));
    runTimers();
    expect(focusedIDs()).toEqual(['p-close', 'recent']);
  });

  it('hasAutoFocus={false}: nothing is focused or announced when it opens', async () => {
    jest.clearAllTimers();
    let tree!: ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        themedElement(element({hasAutoFocus: false})),
        NODE_MOCK,
      );
    });
    track(tree);
    tap(wrapper(tree));
    placeSurface(tree);
    runTimers();
    expect(focusedIDs()).toEqual([]);
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('presentation: bottom-sheet holds the content in a BottomSheet; adaptive uses it on a compact window', () => {
    const sheet = mount({isOpen: true, presentation: 'bottom-sheet'});
    expect(
      sheet.root.findAll(node => (node.type as unknown) === 'Modal'),
    ).toHaveLength(1);
    expectAccessible(findByTestID(sheet.root, 'p-surface'), {
      role: 'dialog',
      label: 'Recent files',
    });
    // Jest's window is 750 × 1334 dp, narrower than the 768 dp compact width.
    const adaptive = mount({isOpen: true, presentation: 'adaptive'});
    expect(
      adaptive.root.findAll(node => (node.type as unknown) === 'Modal'),
    ).toHaveLength(1);
    const anchored = mount({isOpen: true});
    expect(
      anchored.root.findAll(node => (node.type as unknown) === 'Modal'),
    ).toHaveLength(0);
  });

  it('base props on the trigger wrapper; isHidden hides it and closes the surface', () => {
    const tree = mount({isOpen: true, isHidden: true});
    expect(wrapper(tree).props.nativeID).toBe('p');
    expect(flattenedStyle(wrapper(tree)).display).toBe('none');
    expect(surface(tree)).toBeNull();
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(element({isOpen: true}), root => [
      findByTestID(root, 'p-surface'),
    ]);
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(element({isOpen: true}));
    });
    track(bare);
    expect(surface(bare)).not.toBeNull();
  });
});
