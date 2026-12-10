// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TopNavItem. These tests check what the view tree sets (roles, labels, states, styles, callbacks), not what VoiceOver
 * or TalkBack read or what a device draws.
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
import {Text} from '../Text/Text';
import {NavRenderModeContext} from './internal/context';
import {TopNavItem, type TopNavItemProps} from './TopNavItem';
import {TOP_NAV_ITEM_CONTRACT} from './TopNavItem.contract';
import {examples} from './TopNavItem.examples';

const light = neutralTheme.light;
const mounted: ReactTestRenderer[] = [];
const mount = (node: React.ReactElement) => {
  const tree = renderWithTheme(node);
  mounted.push(tree);
  return tree;
};
const element = (props: Partial<TopNavItemProps> = {}) => (
  <TopNavItem
    id="item"
    label="Projects"
    href="https://example.com/projects"
    {...props}
  />
);
const withOpener = (
  openURL: (href: string) => void,
  node: React.ReactElement,
) => <LinkContext.Provider value={{openURL}}>{node}</LinkContext.Provider>;

describe('TopNavItem', () => {
  afterEach(() => act(() => mounted.splice(0).forEach(tree => tree.unmount())));

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: label required; isSelected/isDisabled/isIconOnly default false; icon is the icon slot; as web-only', () => {
    const core = TOP_NAV_ITEM_CONTRACT.core;
    expect(core.label?.required).toBe(true);
    expect([
      core.isSelected?.default,
      core.isDisabled?.default,
      core.isIconOnly?.default,
    ]).toEqual([false, false, false]);
    expect(core.icon?.kind).toBe('icon');
    expect(TOP_NAV_ITEM_CONTRACT.webOnly).toEqual(['as']);
  });

  it('a link named by its label, its words in secondary medium text; selected adds the state, core’s neutral fill and primary words (web parity)', () => {
    const tree = mount(element());
    const item = findByTestID(tree.root, 'item');
    expectAccessible(item, {
      role: 'link',
      label: 'Projects',
      state: {selected: false, disabled: false},
    });
    expect(flattenedStyle(findByText(tree.root, 'Projects'))).toMatchObject({
      color: light.color.textSecondary,
      fontWeight: String(light.font.weight.medium),
    });
    expect(flattenedStyle(item)).toMatchObject({
      paddingVertical: light.space.s1_5,
      paddingHorizontal: light.space.s3,
      gap: light.space.s2,
    });
    const selected = mount(element({isSelected: true}));
    expectAccessible(findByTestID(selected.root, 'item'), {
      state: {selected: true},
    });
    expect(flattenedStyle(findByTestID(selected.root, 'item'))).toMatchObject({
      backgroundColor: light.color.neutral,
    });
    expect(flattenedStyle(findByText(selected.root, 'Projects'))).toMatchObject(
      {color: light.color.textPrimary},
    );
  });

  it('a press opens the href through the app opener; a rejected href is no link and opens nothing', () => {
    const openURL = jest.fn();
    const tree = mount(withOpener(openURL, element()));
    press(findByTestID(tree.root, 'item'));
    expect(openURL.mock.calls).toEqual([['https://example.com/projects']]);
    const rejected = mount(
      withOpener(
        openURL,
        element({href: ['javascript', 'alert(1)'].join(':')}),
      ),
    );
    expectAccessible(findByTestID(rejected.root, 'item'), {role: 'text'});
    press(findByTestID(rejected.root, 'item'));
    expect(openURL).toHaveBeenCalledTimes(1);
  });

  it('disabled: no navigation, disabled state, disabled words (no opacity)', () => {
    const openURL = jest.fn();
    const tree = mount(withOpener(openURL, element({isDisabled: true})));
    const item = findByTestID(tree.root, 'item');
    press(item);
    expect(openURL).not.toHaveBeenCalled();
    expectAccessible(item, {state: {disabled: true}});
    expect(flattenedStyle(findByText(tree.root, 'Projects'))).toMatchObject({
      color: light.color.textDisabled,
    });
    expect(flattenedStyle(item).opacity).toBeUndefined();
  });

  it('icon-only: named by label with no words; needs an icon; custom children replace the words', () => {
    const tree = mount(
      element({isIconOnly: true, icon: 'search', label: 'Search'}),
    );
    expectAccessible(findByTestID(tree.root, 'item'), {label: 'Search'});
    expect(() => findByText(tree.root, 'Search')).toThrow();
    expect(flattenedStyle(findByTestID(tree.root, 'item'))).toMatchObject({
      paddingHorizontal: light.space.s2,
    });
    const noIcon = mount(element({isIconOnly: true}));
    expect(findByText(noIcon.root, 'Projects')).toBeTruthy();
    const custom = mount(element({children: <Text>Custom</Text>}));
    expect(findByText(custom.root, 'Custom')).toBeTruthy();
    expectAccessible(findByTestID(custom.root, 'item'), {label: 'Projects'});
  });

  it('inside MobileNav’s drawer it fills the row and a choice closes the drawer', () => {
    const closeNav = jest.fn();
    const tree = mount(
      withOpener(
        jest.fn(),
        <NavRenderModeContext.Provider value={{mode: 'drawer', closeNav}}>
          {element()}
        </NavRenderModeContext.Provider>,
      ),
    );
    expect(flattenedStyle(findByTestID(tree.root, 'item'))).toMatchObject({
      alignSelf: 'stretch',
    });
    press(findByTestID(tree.root, 'item'));
    expect(closeNav).toHaveBeenCalledTimes(1);
  });

  it('base props on the item; isHidden hides it; no announcement', () => {
    const tree = mount(element({isHidden: true}));
    const item = findByTestID(tree.root, 'item');
    expect(item.props.nativeID).toBe('item');
    expect(flattenedStyle(item)).toMatchObject({display: 'none'});
    expect(item.props.accessibilityElementsHidden).toBe(true);
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(element({isSelected: true}), root => [
      findByTestID(root, 'item'),
      findByText(root, 'Projects'),
    ]);
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(element());
    });
    expect(bare.toJSON()).not.toBeNull();
    act(() => bare.unmount());
  });
});
