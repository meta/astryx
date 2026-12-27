// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DropdownMenuGroup. These tests check what the view tree sets (roles, labels, states, styles, callbacks, focus events), not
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
import {findAllByRole, findByTestID, findByText} from '../../test/tree';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {DropdownMenu} from './DropdownMenu';
import {DropdownMenuGroup} from './DropdownMenuGroup';
import {DROPDOWN_MENU_GROUP_CONTRACT} from './DropdownMenuGroup.contract';
import {examples} from './DropdownMenuGroup.examples';
import {DropdownMenuItem} from './DropdownMenuItem';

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

describe('DropdownMenuGroup', () => {
  // Core's look (web parity): these tests pin core's tokens; the iOS and Android looks are pinned in DropdownMenu/drawnMenu.test.tsx.
  useMenuLook('web');

  afterEach(cleanup);

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: title and children, plus the library addition layout; className, style, xstyle and ref are web-only', () => {
    expect(Object.keys(DROPDOWN_MENU_GROUP_CONTRACT.core)).toEqual([
      'title',
      'children',
      'layout',
    ]);
    expect(DROPDOWN_MENU_GROUP_CONTRACT.divergesFromUpstream).toEqual([
      'layout',
    ]);
    expect(DROPDOWN_MENU_GROUP_CONTRACT.webOnly).toEqual([
      'xstyle',
      'className',
      'style',
      'ref',
    ]);
  });

  it('X5: a group that is not an element, its title a heading read before the rows; untitled draws no heading', () => {
    const tree = mount(
      inMenu(
        <DropdownMenuGroup id="g" title="Version history">
          <DropdownMenuItem label="Restore" />
        </DropdownMenuGroup>,
      ),
    );
    const root = findByTestID(tree.root, 'g');
    expect(root.props.accessible).toBe(false);
    expect(root.props.accessibilityLabel).toBeUndefined();
    expectAccessible(findByText(root, 'Version history'), {role: 'header'});
    // core DropdownMenuGroup heading: supporting type (its own weight, not semibold), space.s1 block and space.s2 inline.
    const heading = flattenedStyle(findByText(root, 'Version history'));
    expect(heading).toMatchObject({
      color: light.color.textSecondary,
      paddingVertical: light.space.s1,
      paddingHorizontal: light.space.s2,
    });
    expect(heading.paddingTop).toBeUndefined();
    const untitled = mount(
      inMenu(
        <DropdownMenuGroup id="u" title="">
          <DropdownMenuItem label="Restore" />
        </DropdownMenuGroup>,
      ),
    );
    expect(
      findAllByRole(findByTestID(untitled.root, 'u'), 'header'),
    ).toHaveLength(0);
  });

  it('base props on the group; isHidden hides it; astryxPart; no announcement', () => {
    const tree = mount(
      inMenu(
        <DropdownMenuGroup id="g" title="T" isHidden>
          <DropdownMenuItem label="R" />
        </DropdownMenuGroup>,
      ),
    );
    expect(flattenedStyle(findByTestID(tree.root, 'g'))).toMatchObject({
      display: 'none',
    });
    expect(findByTestID(tree.root, 'g').props.nativeID).toBe('g');
    expect(DropdownMenuGroup.astryxPart).toBe('DropdownMenuGroup');
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(
      inMenu(
        <DropdownMenuGroup title="Version history">
          <DropdownMenuItem label="R" />
        </DropdownMenuGroup>,
      ),
      root => [findByText(root, 'Version history')],
    );
    bareRender(<DropdownMenuGroup title="T" />);
  });
});
