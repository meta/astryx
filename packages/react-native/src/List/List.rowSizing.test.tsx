// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * List data mode's `itemHeight` (one number, or each item's exact row height) and `itemType` (row kinds kept in their
 * own recycled views) reach the recycling engine, are typed per item, and sit in the List contract; a screen's
 * Animated scroller style renders the List's own scroller as an Animated.ScrollView.
 */
import React from 'react';
import {Animated, ScrollView, Text} from 'react-native';
import {renderWithTheme} from '../../test/render';
import {Recycler} from '../internal/recycler/Recycler';
import {LIST_CONTRACT} from './List.contract';
import {List} from './List';

type Row =
  {kind: 'header'; id: string} | {kind: 'photos'; id: string; cells: number};
const ROWS: Row[] = [
  {kind: 'header', id: 'm0'},
  {kind: 'photos', id: 'p0', cells: 3},
  {kind: 'photos', id: 'p1', cells: 5},
  {kind: 'header', id: 'm1'},
  {kind: 'photos', id: 'p2', cells: 7},
];
// Typed per item: `row.cells` needs the narrowing on `row.kind` (a row typed `unknown` would not compile).
const heightOf = (row: Row) => (row.kind === 'header' ? 44 : 390 / row.cells);
const typeOf = (row: Row) => row.kind;
const draw = (row: Row) => <Text>{row.id}</Text>;

describe('List itemHeight and itemType', () => {
  it('pass the height function and the row type to the engine in data mode', () => {
    const tree = renderWithTheme(
      <List
        id="list"
        data={ROWS}
        keyOf={row => row.id}
        itemHeight={heightOf}
        itemType={typeOf}
        renderItem={draw}
      />,
    );
    const engine = tree.root.findByType(Recycler);
    expect(engine.props.itemHeight).toBe(heightOf);
    expect(engine.props.typeOf).toBe(typeOf);
    // Inline callbacks infer the item type too.
    renderWithTheme(
      <List
        id="list"
        data={ROWS}
        itemHeight={row => (row.kind === 'header' ? 44 : row.cells * 10)}
        itemType={row => row.kind}
        renderItem={draw}
      />,
    );
  });

  it('one fixed number is unchanged and no type means one kind', () => {
    const engine = renderWithTheme(
      <List id="list" data={ROWS} itemHeight={56} renderItem={draw} />,
    ).root.findByType(Recycler);
    expect(engine.props.itemHeight).toBe(56);
    expect(engine.props.typeOf).toBeUndefined();
  });

  it('are recorded in the List contract as library additions', () => {
    expect(LIST_CONTRACT.core.itemHeight).toEqual({
      kind: 'named',
      required: false,
    });
    expect(LIST_CONTRACT.core.itemType).toEqual({
      kind: 'named',
      required: false,
    });
    expect(LIST_CONTRACT.divergesFromUpstream).toEqual(
      expect.arrayContaining(['itemHeight', 'itemType']),
    );
  });

  it("a scrollProps style with Animated values renders the List's own scroller as an Animated.ScrollView; a plain style does not", () => {
    const scale = new Animated.Value(1);
    const animated = renderWithTheme(
      <List
        id="list"
        data={ROWS}
        itemHeight={heightOf}
        renderItem={draw}
        scrollProps={{style: {transform: [{scale}, {translateY: scale}]}}}
      />,
    );
    expect(animated.root.findAllByType(Animated.ScrollView)).toHaveLength(1);
    // Still the one native scroll view, with the list role and the screen's props.
    expect(animated.root.findAllByType(ScrollView)).toHaveLength(1);
    expect(animated.root.findByType(ScrollView).props.accessibilityRole).toBe(
      'list',
    );
    const plain = renderWithTheme(
      <List
        id="list"
        data={ROWS}
        itemHeight={heightOf}
        renderItem={draw}
        scrollProps={{style: {opacity: 1}}}
      />,
    );
    expect(plain.root.findAllByType(Animated.ScrollView)).toHaveLength(0);
  });
});
