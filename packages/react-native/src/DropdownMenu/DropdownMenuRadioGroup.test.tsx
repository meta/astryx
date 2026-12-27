// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DropdownMenuRadioGroup. These tests check what the view tree sets (roles, labels, states, styles, callbacks, focus events), not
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
import {findAllByRole, findByTestID, findByText, press} from '../../test/tree';
import {DropdownMenu} from './DropdownMenu';
import {DropdownMenuRadioGroup} from './DropdownMenuRadioGroup';
import {DROPDOWN_MENU_RADIO_GROUP_CONTRACT} from './DropdownMenuRadioGroup.contract';
import {examples} from './DropdownMenuRadioGroup.examples';
import {DropdownMenuRadioItem} from './DropdownMenuRadioItem';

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

function group(
  props: {
    value?: string;
    onChange?: (value: string) => void;
    hasCloseOnSelect?: boolean;
    isHidden?: boolean;
  } = {},
): React.ReactElement {
  return (
    <DropdownMenuRadioGroup
      id="g"
      label="Sort by"
      value={props.value ?? 'newest'}
      onChange={props.onChange ?? (() => undefined)}
      {...(props.hasCloseOnSelect !== undefined
        ? {hasCloseOnSelect: props.hasCloseOnSelect}
        : null)}
      {...(props.isHidden !== undefined ? {isHidden: props.isHidden} : null)}>
      <DropdownMenuRadioItem id="newest" value="newest" label="Newest" />
      <DropdownMenuRadioItem id="oldest" value="oldest" label="Oldest" />
    </DropdownMenuRadioGroup>
  );
}

describe('DropdownMenuRadioGroup', () => {
  // Core's look (web parity): these tests pin core's tokens; the iOS and Android looks are pinned in DropdownMenu/drawnMenu.test.tsx.
  useMenuLook('web');

  afterEach(cleanup);

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: value, onChange, label and children required; hasCloseOnSelect true by default', () => {
    const core = DROPDOWN_MENU_RADIO_GROUP_CONTRACT.core;
    expect([
      core.value?.required,
      core.onChange?.required,
      core.label?.required,
      core.children?.required,
    ]).toEqual([true, true, true, true]);
    expect(core.hasCloseOnSelect?.default).toBe(true);
  });

  it('X5 group: the root is not an element and has no label; the name is read first as its own element', () => {
    const tree = mount(inMenu(group()));
    const root = findByTestID(tree.root, 'g');
    expect(root.props.accessible).toBe(false);
    expect(root.props.accessibilityLabel).toBeUndefined();
    const name = findByText(root, 'Sort by');
    expect(name.props.accessible).toBe(true);
    expect(
      root
        .findAll(
          node =>
            typeof node.type === 'string' && node.props.accessible === true,
        )
        .map(node => node.props.accessibilityLabel ?? 'name'),
    ).toEqual(['name', 'Newest', 'Oldest']);
  });

  it('value checks the matching row; another row reports its value and closes the menu; the same row only closes', () => {
    const onChange = jest.fn();
    const onOpenChange = jest.fn();
    const tree = mount(inMenu(group({onChange}), onOpenChange));
    expectAccessible(findByTestID(tree.root, 'newest'), {
      state: {checked: true},
    });
    expectAccessible(findByTestID(tree.root, 'oldest'), {
      state: {checked: false},
    });
    press(findByTestID(tree.root, 'oldest'));
    press(findByTestID(tree.root, 'newest'));
    expect(onChange.mock.calls).toEqual([['oldest']]);
    expect(onOpenChange.mock.calls).toEqual([[false], [false]]);
  });

  it('hasCloseOnSelect={false} keeps the menu open; "" selects nothing', () => {
    const onOpenChange = jest.fn();
    const tree = mount(
      inMenu(group({hasCloseOnSelect: false, value: ''}), onOpenChange),
    );
    expect(
      findAllByRole(tree.root, 'menuitem').map(
        row => row.props.accessibilityState.checked,
      ),
    ).toEqual([false, false]);
    press(findByTestID(tree.root, 'oldest'));
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('base props on the group; isHidden hides it; astryxPart; no announcement', () => {
    const tree = mount(inMenu(group({isHidden: true})));
    const root = findByTestID(tree.root, 'g');
    expect(root.props.nativeID).toBe('g');
    expect(flattenedStyle(root)).toMatchObject({display: 'none'});
    expect(DropdownMenuRadioGroup.astryxPart).toBe('DropdownMenuRadioGroup');
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme through its rows (two themes) and renders with no provider', () => {
    expectTwoThemes(inMenu(group()), root => [findByTestID(root, 'newest')]);
    bareRender(group());
  });
});
