// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TopNavMegaMenu. These tests check what the view tree sets (roles, labels, states, styles, callbacks), not what
 * VoiceOver or TalkBack read or what a device draws. The window size is mocked: wide unless a test narrows it. RN's
 * Jest mocks never call measureInWindow back, so the layer test stubs it.
 */
import React from 'react';
import {Modal} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText, press, queryByTestID} from '../../test/tree';
import {LinkContext} from '../internal/link';
import {LayerProvider} from '../Layer/LayerProvider';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {NavRenderModeContext} from './internal/context';
import {TopNav} from './TopNav';
import {TopNavMegaMenu, type TopNavMegaMenuProps} from './TopNavMegaMenu';
import {TOP_NAV_MEGA_MENU_CONTRACT} from './TopNavMegaMenu.contract';
import {examples} from './TopNavMegaMenu.examples';
import {TopNavMegaMenuFeaturedCard} from './TopNavMegaMenuFeaturedCard';
import {TopNavMegaMenuItem} from './TopNavMegaMenuItem';

const mockWindow = {width: 1024};
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({
    width: mockWindow.width,
    height: 800,
    scale: 2,
    fontScale: 1,
  }),
}));

type Measure = (
  callback: (x: number, y: number, width: number, height: number) => void,
) => void;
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

const light = neutralTheme.light;
const mounted: ReactTestRenderer[] = [];
const mount = (
  node: React.ReactElement,
  openURL: (href: string) => void = jest.fn(),
) => {
  const tree = renderWithTheme(
    <LinkContext.Provider value={{openURL}}>{node}</LinkContext.Provider>,
  );
  mounted.push(tree);
  return tree;
};
const ITEMS = (
  <>
    <TopNavMegaMenuItem
      id="first"
      title="Analytics"
      href="https://example.com/a"
    />
    <TopNavMegaMenuItem title="Billing" />
  </>
);
const element = (props: Partial<TopNavMegaMenuProps> = {}) => (
  <TopNavMegaMenu
    id="mega"
    label="Products"
    items={ITEMS}
    featured={<TopNavMegaMenuFeaturedCard id="card" title="New" />}
    {...props}
  />
);
const panel = (tree: ReactTestRenderer) =>
  queryByTestID(tree.root, 'mega-panel');

