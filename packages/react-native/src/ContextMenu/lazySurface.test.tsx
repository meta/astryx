// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ContextMenu while closed is only its area, the hold and the a11y action: the drawn surface, its anchor, outside and
 * back dismiss, the layer key and the rows mount on the first open (a long list scrolls without them). Behaviour is
 * unchanged: open/close and every dismiss path, the "Show menu" action while closed, focus into the menu on the first
 * open (no first-open flash).
 */
import React from 'react';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {finger} from '../../test/responder';
import {
  findByTestID,
  findByText,
  isHost,
  press,
  queryByTestID,
} from '../../test/tree';
import {MenuSurface} from '../DropdownMenu/internal/MenuSurface';
import {LayerProvider} from '../Layer/LayerProvider';
import {List} from '../List/List';
import {ListItem} from '../List/ListItem';
import {canConsumeBack} from '../platform/backRegistry';
import {TOOLTIP_LONG_PRESS_MS} from '../Tooltip/Tooltip.styles';
import {ContextMenu, type ContextMenuProps} from './ContextMenu';

const ITEMS: NonNullable<ContextMenuProps['items']> = [
  {label: 'Edit'},
  {label: 'Delete', variant: 'destructive'},
];
const mounted: ReactTestRenderer[] = [];
const mount = (node: React.ReactElement) => {
  const tree = renderWithTheme(node);
  mounted.push(tree);
  return tree;
};
afterEach(() => {
  jest.restoreAllMocks();
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
});

function hold(node: ReactTestInstance): void {
  act(() =>
    node.props.onTouchStart({
      nativeEvent: {pageX: 50, pageY: 80, touches: [{}]},
    }),
  );
  act(() => jest.advanceTimersByTime(TOOLTIP_LONG_PRESS_MS));
  act(() => node.props.onTouchEnd({nativeEvent: {}}));
}

function element(onOpenChange?: (open: boolean) => void) {
  return (
    <LayerProvider id="layers">
      <ContextMenu
        id="c"
        items={ITEMS}
        {...(onOpenChange ? {onOpenChange} : null)}>
        <List>
          <ListItem label="Report" onClick={() => undefined} />
        </List>
      </ContextMenu>
    </LayerProvider>
  );
}

describe('ContextMenu mounts its surface lazily', () => {
  it('closed: no MenuSurface, no back registration, yet the row carries "Show menu"', () => {
    const tree = mount(element());
    expect(tree.root.findAllByType(MenuSurface)).toHaveLength(0);
    expect(canConsumeBack()).toBe(false);
    const actions = tree.root.findAll(
      node =>
        isHost(node) &&
        Array.isArray(node.props.accessibilityActions) &&
        node.props.accessibilityActions.some(
          (action: {name: string}) => action.name === 'showMenu',
        ),
    );
    expect(actions).toHaveLength(1);
  });

  it('the first open mounts it already open and moves focus into it (no first-open flash); a row closes it; the next open reuses it', () => {
    const onOpenChange = jest.fn();
    const tree = mount(element(onOpenChange));
    hold(findByTestID(tree.root, 'c'));
    const surfaces = tree.root.findAllByType(MenuSurface);
    expect(surfaces).toHaveLength(1);
    expect(surfaces[0]!.props).toMatchObject({open: true, focusOnOpen: true});
    expect(queryByTestID(tree.root, 'c-menu')).not.toBeNull();
    expect(canConsumeBack()).toBe(true);
    press(findByText(tree.root, 'Edit'));
    expect(queryByTestID(tree.root, 'c-menu')).toBeNull();
    expect(canConsumeBack()).toBe(false);
    // Stays mounted closed; opens again.
    expect(tree.root.findAllByType(MenuSurface)).toHaveLength(1);
    hold(findByTestID(tree.root, 'c'));
    expect(queryByTestID(tree.root, 'c-menu')).not.toBeNull();
    expect(onOpenChange.mock.calls).toEqual([[true], [false], [true]]);
  });

  it('outside tap: the dismiss shield closes the lazily mounted menu', () => {
    const onOpenChange = jest.fn();
    const tree = mount(element(onOpenChange));
    hold(findByTestID(tree.root, 'c'));
    expect(queryByTestID(tree.root, 'c-menu')).not.toBeNull();
    const shield = findByTestID(tree.root, 'astryx-layer-dismiss-shield');
    const f = finger(shield, 300, 600, 0);
    expect(f.responder()).toBe(shield);
    act(() => jest.advanceTimersByTime(50));
    f.release();
    act(() => jest.advanceTimersByTime(400));
    expect(queryByTestID(tree.root, 'c-menu')).toBeNull();
    expect(onOpenChange.mock.calls.at(-1)).toEqual([false]);
  });

  it('"Show menu" mounts and opens it without a hold (outside a LayerProvider, in flow)', () => {
    const onOpenChange = jest.fn();
    const tree = mount(
      <ContextMenu id="c" items={ITEMS} onOpenChange={onOpenChange}>
        <List>
          <ListItem label="Report" onClick={() => undefined} />
        </List>
      </ContextMenu>,
    );
    expect(tree.root.findAllByType(MenuSurface)).toHaveLength(0);
    const row = tree.root.findAll(
      node =>
        isHost(node) &&
        Array.isArray(node.props.accessibilityActions) &&
        node.props.accessibilityActions.some(
          (action: {name: string}) => action.name === 'showMenu',
        ),
    )[0]!;
    act(() =>
      row.props.onAccessibilityAction({nativeEvent: {actionName: 'showMenu'}}),
    );
    expect(queryByTestID(tree.root, 'c-menu')).not.toBeNull();
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
  });
  it('a list of cells mounts with one commit and no re-render from the "Show menu" claims while no screen reader runs', async () => {
    const commits: string[] = [];
    const tree = mount(
      <React.Profiler id="cells" onRender={(_, phase) => commits.push(phase)}>
        <List
          data={Array.from({length: 20}, (_, index) => `Row ${index}`)}
          keyOf={row => row}
          renderItem={row => (
            <ContextMenu items={ITEMS}>
              <ListItem label={row} onClick={() => undefined} />
            </ContextMenu>
          )}
        />
      </React.Profiler>,
    );
    await act(async () => {});
    expect(tree.root.findAllByType(ContextMenu).length).toBeGreaterThan(0);
    expect(commits).toEqual(['mount']);
    expect(tree.root.findAllByType(MenuSurface)).toHaveLength(0);
  });
});
