// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TopNavMegaMenuItem. These tests check what the view tree sets (roles, labels, states, styles, callbacks), not what
 * VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import type {ReactTestInstance} from 'react-test-renderer';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {MEGA_MENU_ICON_BOX} from './TopNavMegaMenuItem.styles';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText, press} from '../../test/tree';
import {LinkContext} from '../internal/link';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {MegaMenuContext, NavRenderModeContext} from './internal/context';
import {
  TopNavMegaMenuItem,
  type TopNavMegaMenuItemProps,
} from './TopNavMegaMenuItem';
import {TOP_NAV_MEGA_MENU_ITEM_CONTRACT} from './TopNavMegaMenuItem.contract';
import {examples} from './TopNavMegaMenuItem.examples';

const light = neutralTheme.light;
const mounted: ReactTestRenderer[] = [];
function mount(
  node: React.ReactElement,
  openURL: (href: string) => void = jest.fn(),
): ReactTestRenderer {
  const tree = renderWithTheme(
    <LinkContext.Provider value={{openURL}}>{node}</LinkContext.Provider>,
  );
  mounted.push(tree);
  return tree;
}
const element = (props: Partial<TopNavMegaMenuItemProps> = {}) => (
  <TopNavMegaMenuItem id="tile" title="Analytics" {...props} />
);

describe('TopNavMegaMenuItem', () => {
  afterEach(() => act(() => mounted.splice(0).forEach(tree => tree.unmount())));

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: title required; icon slot; onClick takes no arguments; as web-only', () => {
    const core = TOP_NAV_MEGA_MENU_ITEM_CONTRACT.core;
    expect([core.title?.required, core.icon?.kind, core.onClick?.kind]).toEqual(
      [true, 'icon', 'fn'],
    );
    expect(TOP_NAV_MEGA_MENU_ITEM_CONTRACT.webOnly).toEqual([
      'hasCloseOnSelect',
      'as',
    ]);
  });

  it('a link named by title + description; title primary, description secondary; button without an href', () => {
    const tree = mount(
      element({
        description: 'Usage',
        href: 'https://example.com/a',
        icon: 'info',
      }),
    );
    expectAccessible(findByTestID(tree.root, 'tile'), {
      role: 'link',
      label: 'Analytics, Usage',
    });
    expect(flattenedStyle(findByText(tree.root, 'Analytics'))).toMatchObject({
      color: light.color.textPrimary,
    });
    expect(flattenedStyle(findByText(tree.root, 'Usage'))).toMatchObject({
      color: light.color.textSecondary,
    });
    expectAccessible(
      findByTestID(mount(element({onClick: jest.fn()})).root, 'tile'),
      {role: 'button'},
    );
  });

  it('a press runs onClick, opens an accepted href and closes the mega menu; a rejected href opens nothing', () => {
    const onClick = jest.fn();
    const close = jest.fn();
    const openURL = jest.fn();
    const tree = mount(
      <MegaMenuContext.Provider value={{layout: 'grid', close}}>
        {element({onClick, href: 'https://example.com/a'})}
      </MegaMenuContext.Provider>,
      openURL,
    );
    press(findByTestID(tree.root, 'tile'));
    expect([
      onClick.mock.calls.length,
      openURL.mock.calls,
      close.mock.calls.length,
    ]).toEqual([1, [['https://example.com/a']], 1]);
    const rejectedOpen = jest.fn();
    const rejected = mount(element({href: 'vbscript:x'}), rejectedOpen);
    expectAccessible(findByTestID(rejected.root, 'tile'), {role: 'button'});
    press(findByTestID(rejected.root, 'tile'));
    expect(rejectedOpen).not.toHaveBeenCalled();
  });

  it('layout follows the mega menu: half-width tile in the grid, full row in the list and in MobileNav', () => {
    const grid = mount(
      <MegaMenuContext.Provider value={{layout: 'grid', close: jest.fn()}}>
        {element()}
      </MegaMenuContext.Provider>,
    );
    expect(flattenedStyle(findByTestID(grid.root, 'tile'))).toMatchObject({
      width: '50%',
    });
    const drawer = mount(
      <NavRenderModeContext.Provider value={{mode: 'drawer'}}>
        {element()}
      </NavRenderModeContext.Provider>,
    );
    expect(flattenedStyle(findByTestID(drawer.root, 'tile'))).toMatchObject({
      alignSelf: 'stretch',
    });
    expect(
      flattenedStyle(findByTestID(drawer.root, 'tile')).width,
    ).toBeUndefined();
  });

  it('base props on the tile; isHidden hides it; no announcement', () => {
    const tree = mount(element({isHidden: true}));
    const tile = findByTestID(tree.root, 'tile');
    expect(tile.props.nativeID).toBe('tile');
    expect(flattenedStyle(tile)).toMatchObject({display: 'none'});
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(element({description: 'Usage'}), root => [
      findByText(root, 'Analytics'),
      findByText(root, 'Usage'),
    ]);
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(element());
    });
    expect(bare.toJSON()).not.toBeNull();
    act(() => bare.unmount());
  });

  it('web parity: core’s desktop item (space.s3 padding and gap) and its 40 px neutral icon box', () => {
    const tree = mount(element({icon: 'search', description: 'Dashboards'}));
    expect(flattenedStyle(findByTestID(tree.root, 'tile'))).toMatchObject({
      padding: light.space.s3,
      gap: light.space.s3,
    });
    const boxes = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).width === MEGA_MENU_ICON_BOX,
    );
    expect(boxes).toHaveLength(1);
    expect(flattenedStyle(boxes[0] as ReactTestInstance)).toMatchObject({
      backgroundColor: light.color.neutral,
      borderRadius: light.radius.element,
    });
  });
});
