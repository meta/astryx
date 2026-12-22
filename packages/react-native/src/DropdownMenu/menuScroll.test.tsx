// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A drawn menu taller than its room (the largest text sizes, a long menu) scrolls and shows it can: the rows' scroll view
 * scrolls and flashes its indicator once the overflow is known, so the rows below the fold are reachable, not missing.
 * A menu that fits does not scroll.
 */
import React from 'react';
import {StyleSheet} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {boundOpacity, captureNativeScroll} from '../../test/nativeScroll';
import {findByTestID, press, queryByTestID} from '../../test/tree';
import {DropdownMenu} from './DropdownMenu';
import {
  besideRowsHeight,
  MENU_ROOM_SLACK,
  rowsRoom,
} from './internal/MenuSurface';
import {snapRowsCap} from './internal/MenuViews';
import {surfacePosition} from '../Popover/internal/anchored';

jest.mock('../internal/nativeDriver', () => ({
  ...jest.requireActual('../internal/nativeDriver'),
  USE_NATIVE_DRIVER: false,
}));

const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  jest.useRealTimers();
});

const ITEMS = [
  {label: 'Rename'},
  {label: 'Duplicate'},
  {label: 'Move to folder'},
  {label: 'Delete'},
];

function openWithRoom(room: number): {
  tree: ReactTestRenderer;
  scroll: ReactTestInstance;
} {
  const tree = renderWithTheme(
    <DropdownMenu
      id="m"
      button={{label: 'Actions'}}
      items={ITEMS}
      menuMaxHeight={room}
    />,
  );
  mounted.push(tree);
  press(findByTestID(tree.root, 'm'));
  const scroll = tree.root.findAll(
    node =>
      node.props.testID === 'm-menu-scroll' &&
      typeof node.props.onContentSizeChange === 'function',
  )[0];
  expect(scroll).toBeDefined();
  return {tree, scroll: scroll!};
}

it('rows taller than the room: the panel scrolls, keeps its indicator, and flashes it once', () => {
  jest.useFakeTimers();
  const {tree, scroll} = openWithRoom(120);
  const flash = jest.fn();
  const instance = scroll.instance as {
    flashScrollIndicators?: () => void;
  } | null;
  if (instance) {
    instance.flashScrollIndicators = flash;
  }
  act(() => scroll.props.onContentSizeChange(240, 400));
  const after = tree.root.findAll(
    node =>
      node.props.testID === 'm-menu-scroll' &&
      typeof node.props.onContentSizeChange === 'function',
  )[0]!;
  expect(after.props.scrollEnabled).toBe(true);
  expect(after.props.showsVerticalScrollIndicator).toBe(true);
  expect(after.props.persistentScrollbar).toBe(true);
  act(() => jest.advanceTimersByTime(300));
  if (instance) {
    expect(flash).toHaveBeenCalledTimes(1);
  }
});

it('rows that fit: no scrolling, no flash', () => {
  jest.useFakeTimers();
  const {tree, scroll} = openWithRoom(600);
  const flash = jest.fn();
  const instance = scroll.instance as {
    flashScrollIndicators?: () => void;
  } | null;
  if (instance) {
    instance.flashScrollIndicators = flash;
  }
  act(() => scroll.props.onContentSizeChange(240, 200));
  const after = tree.root.findAll(
    node =>
      node.props.testID === 'm-menu-scroll' &&
      typeof node.props.onContentSizeChange === 'function',
  )[0]!;
  expect(after.props.scrollEnabled).toBe(false);
  act(() => jest.advanceTimersByTime(300));
  expect(flash).not.toHaveBeenCalled();
});

