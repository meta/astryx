// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ContextMenu and its aliases. These tests check what the view tree sets (touch handlers, roles, labels, states,
 * callbacks, focus events), not what VoiceOver or TalkBack read or what a device draws. Jest runs with fake timers,
 * so the long press is advanced with jest.advanceTimersByTime; RN's Jest mocks never call measureInWindow back.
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
import {DropdownMenuCheckboxItem} from '../DropdownMenu/DropdownMenuCheckboxItem';
import {DropdownMenuDivider} from '../DropdownMenu/DropdownMenuDivider';
import {DropdownMenuGroup} from '../DropdownMenu/DropdownMenuGroup';
import {DropdownMenuItem} from '../DropdownMenu/DropdownMenuItem';
import {DropdownMenuRadioGroup} from '../DropdownMenu/DropdownMenuRadioGroup';
import {DropdownMenuRadioItem} from '../DropdownMenu/DropdownMenuRadioItem';
import {DropdownMenuSubMenu} from '../DropdownMenu/DropdownMenuSubMenu';
import {LayerProvider} from '../Layer/LayerProvider';
import {
  AnchorSettleContext,
  useAnchorSettleSource,
} from '../internal/anchorSettle';
import {Text} from '../Text/Text';
import {TOOLTIP_LONG_PRESS_MS} from '../Tooltip/Tooltip.styles';
import * as aliases from './aliases';
import {ContextMenu, type ContextMenuProps} from './ContextMenu';
import {CONTEXT_MENU_CONTRACT} from './ContextMenu.contract';
import {examples} from './ContextMenu.examples';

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
const ITEMS: NonNullable<ContextMenuProps['items']> = [
  {label: 'Edit'},
  {type: 'divider'},
  {label: 'Delete', variant: 'destructive'},
];
function element(
  {
    noItems = false,
    ...props
  }: Partial<ContextMenuProps> & {noItems?: boolean} = {},
  layer = false,
): React.ReactElement {
  const menu = (
    <ContextMenu id="c" {...(noItems ? null : {items: ITEMS})} {...props}>
      <Text>Long-press here</Text>
    </ContextMenu>
  );
  return layer ? <LayerProvider id="layers">{menu}</LayerProvider> : menu;
}
const area = (tree: ReactTestRenderer) => findByTestID(tree.root, 'c');
const menu = (tree: ReactTestRenderer) => queryByTestID(tree.root, 'c-menu');
function hold(
  node: ReactTestInstance,
  ms = TOOLTIP_LONG_PRESS_MS,
  move = 0,
): void {
  act(() =>
    node.props.onTouchStart({
      nativeEvent: {pageX: 50, pageY: 80, touches: [{}]},
    }),
  );
  if (move) {
    act(() =>
      node.props.onTouchMove({nativeEvent: {pageX: 50 + move, pageY: 80}}),
    );
  }
  act(() => jest.advanceTimersByTime(ms));
  act(() => node.props.onTouchEnd({nativeEvent: {}}));
}

