// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TopNavMenu. These tests check what the view tree sets (roles, labels, states, styles, callbacks), not what VoiceOver
 * or TalkBack read or what a device draws. The window size is mocked: wide (anchored menu) unless a test narrows it.
 */
import React from 'react';
import {Modal} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  findAllByRole,
  findByTestID,
  findByText,
  press,
  queryByTestID,
} from '../../test/tree';
import {LinkContext} from '../internal/link';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {NavRenderModeContext} from './internal/context';
import {TopNavMenu, type TopNavMenuProps} from './TopNavMenu';
import {TOP_NAV_MENU_CONTRACT} from './TopNavMenu.contract';
import {examples} from './TopNavMenu.examples';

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

const light = neutralTheme.light;
const ITEMS: TopNavMenuProps['items'] = [
  {
    title: 'Analytics',
    description: 'Usage metrics',
    icon: 'info',
    href: 'https://example.com/analytics',
  },
  {title: 'Unsafe', href: ['javascript', 'alert(1)'].join(':')},
  {title: 'Billing'},
];
const mounted: ReactTestRenderer[] = [];
const mount = (node: React.ReactElement) => {
  const tree = renderWithTheme(node);
  mounted.push(tree);
  return tree;
};
const element = (props: Partial<TopNavMenuProps> = {}) => (
  <TopNavMenu id="nav" label="Products" items={ITEMS} {...props} />
);
const menu = (tree: ReactTestRenderer) => queryByTestID(tree.root, 'nav-menu');

describe('TopNavMenu', () => {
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

  it('contract: label and items required; delay 150 and hideDelay 200 by default; nothing web-only', () => {
    const core = TOP_NAV_MENU_CONTRACT.core;
    expect([
      core.label?.required,
      core.items?.required,
      core.delay?.default,
      core.hideDelay?.default,
    ]).toEqual([true, true, 150, 200]);
    expect(TOP_NAV_MENU_CONTRACT.webOnly).toEqual([]);
  });

  it('trigger: a bar item button named by the label, collapsed, in secondary words with a chevron', () => {
    const tree = mount(element());
    const trigger = findByTestID(tree.root, 'nav');
    expectAccessible(trigger, {
      role: 'button',
      label: 'Products',
      state: {expanded: false},
    });
    expect(flattenedStyle(findByText(trigger, 'Products'))).toMatchObject({
      color: light.color.textSecondary,
    });
    expect(menu(tree)).toBeNull();
  });

  it('a press opens the menu named by the label with one row per item (title + description, icon); a row opens its href and closes', () => {
    const openURL = jest.fn();
    const tree = mount(
      <LinkContext.Provider value={{openURL}}>
        {element()}
      </LinkContext.Provider>,
    );
    press(findByTestID(tree.root, 'nav'));
    expectAccessible(findByTestID(tree.root, 'nav'), {state: {expanded: true}});
    expectAccessible(menu(tree)!, {role: 'menu', label: 'Products'});
    const rows = findAllByRole(tree.root, 'menuitem');
    expect(rows.map(row => row.props.accessibilityLabel)).toEqual([
      'Analytics, Usage metrics',
      'Unsafe',
      'Billing',
    ]);
    press(rows[0]!);
    expect(openURL.mock.calls).toEqual([['https://example.com/analytics']]);
    expect(menu(tree)).toBeNull();
  });

  it('a rejected destination stays visible and opens nothing; a row without href only closes', () => {
    const openURL = jest.fn();
    const tree = mount(
      <LinkContext.Provider value={{openURL}}>
        {element()}
      </LinkContext.Provider>,
    );
    press(findByTestID(tree.root, 'nav'));
    press(findByText(tree.root, 'Unsafe'));
    expect(openURL).not.toHaveBeenCalled();
    expect(menu(tree)).toBeNull();
  });

  it('hover: entering opens after delay; leaving closes after hideDelay; re-entering the rows cancels the close', () => {
    const tree = mount(element({delay: 100, hideDelay: 300}));
    const anchor = findByTestID(tree.root, 'nav-anchor');
    act(() => anchor.props.onPointerEnter());
    act(() => jest.advanceTimersByTime(99));
    expect(menu(tree)).toBeNull();
    act(() => jest.advanceTimersByTime(1));
    expect(menu(tree)).not.toBeNull();
    act(() => findByTestID(tree.root, 'nav-anchor').props.onPointerLeave());
    act(() => jest.advanceTimersByTime(200));
    const rowsRegion = menu(tree)!.findAll(
      node => typeof node.props.onPointerEnter === 'function',
    )[0]!;
    act(() => rowsRegion.props.onPointerEnter());
    act(() => jest.advanceTimersByTime(500));
    expect(menu(tree)).not.toBeNull();
    act(() => rowsRegion.props.onPointerLeave());
    act(() => jest.advanceTimersByTime(300));
    expect(menu(tree)).toBeNull();
  });

  it('compact window: a press opens a bottom sheet with touch rows; hover does nothing there', () => {
    mockWindow.width = 390;
    const tree = mount(element());
    act(() => findByTestID(tree.root, 'nav-anchor').props.onPointerEnter());
    act(() => jest.advanceTimersByTime(1000));
    expect(menu(tree)).toBeNull();
    press(findByTestID(tree.root, 'nav'));
    expect(tree.root.findAllByType(Modal)[0]?.props.visible).toBe(true);
    expectAccessible(findByTestID(tree.root, 'nav-menu-sheet'), {
      role: 'dialog',
      label: 'Products',
    });
    expect(findAllByRole(tree.root, 'menuitem')).toHaveLength(3);
  });

  it('inside MobileNav’s drawer the trigger fills the row and a choice closes the drawer too', () => {
    const closeNav = jest.fn();
    const tree = mount(
      <NavRenderModeContext.Provider value={{mode: 'drawer', closeNav}}>
        {element()}
      </NavRenderModeContext.Provider>,
    );
    expect(flattenedStyle(findByTestID(tree.root, 'nav'))).toMatchObject({
      alignSelf: 'stretch',
    });
    press(findByTestID(tree.root, 'nav'));
    press(findByText(tree.root, 'Billing'));
    expect(closeNav).toHaveBeenCalledTimes(1);
  });

  it('base props on the trigger; isHidden hides it and keeps the menu closed; no announcement', () => {
    const tree = mount(element({isHidden: true}));
    const trigger = findByTestID(tree.root, 'nav');
    expect(trigger.props.nativeID).toBe('nav');
    expect(flattenedStyle(trigger)).toMatchObject({display: 'none'});
    press(trigger);
    expect(menu(tree)).toBeNull();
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
