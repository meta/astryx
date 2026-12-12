// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * List's reorder hold (internal/reorderHold): while a row is mid-swipe (Android), a change of the rows' key order waits
 * for the swipe's end and applies in the render after it; content updates of rows still in the data pass at once.
 */
import React from 'react';
import {Platform, ScrollView} from 'react-native';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {
  heldRows,
  ListRowGestureContext,
  ListRowRetiredContext,
  useReorderHold,
  type ListRowGestures,
} from './internal/reorderHold';

type Row = {id: string; title: string};
const keyOf = (row: Row) => row.id;
const rows = (...keys: string[]): Row[] =>
  keys.map(id => ({id, title: id.toUpperCase()}));

let drawn: readonly Row[] = [];
let gestures: ListRowGestures | null = null;
function Harness({
  data,
  isEnabled = true,
}: {
  data: readonly Row[];
  isEnabled?: boolean;
}): React.JSX.Element {
  const hold = useReorderHold(data, keyOf, isEnabled);
  drawn = hold.rows;
  gestures = hold.gestures;
  return <>{null}</>;
}

function ids(list: readonly Row[]): string {
  return list.map(row => row.id).join(',');
}

describe('heldRows', () => {
  it('is null when the key order did not change', () => {
    const shown = rows('a', 'b');
    expect(
      heldRows(rows('a', 'b'), ['a', 'b'], {rows: shown, keys: ['a', 'b']}),
    ).toBeNull();
    expect(heldRows(rows('a'), ['a'], null)).toBeNull();
  });
  it('keeps the drawn order, takes the latest value of rows still there and keeps a removed row as drawn', () => {
    const shown = rows('a', 'b', 'c');
    const latest = [
      {id: 'c', title: 'C2'},
      {id: 'a', title: 'A2'},
      {id: 'd', title: 'D'},
    ];
    const held = heldRows(latest, ['c', 'a', 'd'], {
      rows: shown,
      keys: ['a', 'b', 'c'],
    })!;
    expect(held.map(row => `${row.id}:${row.title}`)).toEqual([
      'a:A2',
      'b:B',
      'c:C2',
    ]);
  });
});

describe('useReorderHold', () => {
  let tree: ReactTestRenderer;
  afterEach(() => act(() => tree.unmount()));

  it('passes every change through while no row is mid-swipe', () => {
    act(() => {
      tree = create(<Harness data={rows('a', 'b', 'c')} />);
    });
    act(() => tree.update(<Harness data={rows('c', 'a')} />));
    expect(ids(drawn)).toBe('c,a');
  });

  it('holds a reorder and a removal during a swipe and applies them in the render after it ends', () => {
    act(() => {
      tree = create(<Harness data={rows('a', 'b', 'c', 'd')} />);
    });
    let end: () => void = () => undefined;
    act(() => {
      end = gestures!.begin();
    });
    // Play Next on c (to the top), then b removed: the drawn order waits.
    act(() => tree.update(<Harness data={rows('c', 'a', 'b', 'd')} />));
    expect(ids(drawn)).toBe('a,b,c,d');
    act(() =>
      tree.update(
        <Harness
          data={[
            {id: 'c', title: 'C2'},
            {id: 'a', title: 'A'},
            {id: 'd', title: 'D'},
          ]}
        />,
      ),
    );
    expect(ids(drawn)).toBe('a,b,c,d');
    // Content passes at once.
    expect(drawn.find(row => row.id === 'c')!.title).toBe('C2');
    act(() => end());
    expect(ids(drawn)).toBe('c,a,d');
    // A second call of the same end changes nothing.
    act(() => end());
    expect(ids(drawn)).toBe('c,a,d');
  });

  it('waits for the last of two swipes', () => {
    act(() => {
      tree = create(<Harness data={rows('a', 'b')} />);
    });
    let first: () => void = () => undefined;
    let second: () => void = () => undefined;
    act(() => {
      first = gestures!.begin();
      second = gestures!.begin();
    });
    act(() => tree.update(<Harness data={rows('b', 'a')} />));
    act(() => first());
    expect(ids(drawn)).toBe('a,b');
    act(() => second());
    expect(ids(drawn)).toBe('b,a');
  });

  it('draws nothing again when a swipe ends with nothing held', () => {
    let renders = 0;
    function Counting({data}: {data: readonly Row[]}): React.JSX.Element {
      renders += 1;
      return <Harness data={data} />;
    }
    act(() => {
      tree = create(<Counting data={rows('a', 'b')} />);
    });
    const before = renders;
    let end: () => void = () => undefined;
    act(() => {
      end = gestures!.begin();
    });
    act(() => end());
    expect(renders).toBe(before);
    expect(ids(drawn)).toBe('a,b');
  });

  it('holds nothing where it is off (iOS)', () => {
    act(() => {
      tree = create(<Harness data={rows('a', 'b')} isEnabled={false} />);
    });
    act(() => {
      gestures!.begin();
    });
    act(() => tree.update(<Harness data={rows('b', 'a')} isEnabled={false} />));
    expect(ids(drawn)).toBe('b,a');
  });
});