describe('ContextMenu', () => {
  // Core's look (web parity): these tests pin core's tokens; the iOS and Android looks are pinned in DropdownMenu/drawnMenu.test.tsx.
  useMenuLook('web');

  afterEach(cleanup);

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults (md rows, "Context menu", popover, enabled); menuWidth, triggerXstyle and triggerAs web-only', () => {
    const core = CONTEXT_MENU_CONTRACT.core;
    expect([
      core.size?.default,
      core.label?.default,
      core.presentation?.default,
      core.isDisabled?.default,
    ]).toEqual(['md', 'Context menu', 'auto', false]);
    expect(CONTEXT_MENU_CONTRACT.webOnly).toEqual([
      'menuWidth',
      'triggerXstyle',
      'triggerAs',
    ]);
    expect(CONTEXT_MENU_CONTRACT.baseTarget).toBe('trigger');
  });

  it('aliases are the DropdownMenu parts themselves (identity re-exports)', () => {
    expect(aliases.ContextMenuItem).toBe(DropdownMenuItem);
    expect(aliases.ContextMenuCheckboxItem).toBe(DropdownMenuCheckboxItem);
    expect(aliases.ContextMenuRadioGroup).toBe(DropdownMenuRadioGroup);
    expect(aliases.ContextMenuRadioItem).toBe(DropdownMenuRadioItem);
    expect(aliases.ContextMenuGroup).toBe(DropdownMenuGroup);
    expect(aliases.ContextMenuDivider).toBe(DropdownMenuDivider);
    expect(aliases.ContextMenuSubMenu).toBe(DropdownMenuSubMenu);
  });

  it('a long press (500 ms, still) opens the menu named by label; a short or moving touch does not; a row closes it', () => {
    const onOpenChange = jest.fn();
    const tree = mount(element({onOpenChange}));
    hold(area(tree), TOOLTIP_LONG_PRESS_MS - 1);
    expect(menu(tree)).toBeNull();
    hold(area(tree), TOOLTIP_LONG_PRESS_MS, 30);
    expect(menu(tree)).toBeNull();
    hold(area(tree));
    expectAccessible(menu(tree) as ReactTestInstance, {
      role: 'menu',
      label: 'Context menu',
    });
    expect(
      findAllByRole(tree.root, 'menuitem').map(
        row => row.props.accessibilityLabel,
      ),
    ).toEqual(['Edit', 'Delete']);
    press(findByText(tree.root, 'Edit'));
    expect(menu(tree)).toBeNull();
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });

  it('in a LayerProvider the menu opens at the touch point (window coordinates)', () => {
    const tree = mount(element({}, true));
    hold(area(tree));
    const surface = findByTestID(tree.root, 'c-menu-surface');
    act(() =>
      surface.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 180, height: 120}},
      }),
    );
    const placed = flattenedStyle(findByTestID(tree.root, 'c-menu-surface'));
    expect(typeof placed.left).toBe('number');
    expect(typeof placed.top).toBe('number');
    expect(
      findByTestID(tree.root, 'astryx-layer-host').findAll(
        node => node.props.testID === 'c-menu' && typeof node.type === 'string',
      ),
    ).toHaveLength(1);
  });

  it('in a LayerProvider an open menu follows its area when the scroll container around it settles: the menu moves by what the area moved (opened at the touch point or against the area)', () => {
    let notify = () => {};
    function Scroller({children}: {children: React.ReactNode}) {
      const settle = useAnchorSettleSource();
      notify = settle.notify;
      return (
        <AnchorSettleContext.Provider value={settle.source}>
          {children}
        </AnchorSettleContext.Provider>
      );
    }
    const at = {y: 300};
    const tree = mount(
      <LayerProvider id="layers">
        <Scroller>
          <ContextMenu id="c" items={ITEMS}>
            <Text>Long-press here</Text>
          </ContextMenu>
        </Scroller>
      </LayerProvider>,
    );
    const stub = () => {
      const node = area(tree);
      const owner = node.instance ? node : node.parent;
      (
        owner?.instance as {
          measureInWindow: (
            callback: (x: number, y: number, w: number, h: number) => void,
          ) => void;
        }
      ).measureInWindow = callback => callback(0, at.y, 320, 60);
    };
    stub();
    hold(area(tree));
    const surface = () => findByTestID(tree.root, 'c-menu-surface');
    act(() =>
      surface().props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 180, height: 120}},
      }),
    );
    const top = () => flattenedStyle(surface()).top as number;
    const opened = top();
    expect(typeof opened).toBe('number');
    // The container scrolled the area up 100 and came to rest: the menu moves up 100 with it.
    at.y = 200;
    act(() => notify());
    expect(top()).toBe(opened - 100);
    // No move, no change.
    act(() => notify());
    expect(top()).toBe(opened - 100);
  });

  it('in a LayerProvider an open menu swallows its dismiss tap: the dismiss shield under it takes outside touches (M1, R13)', () => {
    const tree = mount(element({}, true));
    expect(queryByTestID(tree.root, 'astryx-layer-dismiss-shield')).toBeNull();
    hold(area(tree));
    const shield = findByTestID(tree.root, 'astryx-layer-dismiss-shield');
    expect(shield.props.onStartShouldSetResponder()).toBe(true);
    press(findByText(tree.root, 'Edit'));
    expect(queryByTestID(tree.root, 'astryx-layer-dismiss-shield')).toBeNull();
  });

  it('size sets the row density; menuContent draws compound rows; label names the menu', () => {
    const tree = mount(
      element({
        size: 'lg',
        label: 'File actions',
        noItems: true,
        menuContent: [<DropdownMenuItem key="o" id="o" label="Open" />],
      }),
    );
    hold(area(tree));
    expectAccessible(menu(tree) as ReactTestInstance, {label: 'File actions'});
    expect(flattenedStyle(findByTestID(tree.root, 'o'))).toMatchObject({
      paddingVertical: expect.any(Number),
    });
    const small = mount(element({size: 'sm'}));
    hold(area(small));
    const sizes = [
      findAllByRole(tree.root, 'menuitem')[0],
      findAllByRole(small.root, 'menuitem')[0],
    ].map(row => flattenedStyle(row as ReactTestInstance).minHeight as number);
    expect(sizes[0]).toBeGreaterThan(sizes[1] as number);
  });

  it('isDisabled: the area takes no touches and no screen-reader button is drawn', () => {
    const tree = mount(element({isDisabled: true}));
    fakeAccessibilityInfo.set('screenReader', true);
    expect(area(tree).props.onTouchStart).toBeUndefined();
    expect(queryByTestID(tree.root, 'c-button')).toBeNull();
  });

  it('screen reader: a "more" button named by label opens the menu; focus returns to it on close', () => {
    const tree = mount(element());
    expect(queryByTestID(tree.root, 'c-button')).toBeNull();
    fakeAccessibilityInfo.set('screenReader', true);
    expectAccessible(findByTestID(tree.root, 'c-button'), {
      role: 'button',
      label: 'Context menu',
    });
    press(findByTestID(tree.root, 'c-button'));
    expect(menu(tree)).not.toBeNull();
    act(() => jest.runOnlyPendingTimers());
    press(findByText(tree.root, 'Edit'));
    act(() => jest.runOnlyPendingTimers());
    expect(
      (fakeAccessibilityInfo.focused.at(-1) as {props?: {testID?: string}})
        .props?.testID,
    ).toBe('c-button');
  });

  it('bottom-sheet presentation: a long press opens the rows in a sheet', () => {
    const tree = mount(element({presentation: 'bottom-sheet'}));
    hold(area(tree));
    expect(findByTestID(tree.root, 'c-menu-sheet')).toBeTruthy();
  });

  it('base props on the area; isHidden hides it and keeps the menu closed; no announcement', () => {
    const tree = mount(element({isHidden: true}));
    expect(area(tree).props.nativeID).toBe('c');
    expect(flattenedStyle(area(tree))).toMatchObject({display: 'none'});
    hold(area(tree));
    expect(menu(tree)).toBeNull();
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme through its menu (two themes) and renders with no provider', () => {
    expectTwoThemes(
      element({
        menuContent: [<DropdownMenuItem key="o" id="o" label="Open" />],
        noItems: true,
      }),
      root => {
        hold(findByTestID(root, 'c'));
        return [findByTestID(root, 'o')];
      },
    );
    bareRender(element());
  });
});
