// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file labelRoom.test.ts
 * @input Uses vitest and labelRoom
 * @output Tests that the store keeps the largest room per edge, keeps its
 *   snapshots while their values stay the same, takes a removed axis's room
 *   away only after a replacement in the same task fails to come, and that
 *   the inset helpers clamp each edge between its base and its cap
 * @position Colocated test for labelRoom.ts
 */

import {scaleBand} from 'd3-scale';
import {describe, expect, it, vi} from 'vitest';
import {
  applyLabelRooms,
  createLabelRoomStore,
  labelRoomCaps,
  SIDE_PLAN_MARGIN,
  sideAxisPlotHeight,
  sideBandCenters,
  type AxisLabelReport,
} from './labelRoom';

const BASE = {top: 24, right: 24, bottom: 32, left: 48};

function report(
  edge: AxisLabelReport['edge'],
  room: number,
  text = 'x',
): AxisLabelReport {
  return {
    edge,
    room,
    targets: [
      {key: `${edge}-${text}`, box: {x: 0, y: 0, width: 1, height: 1}, text},
    ],
  };
}

describe('createLabelRoomStore (FR9, DEC-8)', () => {
  it('keeps the largest room per edge', () => {
    const store = createLabelRoomStore();
    store.set('a', report('bottom', 40));
    store.set('b', report('bottom', 60));
    store.set('c', report('left', 70));
    expect(store.getRooms()).toEqual({bottom: 60, left: 70});
  });

  it('keeps the same snapshots while the values stay the same', () => {
    const store = createLabelRoomStore();
    store.set('a', report('bottom', 40));
    const rooms = store.getRooms();
    const targets = store.getTargets();
    store.set('a', report('bottom', 40));
    expect(store.getRooms()).toBe(rooms);
    expect(store.getTargets()).toBe(targets);
    store.set('a', report('bottom', 41));
    expect(store.getRooms()).not.toBe(rooms);
  });

  it('keeps a report its axis replaces in the same task', async () => {
    const store = createLabelRoomStore();
    const listener = vi.fn();
    store.set('a', report('bottom', 40));
    store.subscribe(listener);
    const rooms = store.getRooms();
    store.remove('a');
    store.set('a', report('bottom', 40));
    await Promise.resolve();
    expect(store.getRooms()).toBe(rooms);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('takes an unmounted axis room and targets away', async () => {
    const store = createLabelRoomStore();
    store.set('a', report('bottom', 40));
    store.set('b', report('bottom', 60));
    store.remove('b');
    await Promise.resolve();
    expect(store.getRooms()).toEqual({bottom: 40});
    expect(store.getTargets().map(target => target.text)).toEqual(['x']);
    store.remove('a');
    await Promise.resolve();
    expect(store.getRooms()).toEqual({});
    expect(store.getTargets()).toEqual([]);
  });

  it('stops notifying an unsubscribed listener', () => {
    const store = createLabelRoomStore();
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    unsubscribe();
    store.set('a', report('top', 30));
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('labelRoomCaps and applyLabelRooms (FR9, DEC-7)', () => {
  it('caps each edge at the larger of its base and its share', () => {
    expect(labelRoomCaps(BASE, 300, 600)).toEqual({
      top: 75,
      bottom: 75,
      left: 180,
      right: 180,
    });
    expect(labelRoomCaps({...BASE, bottom: 120}, 300, 100).bottom).toBe(120);
    expect(labelRoomCaps(BASE, 100, 100)).toEqual({
      top: 25,
      bottom: 32,
      left: 48,
      right: 30,
    });
  });

  it('keeps the base when no category axis reports', () => {
    const caps = labelRoomCaps(BASE, 300, 600);
    expect(applyLabelRooms(BASE, {}, caps)).toBe(BASE);
  });

  it('grows an edge to its room, never below its base and never above its cap', () => {
    const caps = labelRoomCaps(BASE, 300, 600);
    expect(applyLabelRooms(BASE, {bottom: 50}, caps)).toEqual({
      ...BASE,
      bottom: 50,
    });
    expect(applyLabelRooms(BASE, {bottom: 10, left: 400}, caps)).toEqual({
      ...BASE,
      bottom: 32,
      left: 180,
    });
  });
});

describe('sideAxisPlotHeight (FR5, PR1)', () => {
  const caps = labelRoomCaps(BASE, 300, 600);
  const allowance = {top: 0, bottom: 0};

  it('keeps the base inset of a top or bottom edge without a category axis', () => {
    expect(
      sideAxisPlotHeight({height: 300, base: BASE, caps, rooms: {}, allowance}),
    ).toBe(300 - 24 - 32 - SIDE_PLAN_MARGIN);
  });

  it('takes the cap of a top or bottom edge with a category axis, whatever its room', () => {
    for (const room of [0, 40, 75]) {
      expect(
        sideAxisPlotHeight({
          height: 300,
          base: BASE,
          caps,
          rooms: {bottom: room, left: 90},
          allowance,
        }),
      ).toBe(300 - 24 - 75 - SIDE_PLAN_MARGIN);
    }
  });

  it('stays below the drawn plot height when each room equals its cap', () => {
    const planned = sideAxisPlotHeight({
      height: 300,
      base: BASE,
      caps,
      rooms: {top: caps.top, bottom: caps.bottom},
      allowance,
    });
    expect(planned).toBeLessThan(300 - caps.top - caps.bottom);
  });

  it('subtracts the title allowance and never goes below zero', () => {
    expect(
      sideAxisPlotHeight({
        height: 300,
        base: BASE,
        caps,
        rooms: {top: 10, bottom: 10},
        allowance: {top: 0, bottom: 24},
      }),
    ).toBe(300 - 75 - 75 - 24 - SIDE_PLAN_MARGIN);
    expect(
      sideAxisPlotHeight({
        height: 40,
        base: BASE,
        caps,
        rooms: {bottom: 10},
        allowance,
      }),
    ).toBe(0);
  });
});

describe('sideBandCenters (FR5, PR1)', () => {
  const ROWS = ['a', 'b', 'c', 'd', 'e', 'f'];

  it('gives the same planned centers at every drawn height', () => {
    // Two drawn heights a sub-pixel apart, one fixed planned height: the
    // planned centers, and the fit decisions made from them, do not change.
    const planHeight = 83.9999988;
    const first = scaleBand<string>().domain(ROWS).range([0, 83.9999988]);
    const second = scaleBand<string>().domain(ROWS).range([0, 84.0839987988]);
    expect(sideBandCenters(first, planHeight)).toEqual(
      sideBandCenters(second, planHeight),
    );
  });

  it('places each planned center by the band layout of the planned height', () => {
    const scale = scaleBand<string>().domain(ROWS).range([0, 300]).padding(0.2);
    const oracle = scaleBand<string>()
      .domain(ROWS)
      .range([0, 120])
      .padding(0.2);
    expect(sideBandCenters(scale, 120)).toEqual(
      ROWS.map(row => (oracle(row) ?? 0) + oracle.bandwidth() / 2),
    );
  });

  it('keeps a reversed band direction', () => {
    const scale = scaleBand<string>().domain(ROWS).range([300, 0]);
    const centers = sideBandCenters(scale, 60);
    expect(centers[0]).toBe(55);
    expect(centers.at(-1)).toBe(5);
  });
});