describe('TopNavMegaMenu', () => {
  beforeEach(() => {
    mockWindow.width = 1024;
  });
  afterEach(() => {
    jest.clearAllTimers();
    act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: label required; delay 150, hideDelay 250; items/featured content slots; onOpenChange(isOpen)', () => {
    const core = TOP_NAV_MEGA_MENU_CONTRACT.core;
    expect([
      core.label?.required,
      core.delay?.default,
      core.hideDelay?.default,
      core.items?.kind,
      core.featured?.kind,
      core.onOpenChange?.kind,
    ]).toEqual([true, 150, 250, 'content', 'content', 'fn']);
    expect(TOP_NAV_MEGA_MENU_CONTRACT.webOnly).toEqual([]);
  });

  it('trigger: a bar item button with the expanded state; a press opens the panel named by the label, items then featured', () => {
    const onOpenChange = jest.fn();
    const tree = mount(element({onOpenChange}));
    expectAccessible(findByTestID(tree.root, 'mega'), {
      role: 'button',
      label: 'Products',
      state: {expanded: false},
    });
    press(findByTestID(tree.root, 'mega'));
    expectAccessible(findByTestID(tree.root, 'mega'), {
      state: {expanded: true},
    });
    expectAccessible(panel(tree)!, {label: 'Products'});
    expect(findByTestID(panel(tree)!, 'card')).toBeTruthy();
    expect(onOpenChange.mock.calls).toEqual([[true]]);
  });

  it('an item opens its href and closes the panel; onOpenChange reports the close', () => {
    const onOpenChange = jest.fn();
    const openURL = jest.fn();
    const tree = mount(element({onOpenChange}), openURL);
    press(findByTestID(tree.root, 'mega'));
    press(findByTestID(tree.root, 'first'));
    expect(openURL.mock.calls).toEqual([['https://example.com/a']]);
    expect(panel(tree)).toBeNull();
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });

  it('in a TopNav inside a LayerProvider: the panel spans the bar in two columns, in the layer host; an outside touch closes it', () => {
    const tree = mount(
      <LayerProvider id="layers">
        <TopNav id="bar">{element()}</TopNav>
      </LayerProvider>,
    );
    stubMeasure(findByTestID(tree.root, 'bar'), 0, 0, 1024, 56);
    stubMeasure(findByTestID(tree.root, 'mega-anchor'), 200, 6, 120, 44);
    press(findByTestID(tree.root, 'mega'));
    const host = findByTestID(tree.root, 'astryx-layer-host');
    expect(
      host.findAll(
        node =>
          node.props.testID === 'mega-panel' && typeof node.type === 'string',
      ),
    ).toHaveLength(1);
    expect(flattenedStyle(findByTestID(tree.root, 'first'))).toMatchObject({
      width: '50%',
    });
    const body = findByTestID(tree.root, 'mega-panel').findAll(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).width === 1024 - 2 * light.space.s1,
    );
    expect(body.length).toBeGreaterThan(0);
    // The featured column takes a third of the row and the card fills that column, never wider (round 6).
    const card = findByTestID(tree.root, 'card');
    let column: ReactTestInstance | null = card.parent;
    while (
      column &&
      !(typeof column.type === 'string' && column.props.testID === undefined)
    ) {
      column = column.parent;
    }
    expect(flattenedStyle(column!)).toMatchObject({flexGrow: 1, flexBasis: 0});
    expect(flattenedStyle(card)).toMatchObject({
      alignSelf: 'stretch',
      maxWidth: '100%',
    });
    act(() =>
      findByTestID(tree.root, 'layers').props.onTouchStart({nativeEvent: {}}),
    );
    expect(panel(tree)).toBeNull();
  });

  it('compact window: the compact form, a bottom sheet named by the label with full-row items and featured below', () => {
    mockWindow.width = 390;
    const tree = mount(element());
    press(findByTestID(tree.root, 'mega'));
    expect(tree.root.findAllByType(Modal)[0]?.props.visible).toBe(true);
    expectAccessible(findByTestID(tree.root, 'mega-sheet'), {
      role: 'dialog',
      label: 'Products',
    });
    expect(flattenedStyle(findByTestID(tree.root, 'first'))).toMatchObject({
      alignSelf: 'stretch',
    });
    expect(findByTestID(tree.root, 'card')).toBeTruthy();
    expect(panel(tree)).toBeNull();
  });

  it('hover: opens after delay and closes after hideDelay when the pointer leaves', () => {
    const tree = mount(element({delay: 50, hideDelay: 100}));
    act(() => findByTestID(tree.root, 'mega-anchor').props.onPointerEnter());
    act(() => jest.advanceTimersByTime(50));
    expect(panel(tree)).not.toBeNull();
    act(() => findByTestID(tree.root, 'mega-anchor').props.onPointerLeave());
    act(() => jest.advanceTimersByTime(100));
    expect(panel(tree)).toBeNull();
  });

  it('inside MobileNav: an inline section the trigger expands; items fill the row and a choice closes the drawer', () => {
    const closeNav = jest.fn();
    const onOpenChange = jest.fn();
    const tree = mount(
      <NavRenderModeContext.Provider value={{mode: 'drawer', closeNav}}>
        {element({onOpenChange})}
      </NavRenderModeContext.Provider>,
    );
    expect(queryByTestID(tree.root, 'mega-section')).toBeNull();
    press(findByTestID(tree.root, 'mega'));
    expectAccessible(findByTestID(tree.root, 'mega'), {
      state: {expanded: true},
    });
    expect(findByTestID(tree.root, 'mega-section')).toBeTruthy();
    expect(tree.root.findAllByType(Modal)).toHaveLength(0);
    press(findByText(tree.root, 'Billing'));
    expect(closeNav).toHaveBeenCalledTimes(1);
    expect(onOpenChange.mock.calls).toEqual([[true]]);
  });

  it('base props on the trigger; isHidden hides it and keeps the panel closed; no announcement', () => {
    const tree = mount(element({isHidden: true}));
    const trigger = findByTestID(tree.root, 'mega');
    expect(trigger.props.nativeID).toBe('mega');
    expect(flattenedStyle(trigger)).toMatchObject({display: 'none'});
    press(trigger);
    expect(panel(tree)).toBeNull();
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(element(), root => [findByText(root, 'Products')]);
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(element());
    });
    expect(bare.toJSON()).not.toBeNull();
    act(() => bare.unmount());
  });
});
