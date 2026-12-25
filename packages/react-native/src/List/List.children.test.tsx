// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * List's default mode — keyed ListItem children — as its own scroller, on the library's recycling engine (recycling
 * engine step 2; docs/architecture/recycling-engine.md): only the rows near the viewport are mounted, a child's own state
 * stays with its element key (moves and inserts above included), a slot another key takes starts fresh, slots keep
 * their child places on iOS, and the scroller is sized as the FlatList it replaces (no `flex: 1`).
 */
import React from 'react';
import {ScrollView, StyleSheet} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {findAllByRole, findByTestID, press} from '../../test/tree';
import {Recycler} from '../internal/recycler/Recycler';
import {List} from './List';
import {ListItem} from './ListItem';

type Item = {id: string; title: string};
const itemsOf = (count: number, from = 0): Item[] =>
  Array.from({length: count}, (_, index) => ({
    id: `r${from + index}`,
    title: `Row ${from + index}`,
  }));

/** An app row with state of its own (a tap count), wrapping ListItem as List's children do. */
function TappedRow({item}: {item: Item}): React.JSX.Element {
  const [taps, setTaps] = React.useState(0);
  return (
    <ListItem
      id={`tap-${item.id}`}
      label={`${item.title}: ${taps}`}
      onClick={() => setTaps(value => value + 1)}
    />
  );
}

const scroller = (root: ReactTestInstance) => findByTestID(root, 'list');
const layoutList = (root: ReactTestInstance, height: number) =>
  act(() =>
    scroller(root).props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 390, height}},
    }),
  );
const scrollTo = (root: ReactTestInstance, y: number) =>
  act(() =>
    scroller(root).props.onScroll({nativeEvent: {contentOffset: {x: 0, y}}}),
  );
const isParked = (node: ReactTestInstance | null): boolean => {
  for (let at: ReactTestInstance | null = node; at !== null; at = at.parent) {
    if (
      typeof at.type === 'string' &&
      at.props.accessibilityElementsHidden === true &&
      (StyleSheet.flatten(at.props.style) as {top?: number} | undefined)
        ?.top === -1e6
    ) {
      return true;
    }
  }
  return false;
};
/** Row numbers drawn live (parked slots excluded), from the labels "Row N" or "Row N: taps". */
const drawnRows = (root: ReactTestInstance): number[] =>
  root
    .findAll(
      node =>
        typeof node.type === 'string' &&
        typeof node.props.children === 'string' &&
        /^Row \d+(: \d+)?$/.test(node.props.children) &&
        !isParked(node),
    )
    .map(node => Number(/^Row (\d+)/.exec(String(node.props.children))![1]));
/** Presses a row's ListItem (its one interactive element, role button). */
const tap = (root: ReactTestInstance, id: string) =>
  press(
    findAllByRole(findByTestID(root, id), 'button')[0] ??
      findByTestID(root, id),
  );
const labelOf = (root: ReactTestInstance, id: string): string => {
  const texts = findByTestID(root, id).findAll(
    node =>
      typeof node.type === 'string' && typeof node.props.children === 'string',
  );
  return String(texts[0]!.props.children);
};

