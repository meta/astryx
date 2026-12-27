// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * How many rows List renders again when something other than the rows changes: a parent re-render with the same data
 * and a stable `renderItem`, one with a `renderItem` the parent recreates each render (FlatList's rule: keep it stable),
 * and one item appended. Counted per row with a counting row component, in each of List's three layouts: data mode in
 * flow (inside an owner's ScrollView: every row mounted), data mode as its own scroller (the recycling engine; the rows
 * drawn before a layout), and children mode as its own scroller (the same engine over the keyed children). Test-renderer
 * counts, the same on every host; `LIST_RENDERS_TABLE=1` prints the table.
 */
import React from 'react';
import {ScrollView, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {themedElement} from '../../test/render';
import {useRowIndex} from '../internal/composition';
import {List} from './List';
import {ListItem} from './ListItem';
import * as listItemStyles from './ListItem.styles';

/** React Native sets ScrollView.Context for every ScrollView; the test renderer's mock does not, so the owner is provided here. */
const ScrollContext = (
  ScrollView as unknown as {
    Context: React.Context<{horizontal: boolean} | null>;
  }
).Context;

type Item = {id: string; title: string};
const itemsOf = (count: number, from = 0): Item[] =>
  Array.from({length: count}, (_, index) => ({
    id: `r${from + index}`,
    title: `Row ${from + index}`,
  }));
const ROWS = 200;

/** A row component that counts its renders (mounts included); it reads its row index, as ListItem does. */
function countingRow() {
  let renders = 0;
  function Row({item}: {item: Item}): React.JSX.Element {
    renders += 1;
    useRowIndex();
    return <ListItem label={item.title} />;
  }
  return {Row, renders: () => renders, reset: () => (renders = 0)};
}

type Layout = 'data in flow' | 'data own scroller' | 'children own scroller';

interface HarnessProps {
  layout: Layout;
  data: Item[];
  /** Data mode: the row drawer; `stable` reuses one function across renders, `inline` makes a new one each render. */
  renderItem: (item: Item) => React.ReactNode;
  /** Data mode: what the rows read beside their items. */
  extraData?: unknown;
  /** Children mode: the child elements (memoised by the caller, or new each render). */
  children?: React.ReactNode;
  tick: number;
}

function Harness({
  layout,
  data,
  renderItem,
  extraData,
  children,
  tick,
}: HarnessProps): React.JSX.Element {
  const list =
    layout === 'children own scroller' ? (
      <List>{children}</List>
    ) : (
      <List
        data={data}
        renderItem={renderItem}
        extraData={extraData}
        keyOf={item => item.id}
      />
    );
  return (
    <>
      <Text>{`tick ${tick}`}</Text>
      {layout === 'data in flow' ? (
        <ScrollContext.Provider value={{horizontal: false}}>
          {list}
        </ScrollContext.Provider>
      ) : (
        list
      )}
    </>
  );
}

interface Counts {
  mounted: number;
  /** Rows rendered again by a parent re-render with the same data and the same `renderItem` (or the same child elements). */
  parentStable: number;
  /** Rows rendered again by a parent re-render that passes a new `renderItem` (or new child elements). */
  parentInline: number;
  /** Rows rendered again (beyond the new row's mount) when one item is appended. */
  append: number;
  /** Rows rendered again when `extraData` changes (data mode; children mode has no extraData: 0). */
  extraData: number;
}

function measure(layout: Layout): Counts {
  const {Row, renders, reset} = countingRow();
  const data = itemsOf(ROWS);
  const stable = (item: Item) => <Row item={item} />;
  const childrenOf = (items: Item[]) =>
    items.map(item => <Row key={item.id} item={item} />);
  const stableChildren = childrenOf(data);
  const element = (props: Partial<HarnessProps> & {tick: number}) =>
    themedElement(
      <Harness
        layout={layout}
        data={props.data ?? data}
        renderItem={props.renderItem ?? stable}
        extraData={props.extraData}
        tick={props.tick}>
        {props.children ?? stableChildren}
      </Harness>,
    );
  let root: ReactTestRenderer | undefined;
  act(() => {
    root = renderer.create(element({tick: 0}));
  });
  const mounted = renders();
  reset();
  act(() => root!.update(element({tick: 1})));
  const parentStable = renders();
  reset();
  const appended = [...data, ...itemsOf(1, ROWS)];
  act(() =>
    root!.update(
      element({
        tick: 2,
        data: appended,
        children: [...stableChildren, ...childrenOf(itemsOf(1, ROWS))],
      }),
    ),
  );
  // The new row mounts once; windowed layouts may draw no more rows than before a layout.
  const append = Math.max(0, renders() - (layout === 'data in flow' ? 1 : 0));
  reset();
  // extraData: what the rows read beside their items changed, so every row is drawn again (data mode).
  act(() =>
    root!.update(element({tick: 3, data: appended, extraData: 'selected-r7'})),
  );
  // The recycling engine draws the visible rows in the input frame and the off-screen live rows one frame later.
  act(() => jest.runOnlyPendingTimers());
  const extraData = renders();
  reset();
  // Last: a new drawer (or new child elements) changes every row's props, and so would going back to the stable one.
  act(() =>
    root!.update(
      element({
        tick: 4,
        data: appended,
        extraData: 'selected-r7',
        renderItem: item => <Row item={item} />,
        children: childrenOf(appended),
      }),
    ),
  );
  const parentInline = renders();
  act(() => root!.unmount());
  return {mounted, parentStable, parentInline, append, extraData};
}

/**
 * Children mode with plain `ListItem` children the parent recreates each render (new elements, the same string props):
 * ListItem renders counted through its style hook. Its memo lets every row bail out, since its props are shallow-equal.
 */
function measurePlainChildren(): {mounted: number; parentRerender: number} {
  const hook = jest.spyOn(listItemStyles, 'useListItemStyles');
  const element = (tick: number) =>
    themedElement(
      <>
        <Text>{`tick ${tick}`}</Text>
        <List>
          {itemsOf(ROWS).map(item => (
            <ListItem key={item.id} label={item.title} />
          ))}
        </List>
      </>,
    );
  let root: ReactTestRenderer | undefined;
  act(() => {
    root = renderer.create(element(0));
  });
  const mounted = hook.mock.calls.length;
  hook.mockClear();
  act(() => root!.update(element(1)));
  const parentRerender = hook.mock.calls.length;
  hook.mockRestore();
  act(() => root!.unmount());
  return {mounted, parentRerender};
}

describe('List: rows rendered again', () => {
  const layouts: Layout[] = [
    'data in flow',
    'data own scroller',
    'children own scroller',
  ];
  const results = new Map<Layout, Counts>();
  let plain = {mounted: 0, parentRerender: 0};
  beforeAll(() => {
    for (const layout of layouts) {
      results.set(layout, measure(layout));
    }
    plain = measurePlainChildren();
    if (process.env.LIST_RENDERS_TABLE === '1') {
      const table = layouts
        .map(layout => {
          const counts = results.get(layout)!;
          return `${layout.padEnd(22)} mounted ${String(counts.mounted).padStart(3)}  parent re-render: stable ${String(counts.parentStable).padStart(3)}, inline ${String(counts.parentInline).padStart(3)}  append ${String(counts.append).padStart(3)}  extraData ${String(counts.extraData).padStart(3)}`;
        })
        .join('\n');
      process.stdout.write(
        `\nList rows rendered again (${ROWS} items)\n${table}\nchildren, plain ListItem elements recreated each render: mounted ${plain.mounted}  parent re-render ${plain.parentRerender}\n`,
      );
    }
  });

  it('children mode: plain ListItem elements recreated by the parent render no row again (ListItem is memoised)', () => {
    expect(plain.mounted).toBeGreaterThan(0);
    expect(plain.parentRerender).toBe(0);
  });

  it.each(layouts)(
    '%s: a parent re-render with the same data and a stable renderItem renders no row again',
    layout => {
      const counts = results.get(layout)!;
      expect(counts.mounted).toBeGreaterThan(0);
      expect(counts.parentStable).toBe(0);
    },
  );

  it.each(layouts)(
    '%s: appending an item renders no mounted row again',
    layout => {
      expect(results.get(layout)!.append).toBe(0);
    },
  );

  it('data in flow: a new renderItem each render still renders every row (keep renderItem stable, as with FlatList)', () => {
    expect(results.get('data in flow')!.parentInline).toBe(ROWS + 1);
  });

  it('data mode: a changed extraData draws every mounted row again (what the rows read beside their items)', () => {
    expect(results.get('data in flow')!.extraData).toBe(ROWS + 1);
    expect(results.get('data own scroller')!.extraData).toBe(
      results.get('data own scroller')!.mounted,
    );
    expect(results.get('children own scroller')!.extraData).toBe(0);
  });
});
