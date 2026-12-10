// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SideNav. These tests check what the view tree sets (zones, widths, states, callbacks), not what VoiceOver or
 * TalkBack read or what a device lays out.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText, press, queryByTestID} from '../../test/tree';
import {AppShellContext} from '../AppShell/internal/context';
import {IconButton} from '../IconButton/IconButton';
import {Text} from '../Text/Text';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {SideNav, type SideNavProps} from './SideNav';
import {SIDE_NAV_CONTRACT} from './SideNav.contract';
import {examples} from './SideNav.examples';
import {SIDE_NAV_WIDTH} from './SideNav.styles';
import {SideNavItem} from './SideNavItem';

const light = neutralTheme.light;
const mounted: ReactTestRenderer[] = [];
const mount = (node: React.ReactElement) => {
  const tree = renderWithTheme(node);
  mounted.push(tree);
  return tree;
};
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
});
const nav = (props: Partial<SideNavProps> = {}) => (
  <SideNav
    id="nav"
    header={<Text>Header</Text>}
    topContent={<Text>Top</Text>}
    footer={<Text>Footer</Text>}
    footerIcons={<IconButton id="search" label="Search" icon="search" />}
    {...props}>
    <SideNavItem id="dash" label="Dashboard" icon="viewColumns" isSelected />
  </SideNav>
);

describe('SideNav', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: five content zones; collapsible is the config arm (I2); resizable and handleRef web-only', () => {
    expect(Object.keys(SIDE_NAV_CONTRACT.core)).toEqual([
      'header',
      'topContent',
      'children',
      'footer',
      'footerIcons',
      'collapsible',
    ]);
    expect(SIDE_NAV_CONTRACT.typeOverrides).toEqual(['collapsible']);
    expect(SIDE_NAV_CONTRACT.webOnly).toEqual([
      'resizable',
      'handleRef',
      'xstyle',
    ]);
  });

  it('zones in order: header, top content, the scrolling list, footer, footer icons (controls default to sm)', () => {
    const tree = mount(nav());
    const order = [
      'nav-header',
      'nav-top',
      'nav-list',
      'nav-footer',
      'nav-footer-icons',
    ].map(id => findByTestID(tree.root, id));
    expect(order.every(Boolean)).toBe(true);
    expect(
      findByText(findByTestID(tree.root, 'nav-header'), 'Header'),
    ).toBeTruthy();
    expect(
      findByTestID(findByTestID(tree.root, 'nav-list'), 'dash'),
    ).toBeTruthy();
    expect(flattenedStyle(findByTestID(tree.root, 'search')).minHeight).toBe(
      light.size.elementSm,
    );
    expect(flattenedStyle(findByTestID(tree.root, 'nav'))).toMatchObject({
      width: SIDE_NAV_WIDTH,
    });
    // Web parity: core's footer zone has no rule above it; `space.s1` top, `space.s2` inline and bottom.
    const footer = flattenedStyle(findByTestID(tree.root, 'nav-footer'));
    expect(footer).toMatchObject({
      paddingTop: light.space.s1,
      paddingBottom: light.space.s2,
      paddingHorizontal: light.space.s2,
    });
    expect(footer.borderTopWidth).toBeUndefined();
  });

  it('not collapsible: no toggle; collapsible: the built-in toggle at the end of the icon row', () => {
    const plain = mount(nav());
    expect(queryByTestID(plain.root, 'nav-collapse')).toBeNull();
    const collapsible = mount(nav({collapsible: {}}));
    expect(findByTestID(collapsible.root, 'nav-collapse')).toBeTruthy();
    const noButton = mount(nav({collapsible: {hasButton: false}}));
    expect(queryByTestID(noButton.root, 'nav-collapse')).toBeNull();
  });

  it('uncontrolled: the toggle collapses to a rail and back, reporting each change', () => {
    const onCollapsedChange = jest.fn();
    const tree = mount(nav({collapsible: {onCollapsedChange}}));
    press(findByTestID(tree.root, 'nav-collapse'));
    expect(onCollapsedChange).toHaveBeenLastCalledWith(true);
    const railWidth = flattenedStyle(findByTestID(tree.root, 'nav'))
      .width as number;
    expect(railWidth).toBeLessThan(SIDE_NAV_WIDTH);
    expect(() =>
      findByText(findByTestID(tree.root, 'dash'), 'Dashboard'),
    ).toThrow();
    press(findByTestID(tree.root, 'nav-collapse'));
    expect(onCollapsedChange).toHaveBeenLastCalledWith(false);
    expect(flattenedStyle(findByTestID(tree.root, 'nav')).width).toBe(
      SIDE_NAV_WIDTH,
    );
  });

  it('defaultIsCollapsed starts as a rail; controlled stays on the owner’s value', () => {
    const start = mount(nav({collapsible: {defaultIsCollapsed: true}}));
    expect(flattenedStyle(findByTestID(start.root, 'nav')).width).toBeLessThan(
      SIDE_NAV_WIDTH,
    );
    const onCollapsedChange = jest.fn();
    const controlled = mount(
      nav({collapsible: {isCollapsed: false, onCollapsedChange}}),
    );
    press(findByTestID(controlled.root, 'nav-collapse'));
    expect(onCollapsedChange).toHaveBeenCalledWith(true);
    expect(flattenedStyle(findByTestID(controlled.root, 'nav')).width).toBe(
      SIDE_NAV_WIDTH,
    );
  });

  it('inside AppShell’s mobile drawer: fills the drawer, never collapses, no toggle', () => {
    const shell = {
      isMobile: true,
      hasMobileNav: true,
      isMobileNavOpen: true,
      setMobileNavOpen: () => undefined,
    };
    const tree = mount(
      <AppShellContext.Provider value={shell}>
        {nav({collapsible: {isCollapsed: true}})}
      </AppShellContext.Provider>,
    );
    expect(flattenedStyle(findByTestID(tree.root, 'nav')).width).toBe('100%');
    expect(queryByTestID(tree.root, 'nav-collapse')).toBeNull();
    expect(
      findByText(findByTestID(tree.root, 'dash'), 'Dashboard'),
    ).toBeTruthy();
  });

  it('base props on the column; isHidden hides it; no announcement', () => {
    const tree = mount(nav({isHidden: true}));
    const root = findByTestID(tree.root, 'nav');
    expect(root.props.nativeID).toBe('nav');
    expect(flattenedStyle(root)).toMatchObject({display: 'none'});
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(nav(), root => [
      findByTestID(root, 'nav-footer'),
      findByTestID(root, 'nav-footer-icons'),
    ]);
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(nav({collapsible: {}}));
    });
    expect(bare.toJSON()).not.toBeNull();
    act(() => bare.unmount());
  });
});
