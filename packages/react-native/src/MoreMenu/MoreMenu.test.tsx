// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * MoreMenu. These tests check what the view tree sets (roles, labels, states, styles, callbacks), not what VoiceOver
 * or TalkBack read or what a device draws. The menu is drawn in place (no LayerProvider).
 */
import React from 'react';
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
import {neutralTheme} from '../theme/generated/neutralTheme';
import {tokensFor} from '../theme/internal/state';
import {MoreMenu, type MoreMenuProps} from './MoreMenu';
import {MORE_MENU_CONTRACT} from './MoreMenu.contract';
import {examples} from './MoreMenu.examples';

// The tokens a phone resolves (the iOS platform layer under Jest's default platform), not the theme's base side.
const light = tokensFor(neutralTheme, 'light', null, 390);
const mounted: ReactTestRenderer[] = [];
function track(tree: ReactTestRenderer): ReactTestRenderer {
  mounted.push(tree);
  return tree;
}
const mount = (node: React.ReactElement) => track(renderWithTheme(node));
function bareRender(node: React.ReactElement): void {
  let bare!: ReactTestRenderer;
  act(() => {
    bare = renderer.create(node);
  });
  expect(bare.toJSON()).not.toBeNull();
  act(() => bare.unmount());
}
const cleanup = () => {
  jest.restoreAllMocks();
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
};
const element = (props: Partial<MoreMenuProps> = {}) => (
  <MoreMenu
    id="more"
    items={[{label: 'Edit'}, {label: 'Delete', variant: 'destructive'}]}
    {...props}
  />
);

describe('MoreMenu', () => {
  afterEach(cleanup);

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults (label "More options", ghost, md, popover); variant/size are Button’s closed sets; xstyle web-only', () => {
    const core = MORE_MENU_CONTRACT.core;
    expect([
      core.label?.default,
      core.variant?.default,
      core.size?.default,
      core.isDisabled?.default,
      core.placement?.default,
      core.alignment?.default,
      core.presentation?.default,
    ]).toEqual([
      'More options',
      'ghost',
      'md',
      false,
      'below',
      'start',
      'auto',
    ]);
    expect(core.variant?.values).toEqual([
      'primary',
      'secondary',
      'ghost',
      'destructive',
    ]);
    expect(MORE_MENU_CONTRACT.webOnly).toEqual(['isMenuOpen', 'xstyle']);
    expect(MORE_MENU_CONTRACT.typeOverrides).toEqual(['variant', 'size']);
  });

  it('trigger: an icon-only square button named by label, its tooltip the same words (the menu word as its hint), collapsed', () => {
    const tree = mount(element());
    const trigger = findByTestID(tree.root, 'more');
    expectAccessible(trigger, {
      role: 'button',
      label: 'More options',
      state: {expanded: false},
    });
    // The menu word is the hint (the tooltip repeats the label, so it gives none).
    expect(trigger.props.accessibilityHint).toBe('Menu');
    expect(() => findByText(trigger, 'More options')).toThrow();
    const style = flattenedStyle(trigger);
    expect(style.minWidth).toBe(style.minHeight);
    expect(style).toMatchObject({
      minHeight: light.size.elementMd,
      backgroundColor: 'transparent',
    });
  });

  it('a press opens the menu of items (named by the label); a row closes it; onOpenChange reports both', () => {
    const onOpenChange = jest.fn();
    const onEdit = jest.fn();
    const tree = mount(
      element({onOpenChange, items: [{label: 'Edit', onClick: onEdit}]}),
    );
    press(findByTestID(tree.root, 'more'));
    expectAccessible(findByTestID(tree.root, 'more-menu'), {
      role: 'menu',
      label: 'More options',
    });
    press(findByText(tree.root, 'Edit'));
    expect(onEdit).toHaveBeenCalled();
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
    expect(queryByTestID(tree.root, 'more-menu')).toBeNull();
  });

  it('variant, size, icon and label reach the trigger; disabled blocks it', () => {
    const tree = mount(
      element({
        variant: 'secondary',
        size: 'lg',
        label: 'Row actions',
        icon: 'menu',
      }),
    );
    expect(flattenedStyle(findByTestID(tree.root, 'more'))).toMatchObject({
      backgroundColor: light.color.neutral,
      minHeight: light.size.elementLg,
    });
    expectAccessible(findByTestID(tree.root, 'more'), {label: 'Row actions'});
    const disabled = mount(element({isDisabled: true}));
    press(findByTestID(disabled.root, 'more'));
    expect(queryByTestID(disabled.root, 'more-menu')).toBeNull();
    expectAccessible(findByTestID(disabled.root, 'more'), {
      state: {disabled: true},
    });
  });

  it('bottom-sheet presentation shows spacious rows in a sheet', () => {
    const tree = mount(element({presentation: 'bottom-sheet'}));
    press(findByTestID(tree.root, 'more'));
    expect(findByTestID(tree.root, 'more-menu-sheet')).toBeTruthy();
    expect(findAllByRole(tree.root, 'menuitem')).toHaveLength(2);
  });

  it('base props on the trigger; isHidden hides it; no announcement', () => {
    const tree = mount(element({isHidden: true}));
    const trigger = findByTestID(tree.root, 'more');
    expect(trigger.props.nativeID).toBe('more');
    expect(flattenedStyle(trigger)).toMatchObject({display: 'none'});
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(element({variant: 'secondary'}), root => [
      findByTestID(root, 'more'),
    ]);
    bareRender(element());
  });
});
