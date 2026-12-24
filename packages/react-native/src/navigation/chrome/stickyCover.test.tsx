// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The cover a pinned sticky header puts over list rows, for assistive technology (chrome/stickyCover): the edge the
 * screen's headers publish and the rows that leave the accessibility order under it.
 */
import React from 'react';
import {Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {
  ScreenCell,
  StickyCoverContext,
  StickyHeaderRowContext,
  createStickyCover,
  isCoveredRow,
} from './stickyCover';

function mount(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(element);
  });
  return tree!;
}

const cellHost = (tree: ReactTestRenderer, label: string): ReactTestInstance =>
  tree.root.find(
    n =>
      (n.type as unknown) === 'View' &&
      n.findAll(t => t.props.children === label).length > 0 &&
      typeof n.props.onLayout === 'function',
  );
const hidden = (node: ReactTestInstance) =>
  node.props.importantForAccessibility === 'no-hide-descendants' &&
  node.props.accessibilityElementsHidden === true;

describe('isCoveredRow (pure)', () => {
  it('a row is covered only when it ends at or above the pinned edge; a partly covered row and an unpinned header cover nothing', () => {
    expect(isCoveredRow(0, 100, 100)).toBe(true);
    expect(isCoveredRow(0, 100, 99)).toBe(false);
    expect(isCoveredRow(0, 100, null)).toBe(false);
    expect(isCoveredRow(50, 0, 100)).toBe(false);
  });
});

describe('createStickyCover', () => {
  it('holds the edge furthest down among pinned headers, and drops a header that unpins', () => {
    const cover = createStickyCover();
    const seen: Array<number | null> = [];
    const off = cover.subscribe(() => seen.push(cover.bottom()));
    const a = {};
    const b = {};
    cover.publish(a, 300);
    cover.publish(b, 500);
    cover.publish(b, 500); // unchanged: no notice
    cover.publish(b, null);
    cover.publish(a, null);
    expect(seen).toEqual([300, 500, 300, null]);
    off();
  });
});

describe('ScreenCell', () => {
  it('leaves the order while a pinned header covers the whole row, comes back when it unpins, and passes the layout on', () => {
    const cover = createStickyCover();
    const onLayout = jest.fn();
    const tree = mount(
      <StickyCoverContext.Provider value={cover}>
        <ScreenCell style={{}} onLayout={onLayout}>
          <Text>row</Text>
        </ScreenCell>
      </StickyCoverContext.Provider>,
    );
    act(() =>
      cellHost(tree, 'row').props.onLayout({
        nativeEvent: {layout: {x: 0, y: 100, width: 390, height: 80}},
      }),
    );
    expect(onLayout).toHaveBeenCalledTimes(1);
    expect(hidden(cellHost(tree, 'row'))).toBe(false);
    act(() => cover.publish({}, 179)); // covers part of it
    expect(hidden(cellHost(tree, 'row'))).toBe(false);
    const header = {};
    act(() => cover.publish(header, 180));
    expect(hidden(cellHost(tree, 'row'))).toBe(true);
    act(() => cover.publish(header, null));
  });

  it('a row inside a sticky header (a section header that pins) is never hidden, and outside a stack screen nothing is', () => {
    const cover = createStickyCover();
    const tree = mount(
      <>
        <StickyCoverContext.Provider value={cover}>
          <StickyHeaderRowContext.Provider value={true}>
            <ScreenCell style={{}}>
              <Text>section</Text>
            </ScreenCell>
          </StickyHeaderRowContext.Provider>
        </StickyCoverContext.Provider>
        <ScreenCell style={{}}>
          <Text>plain</Text>
        </ScreenCell>
      </>,
    );
    for (const label of ['section', 'plain']) {
      act(() =>
        cellHost(tree, label).props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 40}},
        }),
      );
    }
    act(() => cover.publish({}, 1000));
    expect(hidden(cellHost(tree, 'section'))).toBe(false);
    expect(hidden(cellHost(tree, 'plain'))).toBe(false);
  });
});
