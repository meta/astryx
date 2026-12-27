// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DropdownMenuCheckboxItem. These tests check what the view tree sets (roles, labels, states, styles, callbacks, focus events), not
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
import {neutralTheme} from '../theme/generated/neutralTheme';
import {DropdownMenu} from './DropdownMenu';
import {DropdownMenuCheckboxItem} from './DropdownMenuCheckboxItem';
import {DROPDOWN_MENU_CHECKBOX_ITEM_CONTRACT} from './DropdownMenuCheckboxItem.contract';
import {examples} from './DropdownMenuCheckboxItem.examples';

const light = neutralTheme.light;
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

describe('DropdownMenuCheckboxItem', () => {
  // Core's look (web parity): these tests pin core's tokens; the iOS and Android looks are pinned in DropdownMenu/drawnMenu.test.tsx.
  useMenuLook('web');

  afterEach(cleanup);

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: isDisabled false, hasCloseOnSelect false by default; ref is web-only', () => {
    const core = DROPDOWN_MENU_CHECKBOX_ITEM_CONTRACT.core;
    expect([core.isDisabled?.default, core.hasCloseOnSelect?.default]).toEqual([
      false,
      false,
    ]);
    expect(DROPDOWN_MENU_CHECKBOX_ITEM_CONTRACT.webOnly).toEqual(['ref']);
  });

  it('a menu item with the checked state; a press reports the next state and keeps the menu open', () => {
    const onChange = jest.fn();
    const onOpenChange = jest.fn();
    const tree = mount(
      inMenu(
        <DropdownMenuCheckboxItem
          id="c"
          label="Grid lines"
          value={false}
          onChange={onChange}
        />,
        onOpenChange,
      ),
    );
    expectAccessible(findByTestID(tree.root, 'c'), {
      role: 'menuitem',
      label: 'Grid lines',
      state: {checked: false},
    });
    press(findByTestID(tree.root, 'c'));
    expect(onChange).toHaveBeenCalledWith(true);
    expect(onOpenChange).not.toHaveBeenCalled();
    const on = mount(
      inMenu(
        <DropdownMenuCheckboxItem
          id="d"
          label="Grid lines"
          value
          onChange={onChange}
          hasCloseOnSelect
        />,
        onOpenChange,
      ),
    );
    expectAccessible(findByTestID(on.root, 'd'), {state: {checked: true}});
    press(findByTestID(on.root, 'd'));
    expect(onChange).toHaveBeenLastCalledWith(false);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('draws B06 CheckboxIndicator: accent fill when checked, decorative', () => {
    const tree = mount(
      inMenu(
        <DropdownMenuCheckboxItem
          id="c"
          label="Grid"
          value
          onChange={() => undefined}
        />,
      ),
    );
    const row = findByTestID(tree.root, 'c');
    const filled = row.findAll(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).backgroundColor === light.color.accent,
    );
    expect(filled.length).toBeGreaterThan(0);
  });

  it("row: Item's balanced block padding (space.s2) at the md menu size, as core (web parity)", () => {
    const tree = mount(
      inMenu(
        <DropdownMenuCheckboxItem
          id="c"
          label="Bold"
          value={false}
          onChange={() => undefined}
        />,
      ),
    );
    expect(flattenedStyle(findByTestID(tree.root, 'c'))).toMatchObject({
      paddingVertical: light.space.s2,
      paddingHorizontal: light.space.s2,
    });
  });

  it('disabled: no change, disabled state', () => {
    const onChange = jest.fn();
    const tree = mount(
      inMenu(
        <DropdownMenuCheckboxItem
          id="c"
          label="Grid"
          value={false}
          onChange={onChange}
          isDisabled
        />,
      ),
    );
    press(findByTestID(tree.root, 'c'));
    expect(onChange).not.toHaveBeenCalled();
    expectAccessible(findByTestID(tree.root, 'c'), {
      state: {disabled: true, checked: false},
    });
  });

  it('base props on the row; isHidden hides it; astryxPart', () => {
    const tree = mount(
      inMenu(
        <DropdownMenuCheckboxItem
          id="c"
          label="Grid"
          value
          onChange={() => undefined}
          isHidden
        />,
      ),
    );
    expect(flattenedStyle(findByTestID(tree.root, 'c'))).toMatchObject({
      display: 'none',
    });
    expect(findByTestID(tree.root, 'c').props.nativeID).toBe('c');
    expect(DropdownMenuCheckboxItem.astryxPart).toBe(
      'DropdownMenuCheckboxItem',
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(
      inMenu(
        <DropdownMenuCheckboxItem
          id="c"
          label="Grid"
          value
          onChange={() => undefined}
        />,
      ),
      root => [findByTestID(root, 'c')],
    );
    bareRender(
      <DropdownMenuCheckboxItem
        label="Grid"
        value
        onChange={() => undefined}
      />,
    );
  });
});
