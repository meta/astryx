// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DropdownMenuSubMenu. These tests check what the view tree sets (roles, labels, states, styles, callbacks, focus events), not
 * what VoiceOver or TalkBack read or what a device draws. Rows are rendered in an open DropdownMenu (drawn in place
 * without a LayerProvider) or in the doc-site MenuPreview.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {useMenuLook} from '../../test/platform';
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
import {DropdownMenu} from './DropdownMenu';
import {LayerProvider} from '../Layer/LayerProvider';
import {DropdownMenuItem} from './DropdownMenuItem';
import {DropdownMenuSubMenu} from './DropdownMenuSubMenu';
import {DROPDOWN_MENU_SUB_MENU_CONTRACT} from './DropdownMenuSubMenu.contract';
import {examples} from './DropdownMenuSubMenu.examples';
import {MenuPreview} from './internal/MenuPreview';
import {neutralTheme} from '../theme/generated/neutralTheme';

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
type Node = ReactTestInstance;

type Measure = (
  callback: (x: number, y: number, width: number, height: number) => void,
) => void;
function stubMeasure(
  node: Node,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  const owner = node.instance ? node : node.parent;
  (owner?.instance as {measureInWindow: Measure}).measureInWindow = callback =>
    callback(x, y, width, height);
}
const sub = (
  props: Partial<React.ComponentProps<typeof DropdownMenuSubMenu>> = {},
) => (
  <DropdownMenuSubMenu id="s" label="Move to" {...props}>
    <DropdownMenuItem id="archive" label="Archive" />
  </DropdownMenuSubMenu>
);

