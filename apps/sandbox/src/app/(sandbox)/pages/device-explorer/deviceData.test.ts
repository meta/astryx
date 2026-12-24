// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';

import {
  PRESETS,
  coverage,
  decodeTable,
  describeReach,
  deviceKey,
  facetsFromKey,
  splitWords,
  type RawTable,
} from './deviceData';

const phone = PRESETS.find(p => p.id === 'phone')!.facets;
const remote = PRESETS.find(p => p.id === 'remote')!.facets;

const RAW: RawTable = {
  source: {contracts: 'test', op: 'test'},
  facets: {
    pointer: ['none', 'coarse'],
    keys: ['none', '2d'],
    buttons: ['none', 'select+back'],
    rotary: ['0'],
    voice: ['0'],
    scanning: ['0'],
    screen: ['phone', 'large-far'],
  },
  components: ['Button'],
  devices: {
    [deviceKey(phone)]: {c: [0], d: 0},
    [deviceKey(remote)]: {c: [1], d: 1},
  },
  strings: [
    'Button',
    'targeted: pointer',
    'Activation',
    'direct-press',
    'pick direct-press',
    'unreachable: no select',
    'targeted: the device points at it',
    null,
  ],
  choices: [
    {slot: 2, pick: 3, trace: [4]},
    {slot: 2, pick: 7, trace: []},
  ],
  cells: [
    {
      component: 0,
      reach: 1,
      floor: true,
      complete: true,
      choices: [0],
      missing: [],
    },
    {
      component: 0,
      reach: 5,
      floor: false,
      complete: false,
      choices: [1],
      missing: [{slot: 2, why: [5]}],
    },
  ],
  whole: [
    {floor_ok: true, screen_reach: 6, needs: [], notes: []},
    {
      floor_ok: true,
      screen_reach: 6,
      needs: [{need: 2, met: false, by: [], remedy: 7}],
      notes: [],
    },
  ],
};

describe('device explorer data', () => {
  it('round-trips a device key through its facets', () => {
    expect(facetsFromKey(deviceKey(phone))).toEqual(phone);
  });

  it('expands a device into its component results', () => {
    const table = decodeTable(RAW);
    const result = table.resolve(phone)!;
    expect(result.floorOk).toBe(true);
    expect(result.components[0]).toMatchObject({
      component: 'Button',
      floor: true,
      picks: [
        {
          slot: 'Activation',
          pick: 'direct-press',
          trace: ['pick direct-press'],
        },
      ],
    });
    expect(table.resolve(remote)!.components[0].picks[0].pick).toBeNull();
  });

  it('returns null for a device the table does not hold', () => {
    expect(decodeTable(RAW).resolve({...phone, rotary: '1'})).toBeNull();
  });

  it('counts coverage per component and per device', () => {
    expect(coverage(RAW)).toEqual({
      devices: 2,
      perComponent: [{component: 'Button', resolves: 1, unsupported: 1}],
      byCount: [1, 1],
      wholeDevices: 1,
    });
  });

  it('words reach lines and names plainly', () => {
    expect(describeReach('targeted: pointer, focus2d')).toBe(
      'Operated by pointing at it, arrow keys (focus moves in two dimensions).',
    );
    expect(describeReach('unreachable: no select')).toBe(
      'No input can reach it: no select.',
    );
    expect(splitWords('FocusIndication')).toBe('Focus indication');
    expect(splitWords('hover-overlay+press-overlay')).toBe(
      'Hover overlay and press overlay',
    );
  });
});