describe('List', () => {
  it('gives its rows the swipe reporter in children and data mode', () => {
    const {List} = require('./List') as typeof import('./List');
    const {ListItem} = require('./ListItem') as typeof import('./ListItem');
    const seen: Array<ListRowGestures | null> = [];
    function Probe(): React.JSX.Element {
      seen.push(React.useContext(ListRowGestureContext));
      return <>{null}</>;
    }
    let tree!: ReactTestRenderer;
    act(() => {
      tree = create(
        <List>
          <ListItem key="a" label="A" startContent={<Probe />} />
        </List>,
      );
    });
    act(() =>
      tree.update(
        <List
          data={['a']}
          keyOf={item => item}
          renderItem={item => (
            <ListItem label={item} startContent={<Probe />} />
          )}
        />,
      ),
    );
    act(() => tree.unmount());
    expect(seen.length).toBeGreaterThanOrEqual(2);
    expect(
      seen.every(value => value !== null && typeof value.begin === 'function'),
    ).toBe(true);
  });
});

/** React Native's scroll view context (what List reads to draw in flow). */
const ScrollContext = (
  ScrollView as unknown as {
    Context: React.Context<{horizontal: boolean} | null>;
  }
).Context;

describe("List data mode during a hold: positions an app reads are the current data's", () => {
  type Seen = {index: number; retired: boolean};
  let latest: Map<string, Seen>;
  let listGestures: ListRowGestures | null;
  let tree: ReactTestRenderer;
  let restore: () => void;
  beforeEach(() => {
    latest = new Map();
    listGestures = null;
    restore = jest.replaceProperty(
      Platform,
      'OS',
      'android' as typeof Platform.OS,
    ).restore;
  });
  afterEach(() => {
    act(() => tree.unmount());
    restore();
  });
  function RowProbe({
    item,
    index,
  }: {
    item: Row;
    index: number;
  }): React.JSX.Element {
    listGestures = React.useContext(ListRowGestureContext);
    const retired = React.useContext(ListRowRetiredContext);
    latest.set(item.id, {index, retired});
    return <>{null}</>;
  }
  function draw(data: readonly Row[]): React.JSX.Element {
    const {List} = require('./List') as typeof import('./List');
    // In flow (inside a vertical scroller: a RowList), so every row is drawn in the test renderer.
    return (
      <ScrollContext.Provider value={{horizontal: false}}>
        <List
          data={data}
          keyOf={row => row.id}
          renderItem={(item, index) => <RowProbe item={item} index={index} />}
        />
      </ScrollContext.Provider>
    );
  }

  it('gives renderItem each row index in the current data while the drawn order is held, and an index-based handler acts on that row', () => {
    act(() => {
      tree = create(draw(rows('a', 'b', 'c', 'd')));
    });
    expect(listGestures).not.toBeNull();
    let end: () => void = () => undefined;
    act(() => {
      end = listGestures!.begin();
    });
    // c moves to the top during the swipe: drawn order a,b,c,d is held, the data is c,a,b,d.
    const data = rows('c', 'a', 'b', 'd');
    act(() => tree.update(draw(data)));
    expect(
      Object.fromEntries([...latest].map(([id, seen]) => [id, seen.index])),
    ).toEqual({c: 0, a: 1, b: 2, d: 3});
    // A full swipe on c fires remove(index) from the hold's render: the handler removes c, not what sits at its old place.
    const removed = data[latest.get('c')!.index]!.id;
    expect(removed).toBe('c');
    expect([...latest.values()].some(seen => seen.retired)).toBe(false);
    act(() => end());
    expect(latest.get('c')!.index).toBe(0);
  });

  it('a row removed from the data mid-swipe is drawn retired with its last index, so its swipe actions do not fire', () => {
    act(() => {
      tree = create(draw(rows('a', 'b', 'c')));
    });
    let end: () => void = () => undefined;
    act(() => {
      end = listGestures!.begin();
    });
    act(() => tree.update(draw(rows('a', 'c'))));
    expect(latest.get('b')).toEqual({index: 1, retired: true});
    expect(latest.get('c')).toEqual({index: 1, retired: false});
    expect(latest.get('a')).toEqual({index: 0, retired: false});
    act(() => end());
  });

  it("a retired row's swipe commit fires nothing (Item)", () => {
    const {Item} = require('../Item/Item') as typeof import('../Item/Item');
    const fired: string[] = [];
    const swipeActions = {
      trailing: [
        {
          label: 'Remove',
          onActivate: () => {
            fired.push('remove');
          },
          hasRemoval: true,
        },
      ],
    };
    function Probe({isRetired}: {isRetired: boolean}): React.JSX.Element {
      return (
        <ListRowRetiredContext.Provider value={isRetired}>
          <Item id="row" label="Row" swipeActions={swipeActions} />
        </ListRowRetiredContext.Provider>
      );
    }
    act(() => {
      tree = create(<Probe isRetired />);
    });
    const element = () =>
      tree.root.findAll(
        node =>
          Array.isArray(node.props.accessibilityActions) &&
          typeof node.props.onAccessibilityAction === 'function',
      )[0]!;
    const name = (
      element().props.accessibilityActions as Array<{name: string}>
    )[0]!.name;
    act(() =>
      element().props.onAccessibilityAction({nativeEvent: {actionName: name}}),
    );
    expect(fired).toEqual([]);
    act(() => tree.update(<Probe isRetired={false} />));
    act(() =>
      element().props.onAccessibilityAction({nativeEvent: {actionName: name}}),
    );
    expect(fired).toEqual(['remove']);
  });
});