describe('DropdownMenuSubMenu', () => {
  // Core's look (web parity): these tests pin core's tokens; the iOS and Android looks are pinned in DropdownMenu/drawnMenu.test.tsx.
  useMenuLook('web');

  afterEach(cleanup);

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults; menuWidth, menuDataTestId, xstyle and ref are web-only', () => {
    const core = DROPDOWN_MENU_SUB_MENU_CONTRACT.core;
    expect([
      core.isDisabled?.default,
      core.hasSpinner?.default,
      core.presentation?.default,
    ]).toEqual([false, false, 'adaptive']);
    expect(DROPDOWN_MENU_SUB_MENU_CONTRACT.webOnly).toEqual([
      'menuWidth',
      'delay',
      'hideDelay',
      'menuDataTestId',
      'xstyle',
      'ref',
    ]);
    expect(DROPDOWN_MENU_SUB_MENU_CONTRACT.baseTarget).toBe('trigger');
  });

  it('the row: a menu item with the expanded state and a trailing chevron; hasSpinner shows a busy spinner instead', () => {
    const tree = mount(
      <MenuPreview title="Actions">
        {sub({description: 'Pick a folder'})}
      </MenuPreview>,
    );
    expectAccessible(findByTestID(tree.root, 's'), {
      role: 'menuitem',
      label: 'Move to, Pick a folder',
      state: {expanded: false},
    });
    expect(
      flattenedStyle(findByTestID(tree.root, 's')).backgroundColor,
    ).toBeUndefined();
    const loading = mount(
      <MenuPreview title="Actions">{sub({hasSpinner: true})}</MenuPreview>,
    );
    expectAccessible(findByTestID(loading.root, 's'), {state: {busy: true}});
    expect(findAllByRole(loading.root, 'progressbar').length).toBe(1);
  });

  it('drill-in: rows replace the menu’s rows, led by "Back to <parent>" which takes focus; Back returns and focus goes back to the row', () => {
    const onOpenChange = jest.fn();
    const tree = mount(
      inMenu([
        <DropdownMenuItem key="r" label="Rename" />,
        React.cloneElement(sub({onOpenChange}), {key: 's'}),
      ]),
    );
    act(() => jest.runOnlyPendingTimers());
    fakeAccessibilityInfo.reset();
    press(findByTestID(tree.root, 's'));
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    const back = findByText(tree.root, 'Back to Actions');
    act(() => jest.runOnlyPendingTimers());
    expect(
      (
        fakeAccessibilityInfo.focused.at(-1) as {
          props?: {accessibilityLabel?: string};
        }
      ).props?.accessibilityLabel,
    ).toBe('Back to Actions');
    expectAccessible(findByTestID(tree.root, 'm-menu-1'), {
      role: 'menu',
      label: 'Move to',
    });
    expect(
      flattenedStyle(findByTestID(tree.root, 'm-menu-level-0')),
    ).toMatchObject({display: 'none'});
    press(back);
    act(() => jest.runOnlyPendingTimers());
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(
      (fakeAccessibilityInfo.focused.at(-1) as {props?: {testID?: string}})
        .props?.testID,
    ).toBe('s');
    expect(queryByTestID(tree.root, 'archive')).toBeNull();
  });

  it('a nested sub-menu names its Back row after its parent; a row inside closes the whole menu', () => {
    const onOpenChange = jest.fn();
    const tree = mount(
      inMenu(
        <DropdownMenuSubMenu id="outer" label="Move to">
          <DropdownMenuSubMenu id="inner" label="Team">
            <DropdownMenuItem id="design" label="Design" />
          </DropdownMenuSubMenu>
        </DropdownMenuSubMenu>,
        onOpenChange,
      ),
    );
    press(findByTestID(tree.root, 'outer'));
    press(findByTestID(tree.root, 'inner'));
    expect(findByText(tree.root, 'Back to Move to')).toBeTruthy();
    press(findByTestID(tree.root, 'design'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('disabled: the row never opens', () => {
    const onOpenChange = jest.fn();
    const tree = mount(inMenu(sub({isDisabled: true, onOpenChange})));
    press(findByTestID(tree.root, 's'));
    expect(onOpenChange).not.toHaveBeenCalled();
    expectAccessible(findByTestID(tree.root, 's'), {state: {disabled: true}});
  });

  it('flyout in a LayerProvider: its rows float beside the row as their own menu, first row focused; without a layer it drills in', () => {
    const tree = mount(
      <LayerProvider id="layers">
        {inMenu(sub({presentation: 'flyout'}))}
      </LayerProvider>,
    );
    const anchor = findByTestID(tree.root, 'm-anchor');
    stubMeasure(anchor, 40, 100, 120, 44);
    act(() =>
      anchor.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 120, height: 44}},
      }),
    );
    const row = findByTestID(tree.root, 's');
    stubMeasure(row, 40, 150, 200, 40);
    press(row);
    act(() =>
      findByTestID(tree.root, 's').props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 200, height: 40}},
      }),
    );
    expect(findByTestID(tree.root, 's-flyout')).toBeTruthy();
    // The flyout carries its menu's id (the Android menu keys count it as the menu's own layer; nothing else carries it).
    const menuLayerId = findByTestID(tree.root, 's-flyout').props.nativeID;
    expect(menuLayerId).toMatch(/^astryx-menu-layer:/);
    expect(
      tree.root
        .findAll(n => n.props.testID?.endsWith?.('-surface') === true)
        .map(n => n.props.nativeID),
    ).toContain(menuLayerId);
    expectAccessible(findByTestID(tree.root, 's-menu'), {
      role: 'menu',
      label: 'Move to',
    });
    expectAccessible(findByTestID(tree.root, 's'), {state: {expanded: true}});
    // core `triggerStyles.open`: the open trigger keeps the hover fill (web parity); a closed row paints none.
    expect(flattenedStyle(findByTestID(tree.root, 's')).backgroundColor).toBe(
      light.color.overlayHover,
    );
    expect(queryByTestID(tree.root, 'm-menu-1')).toBeNull();
    const plain = mount(inMenu(sub({presentation: 'flyout'})));
    press(findByTestID(plain.root, 's'));
    expect(findByTestID(plain.root, 'm-menu-1')).toBeTruthy();
  });

  it('base props on the trigger row; isHidden hides it; astryxPart', () => {
    const tree = mount(inMenu(sub({isHidden: true})));
    expect(flattenedStyle(findByTestID(tree.root, 's'))).toMatchObject({
      display: 'none',
    });
    expect(DropdownMenuSubMenu.astryxPart).toBe('DropdownMenuSubMenu');
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(inMenu(sub()), root => [findByTestID(root, 's')]);
    bareRender(sub());
  });
});
