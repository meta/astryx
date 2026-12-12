// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DropdownMenuRadioItem. These tests check what the view tree sets (roles, labels, states, styles, callbacks, focus events), not
 * what VoiceOver or TalkBack read or what a device draws. Rows are rendered in an open DropdownMenu (drawn in place
 * without a LayerProvider) or in the doc-site MenuPreview.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {useMenuLook} from '../../test/platform';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, press} from '../../test/tree';
import {DropdownMenu} from './DropdownMenu';
import {DropdownMenuRadioGroup} from './DropdownMenuRadioGroup';
import {DropdownMenuRadioItem} from './DropdownMenuRadioItem';
import {DROPDOWN_MENU_RADIO_ITEM_CONTRACT} from './DropdownMenuRadioItem.contract';
import {examples} from './DropdownMenuRadioItem.examples';
import {MenuPreview} from './internal/MenuPreview';

const mounted: ReactTestRenderer[] = [];
function track(tree: ReactTestRenderer): ReactTestRenderer {
  mounted.push(tree);
  return tree;
}
/** An open, controlled DropdownMenu around `rows`; onOpenChange reports close requests. */
function inMenu(
  rows: React.ReactNode,
  onOpenChange: (isOpen: boolean) => void = () => undefined,
): React.ReactElement {
  return (
    <DropdownMenu
      id="m"
      button={{label: 'Actions'}}
      items={[]}
      isMenuOpen
      onOpenChange={onOpenChange}>
      {rows}
    </DropdownMenu>
  );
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

describe('DropdownMenuRadioItem', () => {
  // Core's look (web parity): these tests pin core's tokens; the iOS and Android looks are pinned in DropdownMenu/drawnMenu.test.tsx.
  useMenuLook('web');

  afterEach(cleanup);

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: value and label required; isDisabled false; ref web-only', () => {
    const core = DROPDOWN_MENU_RADIO_ITEM_CONTRACT.core;
    expect([
      core.value?.required,
      core.label?.required,
      core.isDisabled?.default,
    ]).toEqual([true, true, false]);
    expect(DROPDOWN_MENU_RADIO_ITEM_CONTRACT.webOnly).toEqual(['ref']);
  });

  it('a menu item with the checked state and a decorative RadioIndicator; named by label and description', () => {
    const tree = mount(
      inMenu(
        <DropdownMenuRadioGroup
          label="Density"
          value="compact"
          onChange={() => undefined}>
          <DropdownMenuRadioItem
            id="r"
            value="compact"
            label="Compact"
            description="Fits more rows"
            icon="viewColumns"
          />
        </DropdownMenuRadioGroup>,
      ),
    );
    expectAccessible(findByTestID(tree.root, 'r'), {
      role: 'menuitem',
      label: 'Compact, Fits more rows',
      state: {checked: true, disabled: false},
    });
  });

  it('disabled: selection blocked', () => {
    const onChange = jest.fn();
    const tree = mount(
      inMenu(
        <DropdownMenuRadioGroup label="Density" value="a" onChange={onChange}>
          <DropdownMenuRadioItem id="r" value="b" label="B" isDisabled />
        </DropdownMenuRadioGroup>,
      ),
    );
    press(findByTestID(tree.root, 'r'));
    expect(onChange).not.toHaveBeenCalled();
    expectAccessible(findByTestID(tree.root, 'r'), {state: {disabled: true}});
  });

  it('outside a group: drawn unchecked, a press does nothing', () => {
    const tree = mount(
      <MenuPreview title="Density">
        <DropdownMenuRadioItem id="r" value="a" label="A" />
      </MenuPreview>,
    );
    expectAccessible(findByTestID(tree.root, 'r'), {state: {checked: false}});
    press(findByTestID(tree.root, 'r'));
    expectAccessible(findByTestID(tree.root, 'r'), {state: {checked: false}});
  });

  it('base props on the row; isHidden hides it; astryxPart; no announcement', () => {
    const tree = mount(
      <MenuPreview title="Density">
        <DropdownMenuRadioItem id="r" value="a" label="A" isHidden />
      </MenuPreview>,
    );
    expect(flattenedStyle(findByTestID(tree.root, 'r'))).toMatchObject({
      display: 'none',
    });
    expect(DropdownMenuRadioItem.astryxPart).toBe('DropdownMenuRadioItem');
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(
      <MenuPreview title="Density">
        <DropdownMenuRadioItem id="r" value="a" label="A" />
      </MenuPreview>,
      root => [findByTestID(root, 'r')],
    );
    bareRender(<DropdownMenuRadioItem value="a" label="A" />);
  });
});
