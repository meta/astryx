// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TabMenu. These tests check what the view tree sets (roles, labels, states, styles, callbacks), not what VoiceOver
 * or TalkBack read or what a device draws. The menu is drawn in place (no LayerProvider).
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {selectingPlatform} from '../../test/platform';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findAllByRole, findByTestID, findByText, press} from '../../test/tree';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {Tab} from './Tab';
import {TabList} from './TabList';
import {TabMenu, type TabMenuProps} from './TabMenu';
import {TAB_MENU_CONTRACT} from './TabMenu.contract';
import {examples} from './TabMenu.examples';
import {capsuleGeometry} from '../../test/capsule';
import {TAB_INDICATOR_HEIGHT} from './TabList.styles';
// The test renderer has no native animation driver (nativeAnimations.test.tsx checks the library asks for it).
jest.mock('../internal/nativeDriver', () => ({USE_NATIVE_DRIVER: false}));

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

const OPTIONS = [
  {value: 'settings', label: 'Settings'},
  {value: 'billing', label: 'Billing'},
];
function strip(
  value: string,
  onChange: (value: string) => void = jest.fn(),
  props: Partial<TabMenuProps> = {},
) {
  return (
    <TabList id="list" value={value} onChange={onChange}>
      <Tab id="overview" value="overview" label="Overview" />
      <TabMenu id="more" label="More" options={OPTIONS} {...props} />
    </TabList>
  );
}
function layout(node: ReactTestInstance, x: number, width: number): void {
  act(() => {
    (node.props.onLayout as (event: unknown) => void)({
      nativeEvent: {layout: {x, y: 0, width, height: 44}},
    });
  });
}

describe('TabMenu', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: label and options required; no web-only props', () => {
    expect(TAB_MENU_CONTRACT.core.label?.required).toBe(true);
    expect(TAB_MENU_CONTRACT.core.options?.required).toBe(true);
    expect(TAB_MENU_CONTRACT.webOnly).toEqual([]);
    expect(TabMenu.astryxPart).toBe('TabMenu');
  });

  it('idle: shows its own label with a chevron; a collapsed, unselected button', () => {
    const tree = mount(strip('overview'));
    const trigger = findByTestID(tree.root, 'more');
    expect(findByText(trigger, 'More')).toBeTruthy();
    expectAccessible(trigger, {
      role: 'button',
      label: 'More',
      state: {expanded: false, selected: false},
    });
    expect(flattenedStyle(findByText(trigger, 'More')).color).toBe(
      light.color.textSecondary,
    );
  });

  it('its place in the strip: in the value ("2 of 2") on both platforms', () => {
    selectingPlatform('android', () => {
      const tree = mount(strip('overview'));
      expectAccessible(findByTestID(tree.root, 'more'), {
        role: 'button',
        state: {expanded: false},
        value: {text: '2 of 2'},
      });
    });
    selectingPlatform('ios', () => {
      const tree = mount(strip('overview'));
      expect(
        findByTestID(tree.root, 'more').props.accessibilityValue?.text,
      ).toBe('2 of 2');
    });
  });

  it('an option selected: shows its label, reads as selected, and the underline sits under the trigger', () => {
    const tree = mount(strip('billing'));
    const trigger = findByTestID(tree.root, 'more');
    expect(findByText(trigger, 'Billing')).toBeTruthy();
    expectAccessible(trigger, {
      label: 'Billing, More',
      state: {selected: true},
    });
    expect(flattenedStyle(findByText(trigger, 'Billing')).color).toBe(
      light.color.textPrimary,
    );
    layout(findByTestID(tree.root, 'more-anchor'), 90, 70);
    expect(
      capsuleGeometry(
        findByTestID(tree.root, 'list-indicator'),
        TAB_INDICATOR_HEIGHT,
      ).length,
    ).toBe(70);
  });

  it('a press opens a menu named by the label with one radio row per option; choosing reports and closes', () => {
    const onChange = jest.fn();
    const tree = mount(strip('overview', onChange));
    press(findByTestID(tree.root, 'more'));
    expectAccessible(findByTestID(tree.root, 'more'), {
      state: {expanded: true},
    });
    const rows = findAllByRole(tree.root, 'menuitem');
    expect(rows.map(row => row.props.accessibilityState?.checked)).toEqual([
      false,
      false,
    ]);
    press(findByText(tree.root, 'Billing'));
    expect(onChange).toHaveBeenCalledWith('billing');
    expectAccessible(findByTestID(tree.root, 'more'), {
      state: {expanded: false},
    });
  });

  it('the selected option is the checked row', () => {
    const tree = mount(strip('settings'));
    press(findByTestID(tree.root, 'more'));
    expect(
      findAllByRole(tree.root, 'menuitem').map(
        row => row.props.accessibilityState?.checked,
      ),
    ).toEqual([true, false]);
  });

  it('base props on the trigger; isHidden hides it and keeps it closed; no announcement', () => {
    const tree = mount(strip('overview', jest.fn(), {isHidden: true}));
    const trigger = findByTestID(tree.root, 'more');
    expect(trigger.props.nativeID).toBe('more');
    expect(flattenedStyle(trigger)).toMatchObject({display: 'none'});
    press(trigger);
    expect(findAllByRole(tree.root, 'menuitem')).toHaveLength(0);
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(strip('billing'), root => [
      findByTestID(root, 'more'),
      findByText(findByTestID(root, 'more'), 'Billing'),
    ]);
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(strip('overview'));
    });
    expect(bare.toJSON()).not.toBeNull();
    act(() => bare.unmount());
  });
});
