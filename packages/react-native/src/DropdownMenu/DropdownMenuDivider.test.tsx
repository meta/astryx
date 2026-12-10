// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DropdownMenuDivider. These tests check what the view tree sets (roles, labels, states, styles, callbacks, focus events), not
 * what VoiceOver or TalkBack read or what a device draws. Rows are rendered in an open DropdownMenu (drawn in place
 * without a LayerProvider) or in the doc-site MenuPreview.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {useMenuLook} from '../../test/platform';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID} from '../../test/tree';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {DropdownMenu} from './DropdownMenu';
import {DropdownMenuDivider} from './DropdownMenuDivider';
import {DROPDOWN_MENU_DIVIDER_CONTRACT} from './DropdownMenuDivider.contract';
import {examples} from './DropdownMenuDivider.examples';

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

describe('DropdownMenuDivider', () => {
  // Core's look (web parity): these tests pin core's tokens; the iOS and Android looks are pinned in DropdownMenu/drawnMenu.test.tsx.
  useMenuLook('web');

  afterEach(cleanup);

  it('renders every example under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: no core props; xstyle is web-only', () => {
    expect(Object.keys(DROPDOWN_MENU_DIVIDER_CONTRACT.core)).toEqual([]);
    expect(DROPDOWN_MENU_DIVIDER_CONTRACT.webOnly).toEqual(['xstyle']);
  });

  it('a hairline in the border colour, hidden from screen readers', () => {
    const tree = mount(inMenu(<DropdownMenuDivider id="d" />));
    const rule = findByTestID(tree.root, 'd');
    expect(flattenedStyle(rule)).toMatchObject({
      height: light.size.borderWidth,
      backgroundColor: light.color.border,
      marginVertical: light.space.s1,
    });
    expect(rule.props.accessible).toBe(false);
    expect(rule.props.accessibilityElementsHidden).toBe(true);
  });

  it('base props; isHidden hides it; astryxPart; no announcement', () => {
    const tree = mount(inMenu(<DropdownMenuDivider id="d" isHidden />));
    expect(flattenedStyle(findByTestID(tree.root, 'd'))).toMatchObject({
      display: 'none',
    });
    expect(findByTestID(tree.root, 'd').props.nativeID).toBe('d');
    expect(DropdownMenuDivider.astryxPart).toBe('DropdownMenuDivider');
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(<DropdownMenuDivider id="d" />, root => [
      findByTestID(root, 'd'),
    ]);
    bareRender(<DropdownMenuDivider />);
  });
});
