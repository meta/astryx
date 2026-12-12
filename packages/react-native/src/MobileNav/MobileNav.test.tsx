// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * MobileNav. These tests check what the view tree sets (Modal props, roles, labels, styles, callbacks), not what
 * VoiceOver or TalkBack read or what a device draws. AppShell's state is given through its context directly.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findAllByRole, findByTestID, findByText, press} from '../../test/tree';
import {
  AppShellContext,
  type AppShellContextValue,
} from '../AppShell/internal/context';
import {LinkContext} from '../internal/link';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {Text} from '../Text/Text';
import {TopNavItem} from '../TopNav/TopNavItem';
import {recordTogglePress, resetToggleOrigin} from './internal/toggleOrigin';
import {MobileNav, type MobileNavProps} from './MobileNav';
import {MOBILE_NAV_CONTRACT} from './MobileNav.contract';
import {examples} from './MobileNav.examples';

const light = neutralTheme.light;
const mounted: ReactTestRenderer[] = [];
const mount = (node: React.ReactElement) => {
  const tree = renderWithTheme(
    <LinkContext.Provider value={{openURL: jest.fn()}}>
      {node}
    </LinkContext.Provider>,
  );
  mounted.push(tree);
  return tree;
};
const element = (props: Partial<MobileNavProps> = {}) => (
  <MobileNav id="nav" header="Acme" {...props}>
    <TopNavItem
      id="dash"
      label="Dashboard"
      href="https://example.com/dashboard"
    />
  </MobileNav>
);
const modal = (tree: ReactTestRenderer) =>
  tree.root.findAll(node => (node.type as unknown) === 'Modal')[0];
const closeButton = (tree: ReactTestRenderer) =>
  findAllByRole(tree.root, 'button').find(
    node => node.props.accessibilityLabel === 'Close',
  ) as ReactTestInstance;
const shellValue = (
  isOpen: boolean,
  setMobileNavOpen = jest.fn(),
): AppShellContextValue => ({
  isMobile: true,
  hasMobileNav: true,
  isMobileNavOpen: isOpen,
  setMobileNavOpen,
});

describe('MobileNav', () => {
  afterEach(() => {
    resetToggleOrigin();
    act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: children required; isOpen/onOpenChange optional; side auto by default; width web-only', () => {
    const core = MOBILE_NAV_CONTRACT.core;
    expect([
      core.children?.required,
      core.isOpen?.required,
      core.onOpenChange?.required,
      core.side?.default,
      core.side?.values,
    ]).toEqual([true, false, false, 'auto', ['start', 'end', 'auto']]);
    expect(MOBILE_NAV_CONTRACT.webOnly).toEqual(['width']);
  });

  it('closed: an invisible Modal; open: B09’s drawer, a dialog named by the header words, with the header and a close button', () => {
    expect(modal(mount(element({isOpen: false})))?.props.visible ?? false).toBe(
      false,
    );
    const onOpenChange = jest.fn();
    const tree = mount(element({isOpen: true, onOpenChange}));
    expect(modal(tree)?.props.visible).toBe(true);
    expectAccessible(findByTestID(tree.root, 'nav'), {
      role: 'dialog',
      label: 'Acme',
    });
    expect(flattenedStyle(findByTestID(tree.root, 'nav'))).toMatchObject({
      backgroundColor: light.color.backgroundSurface,
    });
    expect(findAllByRole(tree.root, 'header').length).toBeGreaterThan(0);
    press(closeButton(tree));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('a header that is not words names the drawer "Navigation"', () => {
    const tree = mount(element({isOpen: true, header: <Text>Logo</Text>}));
    expectAccessible(findByTestID(tree.root, 'nav'), {label: 'Navigation'});
  });

  it('inside AppShell without isOpen: the shell’s state opens it and its close asks the shell (and tells onOpenChange)', () => {
    const setMobileNavOpen = jest.fn();
    const onOpenChange = jest.fn();
    const tree = mount(
      <AppShellContext.Provider value={shellValue(true, setMobileNavOpen)}>
        {element({onOpenChange})}
      </AppShellContext.Provider>,
    );
    expect(modal(tree)?.props.visible).toBe(true);
    press(closeButton(tree));
    expect([setMobileNavOpen.mock.calls, onOpenChange.mock.calls]).toEqual([
      [[false]],
      [[false]],
    ]);
    const controlled = jest.fn();
    const own = mount(
      <AppShellContext.Provider value={shellValue(true, controlled)}>
        {element({isOpen: false})}
      </AppShellContext.Provider>,
    );
    expect(modal(own)?.props.visible ?? false).toBe(false);
  });

  it('drawer render mode: items fill the row and a chosen destination closes the drawer', () => {
    const onOpenChange = jest.fn();
    const tree = mount(element({isOpen: true, onOpenChange}));
    expect(flattenedStyle(findByTestID(tree.root, 'dash'))).toMatchObject({
      alignSelf: 'stretch',
    });
    press(findByTestID(tree.root, 'dash'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('side: start/end are logical; auto follows the last toggle press (start without one)', () => {
    expect(
      flattenedStyle(
        findByTestID(mount(element({isOpen: true, side: 'end'})).root, 'nav'),
      ),
    ).toMatchObject({end: 0});
    expect(
      flattenedStyle(findByTestID(mount(element({isOpen: true})).root, 'nav')),
    ).toMatchObject({start: 0});
    recordTogglePress(700, 750);
    expect(
      flattenedStyle(findByTestID(mount(element({isOpen: true})).root, 'nav')),
    ).toMatchObject({end: 0});
    recordTogglePress(20, 750);
    expect(
      flattenedStyle(findByTestID(mount(element({isOpen: true})).root, 'nav')),
    ).toMatchObject({start: 0});
  });

  it('base props on the drawer panel; isHidden keeps it closed (no window); no announcement', () => {
    const tree = mount(element({isOpen: true}));
    expect(findByTestID(tree.root, 'nav').props.nativeID).toBe('nav');
    const hidden = mount(element({isOpen: true, isHidden: true}));
    expect(modal(hidden)).toBeUndefined();
    expect(flattenedStyle(findByTestID(hidden.root, 'nav'))).toMatchObject({
      display: 'none',
    });
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(element({isOpen: true}), root => [
      findByTestID(root, 'nav'),
      findByText(root, 'Dashboard'),
    ]);
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(element({isOpen: true}));
    });
    expect(bare.toJSON()).not.toBeNull();
    act(() => bare.unmount());
  });

  it('web parity: navigation rows space.s0_5 apart under space.s2 (core content padding, TopNav drawerItems gap)', () => {
    const tree = mount(element({isOpen: true}));
    const rows = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).gap === light.space.s0_5 &&
        flattenedStyle(node).paddingTop === light.space.s2,
    );
    expect(rows).toHaveLength(1);
    expect(findByText(rows[0] as ReactTestInstance, 'Dashboard')).toBeTruthy();
  });
});
