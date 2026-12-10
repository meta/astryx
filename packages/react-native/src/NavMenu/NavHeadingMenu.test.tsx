// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * NavHeadingMenu. These tests check what the view tree sets (roles, labels, states, styles, callbacks), not what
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
import {findAllByRole, findByTestID, press} from '../../test/tree';
import {useMenuLook} from '../../test/platform';
import {finger} from '../../test/responder';
import {UIMENU_METRICS} from '../platform/drawnMenu';
import {useDropdownMenuItemStyles} from '../DropdownMenu/DropdownMenuItem.styles';
import {MenuPreview} from '../DropdownMenu/internal/MenuPreview';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {tokensFor} from '../theme/internal/state';
import {NavHeadingCloseContext} from '../internal/navHeadingClose';
import {NavHeadingMenu, type NavHeadingMenuProps} from './NavHeadingMenu';
import {NAV_HEADING_MENU_CONTRACT} from './NavHeadingMenu.contract';
import {examples} from './NavHeadingMenu.examples';
import {NavHeadingMenuItem} from './NavHeadingMenuItem';

// The tokens a phone resolves (the iOS platform layer under Jest's default platform), not the theme's base side.
const light = tokensFor(neutralTheme, 'light', null, 390);
const mounted: ReactTestRenderer[] = [];
const mount = (node: React.ReactElement) => {
  const tree = renderWithTheme(node);
  mounted.push(tree);
  return tree;
};
const element = (props: Partial<NavHeadingMenuProps> = {}) => (
  <NavHeadingMenu id="menu" {...props}>
    <NavHeadingMenuItem id="first" label="Dashboard" />
    <NavHeadingMenuItem label="Settings" />
  </NavHeadingMenu>
);

describe('NavHeadingMenu', () => {
  afterEach(() => act(() => mounted.splice(0).forEach(tree => tree.unmount())));

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: children required; size md by default (sm/md/lg); minWidth a number (type override); xstyle web-only', () => {
    const core = NAV_HEADING_MENU_CONTRACT.core;
    expect([
      core.children?.required,
      core.size?.default,
      core.size?.values,
      core.minWidth?.kind,
    ]).toEqual([true, 'md', ['sm', 'md', 'lg'], 'number']);
    expect(NAV_HEADING_MENU_CONTRACT.typeOverrides).toEqual(['minWidth']);
    expect(NAV_HEADING_MENU_CONTRACT.webOnly).toEqual(['xstyle']);
  });

  it('on its own: role menu with the rows as menu items; min width by size, minWidth overrides', () => {
    const tree = mount(element());
    const menu = findByTestID(tree.root, 'menu');
    expectAccessible(menu, {role: 'menu'});
    expect(findAllByRole(tree.root, 'menuitem')).toHaveLength(2);
    expect(flattenedStyle(menu)).toMatchObject({
      minWidth: 200,
      gap: light.space.s0_5,
    });
    expect(
      flattenedStyle(findByTestID(mount(element({size: 'sm'})).root, 'menu')),
    ).toMatchObject({minWidth: 160});
    expect(
      flattenedStyle(
        findByTestID(mount(element({size: 'lg', minWidth: 300})).root, 'menu'),
      ),
    ).toMatchObject({minWidth: 300});
  });

  it('size sets the rows’ density (minHeight) and their nav padding (core NavHeadingMenuItem sizeStyles) at that size', () => {
    let rows!: ReturnType<typeof useDropdownMenuItemStyles>;
    function Probe(): null {
      rows = useDropdownMenuItemStyles();
      return null;
    }
    renderWithTheme(<Probe />);
    const small = mount(element({size: 'sm'}));
    const large = mount(element({size: 'lg'}));
    expect(flattenedStyle(findByTestID(small.root, 'first'))).toMatchObject({
      paddingVertical: rows.nav.sm.paddingVertical,
      minHeight: light.size.elementSm,
    });
    expect(flattenedStyle(findByTestID(large.root, 'first'))).toMatchObject({
      paddingVertical: rows.nav.lg.paddingVertical,
      minHeight: light.size.elementLg,
    });
  });

  it('inside a B12 menu surface it adds no second menu role and closes through it; a heading’s close wins', () => {
    const tree = mount(<MenuPreview title="Products">{element()}</MenuPreview>);
    expect(findAllByRole(tree.root, 'menu')).toHaveLength(1);
    expect(
      findByTestID(tree.root, 'menu').props.accessibilityRole,
    ).toBeUndefined();
    const closeMenu = jest.fn();
    const headed = mount(
      <NavHeadingCloseContext.Provider value={{closeMenu}}>
        {element()}
      </NavHeadingCloseContext.Provider>,
    );
    press(findByTestID(headed.root, 'first'));
    expect(closeMenu).toHaveBeenCalledTimes(1);
  });

  it('base props on the container; isHidden hides it; no announcement', () => {
    const tree = mount(element({isHidden: true}));
    const menu = findByTestID(tree.root, 'menu');
    expect(menu.props.nativeID).toBe('menu');
    expect(flattenedStyle(menu)).toMatchObject({display: 'none'});
    expect(menu.props.accessibilityElementsHidden).toBe(true);
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(element(), root => [findByTestID(root, 'first')]);
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(element());
    });
    expect(bare.toJSON()).not.toBeNull();
    act(() => bare.unmount());
  });
});

describe('NavHeadingMenu in the iOS menu panel (UIMenu look)', () => {
  useMenuLook('ios');
  afterEach(() => act(() => mounted.splice(0).forEach(tree => tree.unmount())));

  it('the press fill is a platter inset from the panel’s sides with a concentric corner, so it clears the 30 pt corners', () => {
    const tree = mount(<MenuPreview title="Products">{element()}</MenuPreview>);
    const row = findByTestID(tree.root, 'first');
    const f = finger(row, 10, 10, 0);
    act(() => jest.advanceTimersByTime(300));
    const fill = row.find(
      node =>
        (node.type as unknown) === 'View' &&
        flattenedStyle(node).backgroundColor === light.color.overlayPressed,
    );
    expect(flattenedStyle(fill)).toMatchObject({
      position: 'absolute',
      start: light.space.s1,
      end: light.space.s1,
      borderRadius:
        UIMENU_METRICS.containerRadius - UIMENU_METRICS.containerPaddingBlock,
    });
    f.cancel();
  });
});
