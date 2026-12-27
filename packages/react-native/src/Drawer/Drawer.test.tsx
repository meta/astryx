// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Drawer. These tests check what the view tree sets (Modal props, styles, accessibility properties, callbacks, the
 * Android back registration), not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {BackHandler, Dimensions, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme as renderThemed,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, queryByTestID} from '../../test/tree';
import {LayerProvider} from '../Layer/LayerProvider';
import {InsetsProvider} from '../platform/insets';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {Drawer, type DrawerProps} from './Drawer';
import {drawerWidth} from './internal/width';
import {DRAWER_CONTRACT} from './Drawer.contract';
import {DRAWER_METRICS} from './Drawer.styles';
import {examples} from './Drawer.examples';

const light = neutralTheme.light;
const mounted: ReactTestRenderer[] = [];
function renderWithTheme(
  ...args: Parameters<typeof renderThemed>
): ReactTestRenderer {
  const tree = renderThemed(...args);
  mounted.push(tree);
  return tree;
}
function element(
  props: Partial<DrawerProps> = {},
  onOpenChange: jest.Mock = jest.fn(),
): React.ReactElement {
  return (
    <Drawer
      id="d"
      label="Details"
      isOpen
      onOpenChange={onOpenChange}
      {...props}>
      <Text>Body</Text>
    </Drawer>
  );
}
function mount(
  props: Partial<DrawerProps> = {},
  options: Parameters<typeof renderThemed>[1] = {},
) {
  const onOpenChange = jest.fn();
  return {
    tree: renderWithTheme(element(props, onOpenChange), options),
    onOpenChange,
  };
}
const modals = (tree: ReactTestRenderer) =>
  tree.root.findAll(node => (node.type as unknown) === 'Modal');
const panel = (tree: ReactTestRenderer) => findByTestID(tree.root, 'd');
const translateX = (tree: ReactTestRenderer) =>
  (flattenedStyle(panel(tree)).transform as Array<{translateX?: number}>)[0]
    ?.translateX;

