// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * MobileNavToggle. These tests check what the view tree sets (roles, labels, states, styles, callbacks), not what
 * VoiceOver or TalkBack read or what a device draws. AppShell's state is given through its context directly.
 */
import React from 'react';
import type {ReactTestInstance} from 'react-test-renderer';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText, queryByTestID} from '../../test/tree';
import {
  AppShellContext,
  type AppShellContextValue,
} from '../AppShell/internal/context';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {tokensFor} from '../theme/internal/state';
import {Text} from '../Text/Text';
import {resetToggleOrigin, sideFromLastToggle} from './internal/toggleOrigin';
import {MobileNavToggle, type MobileNavToggleProps} from './MobileNavToggle';
import {MOBILE_NAV_TOGGLE_CONTRACT} from './MobileNavToggle.contract';
import {examples} from './MobileNavToggle.examples';

// The tokens a phone resolves (the iOS platform layer under Jest's default platform), not the theme's base side.
const light = tokensFor(neutralTheme, 'light', null, 390);
const mounted: ReactTestRenderer[] = [];
const mount = (node: React.ReactElement) => {
  const tree = renderWithTheme(node);
  mounted.push(tree);
  return tree;
};
const shell = (
  overrides: Partial<AppShellContextValue> = {},
): AppShellContextValue => ({
  isMobile: true,
  hasMobileNav: true,
  isMobileNavOpen: false,
  setMobileNavOpen: jest.fn(),
  ...overrides,
});
function pressAt(node: ReactTestInstance, pageX: number): void {
  let owner: ReactTestInstance | null = node;
  while (owner && typeof owner.props.onPress !== 'function') {
    owner = owner.parent;
  }
  act(() => owner?.props.onPress({nativeEvent: {pageX}}));
}
const element = (
  value: AppShellContextValue | null,
  props: Partial<MobileNavToggleProps> = {},
) => (
  <AppShellContext.Provider value={value}>
    <MobileNavToggle id="toggle" {...props} />
  </AppShellContext.Provider>
);

describe('MobileNavToggle', () => {
  afterEach(() => {
    resetToggleOrigin();
    act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: label "Open navigation" by default; children a content slot; no open props', () => {
    const core = MOBILE_NAV_TOGGLE_CONTRACT.core;
    expect(core.label?.default).toBe('Open navigation');
    expect(Object.keys(core)).toEqual(['children', 'label']);
  });

  it('draws nothing outside AppShell, above the breakpoint, or without a drawer', () => {
    expect(queryByTestID(mount(element(null)).root, 'toggle')).toBeNull();
    expect(
      queryByTestID(mount(element(shell({isMobile: false}))).root, 'toggle'),
    ).toBeNull();
    expect(
      queryByTestID(
        mount(element(shell({hasMobileNav: false}))).root,
        'toggle',
      ),
    ).toBeNull();
  });

  it('an icon-only ghost button named by label with the drawer’s expanded state; a press toggles it and records its side', () => {
    const setMobileNavOpen = jest.fn();
    const tree = mount(element(shell({setMobileNavOpen})));
    const toggle = findByTestID(tree.root, 'toggle');
    expectAccessible(toggle, {
      role: 'button',
      label: 'Open navigation',
      state: {expanded: false},
    });
    expect(flattenedStyle(toggle)).toMatchObject({
      minHeight: light.size.elementMd,
      minWidth: light.size.elementMd,
      backgroundColor: 'transparent',
    });
    pressAt(toggle, 700);
    expect(setMobileNavOpen).toHaveBeenCalledWith(true);
    expect(sideFromLastToggle(false)).toBe('end');
    const open = jest.fn();
    const opened = mount(
      element(shell({isMobileNavOpen: true, setMobileNavOpen: open}), {
        label: 'Menu',
      }),
    );
    expectAccessible(findByTestID(opened.root, 'toggle'), {
      label: 'Menu',
      state: {expanded: true},
    });
    pressAt(findByTestID(opened.root, 'toggle'), 10);
    expect(open).toHaveBeenCalledWith(false);
  });

  it('custom children replace the icon and stay out of the name', () => {
    const tree = mount(element(shell(), {children: <Text>Menu words</Text>}));
    expect(findByText(tree.root, 'Menu words')).toBeTruthy();
    expectAccessible(findByTestID(tree.root, 'toggle'), {
      label: 'Open navigation',
    });
  });

  it('base props on the button; isHidden hides it; no announcement', () => {
    const tree = mount(element(shell(), {isHidden: true}));
    const toggle = findByTestID(tree.root, 'toggle');
    expect(toggle.props.nativeID).toBe('toggle');
    expect(flattenedStyle(toggle)).toMatchObject({display: 'none'});
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider (nothing drawn)', () => {
    expectTwoThemes(element(shell(), {children: <Text>Menu</Text>}), root => [
      findByText(root, 'Menu'),
    ]);
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(<MobileNavToggle />);
    });
    expect(bare.toJSON()).toBeNull();
    act(() => bare.unmount());
  });
});