describe('List children mode on the recycling engine', () => {
  it('mounts only the rows near the viewport and follows the scroll; the scroller keeps role list', () => {
    const tree = renderWithTheme(
      <List id="list">
        {itemsOf(1200).map(item => (
          <ListItem key={item.id} label={item.title} />
        ))}
      </List>,
    );
    expect(scroller(tree.root).props.accessibilityRole).toBe('list');
    layoutList(tree.root, 440);
    const atTop = drawnRows(tree.root);
    expect(atTop).toContain(0);
    expect(atTop.length).toBeLessThan(45);
    scrollTo(tree.root, 4400);
    const below = drawnRows(tree.root);
    expect(below).toContain(100);
    expect(below).not.toContain(0);
    // The visible rows plus 900 pt each way at rest (44 pt rows): about 50.
    expect(below.length).toBeLessThan(60);
  });

  it('a keyed child keeps its own state when rows move or are inserted above; a slot another key takes starts fresh', () => {
    let items = itemsOf(300);
    const element = () => (
      <List id="list">
        {items.map(item => (
          <TappedRow key={item.id} item={item} />
        ))}
      </List>
    );
    const tree = renderWithTheme(element());
    layoutList(tree.root, 440);
    tap(tree.root, 'tap-r1');
    tap(tree.root, 'tap-r1');
    expect(labelOf(tree.root, 'tap-r1')).toBe('Row 1: 2');
    // Move: row 1 to the third place; insert two rows above everything.
    items = [items[0]!, items[2]!, items[1]!, ...items.slice(3)];
    act(() => tree.update(themedElement(element())));
    expect(labelOf(tree.root, 'tap-r1')).toBe('Row 1: 2');
    items = [...itemsOf(2, 1000), ...items];
    act(() => tree.update(themedElement(element())));
    act(() => jest.runOnlyPendingTimers());
    expect(labelOf(tree.root, 'tap-r1')).toBe('Row 1: 2');
    // Scroll until row 1's slot holds another row: that row's count starts at 0.
    for (let y = 100; y <= 4400; y += 100) {
      scrollTo(tree.root, y);
    }
    expect(labelOf(tree.root, 'tap-r100')).toBe('Row 100: 0');
  });

  it('a removed or filtered-out child unmounts (no parked copy keeps it mounted); the rows keep their places', () => {
    let items = itemsOf(30);
    const unmounted: string[] = [];
    function Tracked({item}: {item: Item}): React.JSX.Element {
      React.useEffect(() => () => void unmounted.push(item.id), [item.id]);
      return <ListItem id={`t-${item.id}`} label={item.title} />;
    }
    const element = () => (
      <List id="list">
        {items.map(item => (
          <Tracked key={item.id} item={item} />
        ))}
      </List>
    );
    const tree = renderWithTheme(element());
    layoutList(tree.root, 440);
    act(() => jest.runOnlyPendingTimers());
    // Rows the first layout moved out of the window may unmount; only the data change counts from here.
    unmounted.length = 0;
    items = items.filter(item => item.id !== 'r2' && item.id !== 'r3');
    act(() => tree.update(themedElement(element())));
    act(() => jest.runOnlyPendingTimers());
    expect(unmounted.sort()).toEqual(['r2', 'r3']);
    expect(
      tree.root.findAll(
        node => typeof node.type === 'string' && node.props.testID === 't-r2',
      ),
    ).toHaveLength(0);
    // Scroll past the rest distance (900 pt) and settle: the rows above it leave the window and park, still mounted
    // since the data holds them; then filter a parked row out: it unmounts too.
    for (let y = 100; y <= 2000; y += 100) {
      scrollTo(tree.root, y);
    }
    act(() => jest.runOnlyPendingTimers());
    act(() => jest.runOnlyPendingTimers());
    const parkedIds = tree.root
      .findAll(
        node =>
          typeof node.type === 'string' &&
          typeof node.props.testID === 'string' &&
          node.props.testID.startsWith('t-r') &&
          isParked(node),
      )
      .map(node => String(node.props.testID).slice(2));
    expect(parkedIds.length).toBeGreaterThan(0);
    const gone = parkedIds[0]!;
    unmounted.length = 0;
    items = items.filter(item => item.id !== gone);
    act(() => tree.update(themedElement(element())));
    act(() => jest.runOnlyPendingTimers());
    expect(unmounted).toContain(gone);
    expect(
      tree.root.findAll(
        node =>
          typeof node.type === 'string' && node.props.testID === `t-${gone}`,
      ),
    ).toHaveLength(0);
  });

  it('iOS: slots keep their child places (no native view moves on recycle) and draw ahead in batches; the scroller is sized as a ScrollView', () => {
    const children = renderWithTheme(
      <List id="list">
        {itemsOf(20).map(item => (
          <ListItem key={item.id} label={item.title} />
        ))}
      </List>,
    );
    const engine = children.root.findByType(Recycler);
    expect(engine.props.slotOrder).toBe('stable');
    expect(engine.props.sizing).toBe('content');
    expect(engine.props.reuseRows).toBe(false);
    // iOS: draws ahead in batches (scroll frame p50 under FlatList's with p99 equal; measured on the iOS simulator).
    expect(engine.props.batchScrollUpdates).toBe(true);
    expect(engine.props.itemHeight).toBeUndefined();
    // As the FlatList it replaces: no visible-content hold, so an insert at the top of a list at the top shows the row.
    expect(
      children.root.findByType(ScrollView).props.maintainVisibleContentPosition,
    ).toBeUndefined();
    // Grows to its rows and shrinks to a bounded parent (ScrollView's own flexGrow/flexShrink), never flex: 1.
    expect(
      flattenedStyle(children.root.findByType(ScrollView)).flex,
    ).toBeUndefined();
    // Data mode still fills its parent.
    const data = renderWithTheme(
      <List
        id="list"
        data={itemsOf(20)}
        itemHeight={44}
        renderItem={item => <ListItem label={item.title} />}
      />,
    );
    expect(flattenedStyle(data.root.findByType(ScrollView)).flex).toBe(1);
  });
});