it('a static cue shows rows remain below: the bottom edge fades, thinning natively over its own height to clear at the end', () => {
  const capture = captureNativeScroll();
  try {
    const {tree, scroll} = openWithRoom(120);
    act(() => scroll.props.onContentSizeChange(240, 400));
    const fade = () => findByTestID(tree.root, 'm-menu-fade');
    // No JavaScript scroll handler: the offset is mapped natively onto the fade's value.
    const live = tree.root.findAll(
      node =>
        node.props.testID === 'm-menu-scroll' &&
        typeof node.props.onContentSizeChange === 'function',
    )[0]!;
    expect(live.props.onScroll).toBeUndefined();
    expect(live.props.scrollEventThrottle).toBe(16);
    expect(
      capture.mappings.filter(m => m.isAttached && m.y !== undefined),
    ).toHaveLength(1);
    const end = 400 - snapRowsCap(120, 400, []);
    // At the start and in the middle: the full fade.
    expect(boundOpacity(fade())).toBe(1);
    act(() => capture.scrollTo({y: end / 2}));
    expect(boundOpacity(fade())).toBe(1);
    // Within the fade's own height (24 dp) of the end: part-way; at the end: clear (still mounted, nothing renders).
    act(() => capture.scrollTo({y: end - 12}));
    expect(boundOpacity(fade())).toBeCloseTo(0.5);
    act(() => capture.scrollTo({y: end}));
    expect(boundOpacity(fade())).toBe(0);
    act(() => capture.scrollTo({y: 40}));
    expect(boundOpacity(fade())).toBe(1);
  } finally {
    capture.restore();
  }
});

it('rows that fit: no fade', () => {
  const {tree, scroll} = openWithRoom(600);
  act(() => scroll.props.onContentSizeChange(240, 200));
  expect(queryByTestID(tree.root, 'm-menu-fade')).toBeNull();
});

describe('placement: the whole panel fits the roomier side, attached to its trigger', () => {
  it("the rows' room is the side's room less what the panel draws besides the rows (never under one row)", () => {
    expect(besideRowsHeight(null, 100)).toBe(0);
    expect(besideRowsHeight(160, 100)).toBe(60);
    expect(rowsRoom(undefined, 60)).toBeUndefined();
    expect(rowsRoom(400, 60)).toBe(400 - 60 - MENU_ROOM_SLACK);
    expect(rowsRoom(50, 60)).toBeGreaterThan(0);
  });
  it('a hanging panel above its trigger in a layer is held by its bottom edge at the gap; below, and non-hanging, by its top', () => {
    const placed = {left: 20, top: 100};
    expect(
      surfacePosition({
        placed,
        side: 'above',
        hangs: true,
        hostHeight: 800,
        anchorTop: 500,
        gap: 4,
      }),
    ).toEqual({left: 20, bottom: 304});
    expect(
      surfacePosition({
        placed,
        side: 'below',
        hangs: true,
        hostHeight: 800,
        anchorTop: 500,
        gap: 4,
      }),
    ).toEqual({left: 20, top: 100});
    expect(
      surfacePosition({
        placed,
        side: 'above',
        hangs: false,
        hostHeight: 800,
        anchorTop: 500,
        gap: 4,
      }),
    ).toEqual({left: 20, top: 100});
    expect(
      surfacePosition({
        placed,
        side: 'above',
        hangs: true,
        hostHeight: undefined,
        anchorTop: 500,
        gap: 4,
      }),
    ).toEqual({left: 20, top: 100});
  });
});

describe("the rows' cap settles when a sub-level is open (review: measured on one level)", () => {
  /** One layout pass of a panel showing one level: what it draws besides its rows plus its rows (capped). */
  const pass = (level: {beside: number; content: number}, cap: number) => {
    const rows = Math.min(level.content, cap);
    return {panel: level.beside + rows, rows};
  };
  const ROOM = 300;
  const root = {beside: 20, content: 120}; // fits its cap
  const sub = {beside: 70, content: 600}; // back row + heading; overflows
  it('measuring the active level (the sub-level) settles at room − what it draws besides its rows, and stays there', () => {
    let cap = rowsRoom(ROOM, 0)!;
    const caps: number[] = [];
    for (let i = 0; i < 6; i++) {
      const shown = pass(sub, cap);
      cap = rowsRoom(ROOM, besideRowsHeight(shown.panel, shown.rows))!;
      caps.push(cap);
    }
    expect(caps.slice(1)).toEqual(
      Array(5).fill(ROOM - sub.beside - MENU_ROOM_SLACK),
    );
  });
  it("pairing the panel (active level) with the ROOT level's rows (a miswiring) would not settle", () => {
    let cap = rowsRoom(ROOM, 0)!;
    const caps: number[] = [];
    for (let i = 0; i < 6; i++) {
      const panel = pass(sub, cap).panel;
      const rootRows = pass(root, cap).rows;
      cap = rowsRoom(ROOM, besideRowsHeight(panel, rootRows))!;
      caps.push(cap);
    }
    expect(new Set(caps.slice(2)).size).toBeGreaterThan(1);
  });
});

