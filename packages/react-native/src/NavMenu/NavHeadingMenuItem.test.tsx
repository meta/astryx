// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * NavHeadingMenuItem. These tests check what the view tree sets (roles, labels, states, styles, callbacks), not what
 * VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText, press} from '../../test/tree';
import {LinkContext} from '../internal/link';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {NavHeadingCloseContext} from '../internal/navHeadingClose';
import {NavHeadingMenu} from './NavHeadingMenu';
import {
  NavHeadingMenuItem,
  type NavHeadingMenuItemProps,
} from './NavHeadingMenuItem';
import {NAV_HEADING_MENU_ITEM_CONTRACT} from './NavHeadingMenuItem.contract';
import {examples} from './NavHeadingMenuItem.examples';

const light = neutralTheme.light;
const mounted: ReactTestRenderer[] = [];
const mount = (node: React.ReactElement) => {
  const tree = renderWithTheme(node);
  mounted.push(tree);
  return tree;
};
function element(
  props: Partial<NavHeadingMenuItemProps> = {},
  closeMenu = jest.fn(),
  openURL = jest.fn(),
): React.ReactElement {
  return (
    <LinkContext.Provider value={{openURL}}>
      <NavHeadingCloseContext.Provider value={{closeMenu}}>
        <NavHeadingMenu>
          <NavHeadingMenuItem id="row" label="Docs" {...props} />
        </NavHeadingMenu>
      </NavHeadingCloseContext.Provider>
    </LinkContext.Provider>
  );
}

describe('NavHeadingMenuItem', () => {
  afterEach(() => act(() => mounted.splice(0).forEach(tree => tree.unmount())));

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('hand-written contract: label required words; isDisabled false by default; icon slot; web styling inputs left out', () => {
    const core = NAV_HEADING_MENU_ITEM_CONTRACT.core;
    expect([
      core.label?.required,
      core.label?.kind,
      core.isDisabled?.default,
      core.icon?.kind,
    ]).toEqual([true, 'string', false, 'icon']);
    expect(NAV_HEADING_MENU_ITEM_CONTRACT.webOnly).toEqual([
      'xstyle',
      'className',
      'style',
      'ref',
    ]);
  });

  it('a menu item named by label + description, primary words, decorative icon', () => {
    const tree = mount(element({description: 'Guides', icon: 'info'}));
    expectAccessible(findByTestID(tree.root, 'row'), {
      role: 'menuitem',
      label: 'Docs, Guides',
      state: {disabled: false},
    });
    expect(flattenedStyle(findByText(tree.root, 'Docs'))).toMatchObject({
      color: light.color.textPrimary,
    });
  });

  it('row (web parity): core NavHeadingMenuItem padding per size, a space.s2 gap, radius.element', () => {
    const sizes = {
      sm: [light.space.s1, light.space.s2],
      md: [light.space.s2, light.space.s2],
      lg: [light.space.s3, light.space.s3],
    } as const;
    for (const [size, [block, inline]] of Object.entries(sizes)) {
      const tree = mount(
        <NavHeadingMenu size={size as keyof typeof sizes}>
          <NavHeadingMenuItem id="row" label="Docs" />
        </NavHeadingMenu>,
      );
      expect(flattenedStyle(findByTestID(tree.root, 'row'))).toMatchObject({
        paddingVertical: block,
        paddingHorizontal: inline,
        gap: light.space.s2,
        borderRadius: light.radius.element,
      });
    }
  });

  it('a press runs onClick, opens an accepted href and closes the heading’s menu; a rejected href opens nothing', () => {
    const onClick = jest.fn();
    const closeMenu = jest.fn();
    const openURL = jest.fn();
    const tree = mount(
      element({onClick, href: 'https://example.com/docs'}, closeMenu, openURL),
    );
    press(findByTestID(tree.root, 'row'));
    expect([
      onClick.mock.calls.length,
      openURL.mock.calls,
      closeMenu.mock.calls.length,
    ]).toEqual([1, [['https://example.com/docs']], 1]);
    const rejectedOpen = jest.fn();
    const rejected = mount(
      element(
        {href: ['javascript', 'alert(1)'].join(':')},
        jest.fn(),
        rejectedOpen,
      ),
    );
    press(findByTestID(rejected.root, 'row'));
    expect(rejectedOpen).not.toHaveBeenCalled();
  });

  it('disabled: no onClick, no navigation, no close; disabled state and words (no opacity)', () => {
    const onClick = jest.fn();
    const closeMenu = jest.fn();
    const openURL = jest.fn();
    const tree = mount(
      element(
        {onClick, href: 'https://example.com', isDisabled: true},
        closeMenu,
        openURL,
      ),
    );
    const row = findByTestID(tree.root, 'row');
    press(row);
    expect([
      onClick.mock.calls.length,
      openURL.mock.calls.length,
      closeMenu.mock.calls.length,
    ]).toEqual([0, 0, 0]);
    expectAccessible(row, {state: {disabled: true}});
    expect(flattenedStyle(findByText(tree.root, 'Docs'))).toMatchObject({
      color: light.color.textDisabled,
    });
    expect(flattenedStyle(row).opacity).toBeUndefined();
  });

  it('base props on the row; isHidden hides it; no announcement', () => {
    const tree = mount(element({isHidden: true}));
    const row = findByTestID(tree.root, 'row');
    expect(row.props.nativeID).toBe('row');
    expect(flattenedStyle(row)).toMatchObject({display: 'none'});
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(element(), root => [findByText(root, 'Docs')]);
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(<NavHeadingMenuItem label="Alone" />);
    });
    expect(bare.toJSON()).not.toBeNull();
    act(() => bare.unmount());
  });
});
