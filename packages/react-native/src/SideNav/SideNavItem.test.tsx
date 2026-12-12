// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SideNavItem. These tests check what the view tree sets (roles, labels, states, styles, callbacks), not what
 * VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText, press, queryByTestID} from '../../test/tree';
import {Badge} from '../Badge/Badge';
import {Icon} from '../Icon/Icon';
import {IconButton} from '../IconButton/IconButton';
import {LinkContext} from '../internal/link';
import {Popover} from '../Popover/Popover';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {tokensFor} from '../theme/internal/state';
import {SideNav} from './SideNav';
import {SideNavItem, type SideNavItemProps} from './SideNavItem';
import {SIDE_NAV_ITEM_CONTRACT} from './SideNavItem.contract';
import {examples} from './SideNavItem.examples';

// The tokens a phone resolves (the iOS platform layer under Jest's default platform), not the theme's base side.
const light = tokensFor(neutralTheme, 'light', null, 390);
const SCRIPT_URL = ['javascript', 'alert(1)'].join(':');
const mounted: ReactTestRenderer[] = [];
const mount = (node: React.ReactElement) => {
  const tree = renderWithTheme(node);
  mounted.push(tree);
  return tree;
};
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
});
const item = (props: Partial<SideNavItemProps> = {}) => (
  <SideNavItem id="item" label="Projects" icon="funnel" {...props} />
);
const iconNames = (node: ReactTestInstance) =>
  node.findAllByType(Icon).map(icon => icon.props.icon as string);