describe('an overflowing menu ends its first view part-way through a row (as native iOS), so more rows read as below', () => {
  const rows = [
    {y: 8, height: 100},
    {y: 108, height: 140},
    {y: 248, height: 100},
    {y: 348, height: 100},
  ];
  it('snaps the cap to whole rows plus half of the next', () => {
    // Cap 300: halfway points are 58, 178, 298, 398 — the last that fits is 298 (half of the third row).
    expect(snapRowsCap(300, 448, rows)).toBe(298);
    // Cap 250: 178 (half of the second row).
    expect(snapRowsCap(250, 448, rows)).toBe(178);
  });
  it('keeps the cap when the rows fit, when no half-row fits, or without frames', () => {
    expect(snapRowsCap(500, 448, rows)).toBe(500);
    expect(snapRowsCap(50, 448, rows)).toBe(50);
    expect(snapRowsCap(300, 448, [])).toBe(300);
  });
  it('in a menu: the rows report their frames and the scroll view takes the snapped height', () => {
    const {tree, scroll} = openWithRoom(300);
    const reported = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        node.props.accessibilityRole === 'menuitem' &&
        typeof node.props.onLayout === 'function',
    );
    expect(reported.length).toBe(ITEMS.length);
    act(() =>
      reported.forEach((row, i) =>
        row.props.onLayout({
          nativeEvent: {
            layout: {x: 0, y: rows[i]!.y, width: 240, height: rows[i]!.height},
          },
        }),
      ),
    );
    act(() => scroll.props.onContentSizeChange(240, 448));
    const live = tree.root.findAll(
      node =>
        node.props.testID === 'm-menu-scroll' &&
        typeof node.props.onContentSizeChange === 'function',
    )[0]!;
    expect(StyleSheet.flatten(live.props.style)).toMatchObject({height: 298});
  });
  it("rows inside a group reach the snap at the group's offset — reported before the group lays out, and again when it moves", () => {
    const tree = renderWithTheme(
      <DropdownMenu
        id="m"
        button={{label: 'Actions'}}
        menuMaxHeight={300}
        items={[
          {
            type: 'section',
            id: 'g',
            title: 'Sort by',
            items: [
              {label: 'Name'},
              {label: 'Date'},
              {label: 'Size'},
              {label: 'Kind'},
            ],
          },
        ]}
      />,
    );
    mounted.push(tree);
    press(findByTestID(tree.root, 'm'));
    const rowsIn = () =>
      tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.accessibilityRole === 'menuitem' &&
          typeof node.props.onLayout === 'function',
      );
    // The section's group view: the host view that lays out the rows (the nearest ancestor of a row with an onLayout).
    const group = () => {
      let node = rowsIn()[0]!.parent;
      while (
        node &&
        !(
          typeof node.type === 'string' &&
          typeof node.props.onLayout === 'function' &&
          node.props.accessible === false
        )
      ) {
        node = node.parent;
      }
      return node!;
    };
    const live = () =>
      tree.root.findAll(
        node =>
          node.props.testID === 'm-menu-scroll' &&
          typeof node.props.onContentSizeChange === 'function',
      )[0]!;
    // Rows (relative to the group: below its 30 pt title) lay out BEFORE the group.
    const relative = [
      {y: 30, height: 100},
      {y: 130, height: 100},
      {y: 230, height: 100},
      {y: 330, height: 100},
    ];
    act(() =>
      rowsIn().forEach((row, i) =>
        row.props.onLayout({
          nativeEvent: {
            layout: {
              x: 0,
              y: relative[i]!.y,
              width: 240,
              height: relative[i]!.height,
            },
          },
        }),
      ),
    );
    act(() =>
      group().props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 240, height: 430}},
      }),
    );
    act(() => live().props.onContentSizeChange(240, 430));
    // Midpoints 80, 180, 280, 380: the last under 300 is 280.
    expect(StyleSheet.flatten(live().props.style)).toMatchObject({height: 280});
    // The group moves down 40 (something above grew): the rows' absolute midpoints become 120, 220, 320 → 220.
    act(() =>
      group().props.onLayout({
        nativeEvent: {layout: {x: 0, y: 40, width: 240, height: 430}},
      }),
    );
    act(() => live().props.onContentSizeChange(240, 470));
    expect(StyleSheet.flatten(live().props.style)).toMatchObject({height: 220});
  });
});