describe('Drawer', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: end, scrim, info by default; label required; width web-only', () => {
    const core = DRAWER_CONTRACT.core;
    expect([
      core.side?.default,
      core.hasScrim?.default,
      core.purpose?.default,
    ]).toEqual(['end', true, 'info']);
    expect(core.label?.required).toBe(true);
    expect(DRAWER_CONTRACT.webOnly).toEqual(['width']);
  });

  it('width: the 400 budget; below 640 the window less a 56 reveal; full width when asked', () => {
    expect(drawerWidth(1024, false)).toBe(DRAWER_METRICS.width);
    expect(drawerWidth(390, false)).toBe(390 - DRAWER_METRICS.reveal);
    expect(drawerWidth(390, true)).toBe(390);
    expect(drawerWidth(1024, true)).toBe(DRAWER_METRICS.width);
    expect(flattenedStyle(panel(mount().tree)).width).toBe(
      drawerWidth(Dimensions.get('window').width, false),
    );
  });

  it('open: a Modal with the scrim and a full-height dialog panel at the end edge, sliding in from it', () => {
    const {tree} = mount();
    expect(modals(tree)[0]?.props).toMatchObject({
      visible: true,
      transparent: true,
      animationType: 'none',
    });
    expectAccessible(panel(tree), {role: 'dialog', label: 'Details'});
    expect(panel(tree).props.accessibilityViewIsModal).toBe(true);
    expect(flattenedStyle(panel(tree))).toMatchObject({
      position: 'absolute',
      top: 0,
      bottom: 0,
      end: 0,
      backgroundColor: light.color.backgroundSurface,
      borderStartWidth: light.size.borderWidth,
    });
    expect(
      flattenedStyle(findByTestID(tree.root, 'd-scrim')).backgroundColor,
    ).toBe(light.color.overlay);
    expect(translateX(tree)).toBe(flattenedStyle(panel(tree)).width);
  });

  it('side start: the start edge, sliding from the left in LTR', () => {
    const {tree} = mount({side: 'start'});
    expect(flattenedStyle(panel(tree))).toMatchObject({
      start: 0,
      borderEndWidth: light.size.borderWidth,
    });
    expect(translateX(tree)).toBe(
      -(flattenedStyle(panel(tree)).width as number),
    );
  });

  it('closed: no window', () => {
    expect(modals(mount({isOpen: false}).tree)).toHaveLength(0);
  });

  it('purpose info closes on scrim, back and escape; form on back/escape only; required never (alertdialog)', () => {
    const info = mount();
    act(() =>
      findByTestID(info.tree.root, 'd-scrim').props.onResponderRelease(),
    );
    act(() => modals(info.tree)[0]?.props.onRequestClose());
    act(() => panel(info.tree).props.onAccessibilityEscape());
    expect(info.onOpenChange.mock.calls).toEqual([[false], [false], [false]]);
    const form = mount({purpose: 'form'});
    act(() =>
      findByTestID(form.tree.root, 'd-scrim').props.onResponderRelease(),
    );
    expect(form.onOpenChange).not.toHaveBeenCalled();
    act(() => modals(form.tree)[0]?.props.onRequestClose());
    expect(form.onOpenChange).toHaveBeenCalledWith(false);
    const required = mount({purpose: 'required'});
    act(() =>
      findByTestID(required.tree.root, 'd-scrim').props.onResponderRelease(),
    );
    act(() => modals(required.tree)[0]?.props.onRequestClose());
    expect(required.onOpenChange).not.toHaveBeenCalled();
    expect(panel(required.tree).props.role).toBe('alertdialog');
  });

  it('non-modal: in the LayerProvider with no window; Android back closes it through BackHandler', () => {
    const add = jest.spyOn(BackHandler, 'addEventListener');
    const {tree, onOpenChange} = mount({hasScrim: false}, {});
    act(() =>
      tree.update(
        themedElement(
          <LayerProvider>
            {element({hasScrim: false}, onOpenChange)}
          </LayerProvider>,
        ),
      ),
    );
    expect(modals(tree)).toHaveLength(0);
    expect(panel(tree).props.accessibilityViewIsModal).toBe(false);
    expect(
      findByTestID(tree.root, 'astryx-layer-host').findAll(
        node => node.props.testID === 'd' && typeof node.type === 'string',
      ),
    ).toHaveLength(1);
    const handler = add.mock.calls.at(-1)?.[1] as (() => boolean) | undefined;
    expect(handler?.()).toBe(true);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('non-modal in a layer: sits between the app’s bars (chrome) instead of under them; without chrome it runs under the safe area', () => {
    const insets = {top: 47, right: 0, bottom: 34, left: 0};
    const hostOf = (tree: ReactTestRenderer) =>
      findByTestID(tree.root, 'astryx-layer-host')
        .findAll(
          node =>
            typeof node.type === 'string' &&
            node.props.testID !== 'd' &&
            (flattenedStyle(node) as {position?: string}).position ===
              'absolute' &&
            node.findAll(inner => inner.props.testID === 'd').length > 0,
        )
        .at(-1)!;
    const withBars = renderWithTheme(
      <InsetsProvider insets={insets} chrome={{top: 56, bottom: 49}}>
        <LayerProvider>{element({hasScrim: false})}</LayerProvider>
      </InsetsProvider>,
    );
    expect(flattenedStyle(hostOf(withBars))).toMatchObject({
      top: 47 + 56,
      bottom: 34 + 49,
    });
    expect(flattenedStyle(panel(withBars)).paddingTop).toBe(0);
    const bare = renderWithTheme(
      <InsetsProvider insets={insets}>
        <LayerProvider>{element({hasScrim: false})}</LayerProvider>
      </InsetsProvider>,
    );
    expect(flattenedStyle(hostOf(bare))).toMatchObject({top: 0, bottom: 0});
    expect(flattenedStyle(panel(bare)).paddingTop).toBe(47);
    // A modal drawer covers the bars: the safe-area padding stays on the panel.
    const modal = renderWithTheme(
      <InsetsProvider insets={insets} chrome={{top: 56, bottom: 49}}>
        {element()}
      </InsetsProvider>,
    );
    expect(flattenedStyle(panel(modal)).paddingTop).toBe(47);
  });

  it('content insets: top inset on the panel, padding step, bottom inset added below the content', () => {
    const scroll = (tree: ReactTestRenderer) =>
      flattenedStyle({
        props: {
          style: tree.root.find(
            node => (node.type as unknown) === 'RCTScrollView',
          ).props.contentContainerStyle,
        },
      } as never);
    expect(scroll(mount().tree)).toMatchObject({
      padding: light.space.s4,
      paddingBottom: light.space.s4,
    });
    expect(scroll(mount({padding: 0}).tree)).toMatchObject({
      padding: 0,
      paddingBottom: 0,
    });
  });

  it('Reduce Motion: no slide', () => {
    fakeAccessibilityInfo.set('reduceMotion', true);
    const {tree} = mount();
    fakeAccessibilityInfo.set('reduceMotion', true);
    expect(translateX(tree)).toBe(0);
  });

  it('closing animates out before the window goes away', () => {
    const onOpenChange = jest.fn();
    let tree!: ReactTestRenderer;
    act(() => {
      tree = renderer.create(themedElement(element({}, onOpenChange)));
    });
    mounted.push(tree);
    act(() =>
      tree.update(themedElement(element({isOpen: false}, onOpenChange))),
    );
    expect(modals(tree)).toHaveLength(1);
    act(() => jest.runAllTimers());
    expect(modals(tree)).toHaveLength(0);
  });

  it('base props on the panel; isHidden keeps it mounted, hidden, with no window', () => {
    const {tree} = mount({isHidden: true});
    expect(modals(tree)).toHaveLength(0);
    expect(panel(tree).props.nativeID).toBe('d');
    expect(flattenedStyle(panel(tree)).display).toBe('none');
    expect(queryByTestID(tree.root, 'd-scrim')).toBeNull();
  });

  it('announces nothing', () => {
    mount();
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    // width is core's default budget (400 above 640 dp; the window less 56 below), identical under every theme.
    expectTwoThemes(
      element(),
      root => [findByTestID(root, 'd'), findByTestID(root, 'd-scrim')],
      {allowEqual: ['width', 'transform']},
    );
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(element());
    });
    mounted.push(bare);
    expect(findByTestID(bare.root, 'd')).toBeTruthy();
  });
});