describe('SideNavItem', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults (not selected, enabled, md); icons are shared names; collapsible is the config arm; as web-only', () => {
    const core = SIDE_NAV_ITEM_CONTRACT.core;
    expect([
      core.isSelected?.default,
      core.isDisabled?.default,
      core.size?.default,
    ]).toEqual([false, false, 'md']);
    expect([
      core.icon?.kind,
      core.selectedIcon?.kind,
      core.collapsible?.kind,
    ]).toEqual(['icon', 'icon', 'record']);
    expect(SIDE_NAV_ITEM_CONTRACT.webOnly).toEqual(['as']);
    expect(SIDE_NAV_ITEM_CONTRACT.typeOverrides).toEqual(['collapsible']);
    expect(SideNavItem.astryxPart).toBe('SideNavItem');
  });

  it('href: a link; onClick runs first, then the destination opens; a rejected href alone is inert text', () => {
    const order: string[] = [];
    const openURL = (href: string) => {
      order.push(`open ${href}`);
    };
    const tree = mount(
      <LinkContext.Provider value={{openURL}}>
        {item({
          href: 'https://example.com/p',
          onClick: () => order.push('click'),
        })}
      </LinkContext.Provider>,
    );
    expectAccessible(findByTestID(tree.root, 'item'), {
      role: 'link',
      label: 'Projects',
      state: {selected: false},
    });
    press(findByTestID(tree.root, 'item'));
    expect(order).toEqual(['click', 'open https://example.com/p']);
    const rejected = mount(item({href: SCRIPT_URL}));
    expectAccessible(findByTestID(rejected.root, 'item'), {role: 'text'});
  });

  it('onClick only: a button', () => {
    const onClick = jest.fn();
    const tree = mount(item({onClick}));
    expectAccessible(findByTestID(tree.root, 'item'), {role: 'button'});
    press(findByTestID(tree.root, 'item'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('selected: the selected state, core’s neutral fill and medium words (web parity), and the selected icon', () => {
    const tree = mount(item({isSelected: true, selectedIcon: 'checkDouble'}));
    const row = findByTestID(tree.root, 'item');
    expectAccessible(row, {state: {selected: true}});
    expect(flattenedStyle(row).backgroundColor).toBe(light.color.neutral);
    expect(flattenedStyle(findByText(row, 'Projects'))).toMatchObject({
      color: light.color.textPrimary,
      fontWeight: String(light.font.weight.medium),
    });
    expect(iconNames(row)).toEqual(['checkDouble']);
    const rest = mount(item({selectedIcon: 'checkDouble'}));
    expect(iconNames(findByTestID(rest.root, 'item'))).toEqual(['funnel']);
    // Web parity: core NavItem words are primary at rest, normal weight, label type.
    expect(flattenedStyle(findByText(rest.root, 'Projects'))).toMatchObject({
      color: light.color.textPrimary,
      fontWeight: String(light.font.weight.normal),
    });
  });

  it('disabled: no press, the disabled state and colour, no opacity', () => {
    const onClick = jest.fn();
    const tree = mount(item({isDisabled: true, onClick}));
    const row = findByTestID(tree.root, 'item');
    press(row);
    expect(onClick).not.toHaveBeenCalled();
    expectAccessible(row, {state: {disabled: true}});
    expect(flattenedStyle(findByText(row, 'Projects')).color).toBe(
      light.color.textDisabled,
    );
    expect(flattenedStyle(row).opacity).toBeUndefined();
  });

  it('a collapsible group that leads nowhere: the row toggles (expanded state); collapsed children stay mounted but hidden', () => {
    const tree = mount(
      item({
        collapsible: {},
        children: (
          <SideNavItem id="child" label="Astryx" onClick={() => undefined} />
        ),
      }),
    );
    const row = findByTestID(tree.root, 'item');
    expectAccessible(row, {role: 'button', state: {expanded: true}});
    expect(flattenedStyle(findByTestID(tree.root, 'child'))).toMatchObject({
      paddingStart: light.space.s6,
    });
    press(row);
    expectAccessible(findByTestID(tree.root, 'item'), {
      state: {expanded: false},
    });
    const group = findByTestID(tree.root, 'item-children');
    expect(flattenedStyle(group).display).toBe('none');
    expect(group.props.accessibilityElementsHidden).toBe(true);
    expect(findByTestID(tree.root, 'child')).toBeTruthy();
  });

  it('controlled group: requests go to onCollapsedChange and the owner’s value stays', () => {
    const onCollapsedChange = jest.fn();
    const tree = mount(
      item({
        collapsible: {isCollapsed: false, onCollapsedChange},
        children: <SideNavItem label="Astryx" />,
      }),
    );
    press(findByTestID(tree.root, 'item'));
    expect(onCollapsedChange).toHaveBeenCalledWith(true);
    expectAccessible(findByTestID(tree.root, 'item'), {
      state: {expanded: true},
    });
  });

  it('a group whose row navigates gets a separate chevron toggle', () => {
    const onClick = jest.fn();
    const tree = mount(
      item({
        onClick,
        collapsible: {defaultIsCollapsed: true},
        children: <SideNavItem label="Astryx" />,
      }),
    );
    const toggle = findByTestID(tree.root, 'item-toggle');
    expectAccessible(toggle, {
      role: 'button',
      label: 'Projects',
      state: {expanded: false},
    });
    press(toggle);
    expectAccessible(findByTestID(tree.root, 'item-toggle'), {
      state: {expanded: true},
    });
    expect(onClick).not.toHaveBeenCalled();
    press(findByTestID(tree.root, 'item'));
    expect(onClick).toHaveBeenCalled();
  });

  it('end content and actions follow the label; actions take the row’s control size', () => {
    const tree = mount(
      item({
        endContent: <Badge label="3" />,
        actions: (
          <IconButton
            id="act"
            label="Options"
            icon="moreHorizontal"
            variant="ghost"
          />
        ),
      }),
    );
    expect(findByText(tree.root, '3')).toBeTruthy();
    expect(flattenedStyle(findByTestID(tree.root, 'act')).minHeight).toBe(
      light.size.elementSm,
    );
  });

  it('collapsed rail: icon only, named by the label (no long-press tooltip on an item that acts, rules.md R3/R9); no icon → first letter; actions hidden', () => {
    const tree = mount(
      <SideNav collapsible={{isCollapsed: true}}>
        <SideNavItem
          id="a"
          label="Dashboard"
          icon="viewColumns"
          actions={
            <IconButton id="act" label="Options" icon="moreHorizontal" />
          }
        />
        <SideNavItem id="b" label="Billing" />
      </SideNav>,
    );
    const a = findByTestID(tree.root, 'a');
    expectAccessible(a, {label: 'Dashboard'});
    expect(() => findByText(a, 'Dashboard')).toThrow();
    expect(
      tree.root.findAll(
        node =>
          node.props.testID === 'a' &&
          typeof node.props.onLongPress === 'function',
      ),
    ).toHaveLength(0);
    expect(queryByTestID(tree.root, 'act')).toBeNull();
    expect(findByText(findByTestID(tree.root, 'b'), 'B')).toBeTruthy();
  });

  it('collapsed rail: nested items open in a flyout named by the item; navigating closes it', () => {
    const onClick = jest.fn();
    const tree = mount(
      <SideNav collapsible={{isCollapsed: true}}>
        <SideNavItem id="p" label="Projects" icon="funnel">
          <SideNavItem id="child" label="Astryx" onClick={onClick} />
        </SideNavItem>
      </SideNav>,
    );
    expect(queryByTestID(tree.root, 'child')).toBeNull();
    const popover = tree.root.findByType(Popover);
    expect(popover.props.label).toBe('Projects');
    act(() => (popover.props.onOpenChange as (open: boolean) => void)(true));
    expectAccessible(findByTestID(tree.root, 'p'), {state: {expanded: true}});
    const child = findByTestID(tree.root, 'child');
    expect(findByText(child, 'Astryx')).toBeTruthy();
    press(child);
    expect(onClick).toHaveBeenCalled();
    expect(tree.root.findByType(Popover).props.isOpen).toBe(false);
  });

  it('size: sm/md/lg row heights', () => {
    for (const size of ['sm', 'md', 'lg'] as const) {
      const tree = mount(item({size, id: `s-${size}`}));
      const key =
        size === 'sm' ? 'elementSm' : size === 'md' ? 'elementMd' : 'elementLg';
      expect(
        flattenedStyle(findByTestID(tree.root, `s-${size}`)).minHeight,
      ).toBe(light.size[key]);
    }
  });

  it('base props on the row; isHidden hides it; no announcement', () => {
    const tree = mount(item({isHidden: true}));
    const row = findByTestID(tree.root, 'item');
    expect(row.props.nativeID).toBe('item');
    expect(flattenedStyle(row)).toMatchObject({display: 'none'});
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(item({isSelected: true}), root => [
      findByTestID(root, 'item'),
      findByText(root, 'Projects'),
    ]);
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(item());
    });
    expect(bare.toJSON()).not.toBeNull();
    act(() => bare.unmount());
  });
});
