// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DropdownMenu and MoreMenu `title` (library addition): the menu's visible title, a byline above
 * its rows. With a system menu host it is the system menu's title (`SystemMenuDescription.heading`, which the platform
 * package draws as UIMenu's `title`); drawn (Android, no host, a bottom sheet) it is a heading line above the rows. A
 * fake host stands in for the native one: render-model facts, not what UIKit draws.
 */
import React from 'react';
import {View} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {findByTestID, press, queryByTestID} from '../../test/tree';
import {MoreMenu} from '../MoreMenu/MoreMenu';
import {
  SystemMenuProvider,
  type SystemMenuHost,
  type SystemMenuProps,
} from '../platform/systemMenu';
import {DropdownMenu} from './DropdownMenu';
import type {DropdownMenuOption} from './DropdownMenu.contract';

const host = {props: null as SystemMenuProps | null};
function FakeSystemMenu(props: SystemMenuProps): React.JSX.Element {
  host.props = props;
  return <View testID="fake-system-menu">{props.children}</View>;
}
const FAKE: SystemMenuHost = {
  isAvailable: () => true,
  version: () => null,
  component: FakeSystemMenu,
};
const ITEMS: readonly DropdownMenuOption[] = [
  {label: 'Details'},
  {label: 'Versions'},
  {type: 'divider'},
  {label: 'Copy link'},
];
const BYLINE = 'Alex Kim · edited 2 h ago · v12';

const mounted: ReactTestRenderer[] = [];
function render(
  node: React.ReactElement,
  withHost: boolean,
): ReactTestRenderer {
  const tree = renderWithTheme(
    withHost ? (
      <SystemMenuProvider host={FAKE}>{node}</SystemMenuProvider>
    ) : (
      node
    ),
  );
  mounted.push(tree);
  return tree;
}
beforeEach(() => {
  host.props = null;
});
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
});

const words = (node: {props: {children?: unknown}}) =>
  typeof node.props.children === 'string' ? node.props.children : '';

describe('menu title (a byline above the rows)', () => {
  it('with a system menu host, DropdownMenu’s title is the system menu’s title (heading); the menu’s name stays its identity', () => {
    render(
      <DropdownMenu
        id="m"
        button={{label: 'More'}}
        title={BYLINE}
        items={ITEMS}
      />,
      true,
    );
    expect(host.props?.menu.heading).toBe(BYLINE);
    expect(host.props?.menu.title).toBe('More');
  });

  it('with a system menu host, MoreMenu’s title is the system menu’s title', () => {
    render(<MoreMenu id="more" title={BYLINE} items={ITEMS} />, true);
    expect(host.props?.menu.heading).toBe(BYLINE);
  });

  it('without a title the system menu has no visible title (unchanged)', () => {
    render(<MoreMenu id="more" items={ITEMS} />, true);
    expect(host.props?.menu.heading).toBeUndefined();
  });

  it('drawn (no host), the title is a heading line above the rows, inside the menu', () => {
    const tree = render(
      <MoreMenu id="more" title={BYLINE} items={ITEMS} />,
      false,
    );
    press(findByTestID(tree.root, 'more'));
    const line = findByTestID(tree.root, 'more-menu-title');
    expect(words(line)).toBe(BYLINE);
    expect(line.props.accessibilityRole).toBe('header');
    // Above the rows: the title comes before the role="menu" view in the level.
    const level = findByTestID(tree.root, 'more-menu-level-0');
    const order = level
      .findAll(
        node =>
          typeof node.type === 'string' &&
          (node.props.testID === 'more-menu-title' ||
            node.props.accessibilityRole === 'menu'),
      )
      .map(node =>
        node.props.accessibilityRole === 'menu' ? 'rows' : 'title',
      );
    expect(order.slice(0, 2)).toEqual(['title', 'rows']);
  });

  it('drawn as a bottom sheet the title sits under the sheet’s heading', () => {
    const tree = render(
      <DropdownMenu
        id="m"
        button={{label: 'More'}}
        title={BYLINE}
        items={ITEMS}
        presentation="bottom-sheet"
      />,
      false,
    );
    press(findByTestID(tree.root, 'm'));
    expect(words(findByTestID(tree.root, 'm-menu-title'))).toBe(BYLINE);
  });

  it('a title and a plain-text header together: the system menu has one title, so the menu draws both', () => {
    const tree = render(
      <DropdownMenu
        id="m"
        button={{label: 'More'}}
        title={BYLINE}
        header="Shared with 3 people"
        items={ITEMS}
      />,
      true,
    );
    expect(queryByTestID(tree.root, 'fake-system-menu')).toBeNull();
    press(findByTestID(tree.root, 'm'));
    expect(words(findByTestID(tree.root, 'm-menu-title'))).toBe(BYLINE);
  });

  it('an empty title draws nothing', () => {
    const tree = render(<MoreMenu id="more" title="" items={ITEMS} />, false);
    press(findByTestID(tree.root, 'more'));
    expect(queryByTestID(tree.root, 'more-menu-title')).toBeNull();
  });
});
