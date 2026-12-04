// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';

import {
  WIDE_SHOT_CAP,
  baselineUpdates,
  blockingSummary,
  capShots,
  decideBlocking,
} from './blocking.mjs';

const hash = n => String(n).repeat(64).slice(0, 64);
const shot = (key, n, component = key.split('-')[1]) => [
  key,
  {sha256: hash(n), component},
];
const manifestOf = (...entries) => ({shots: Object.fromEntries(entries)});
const verdictOf = (...keys) => ({
  changes: keys.map(key => ({key, component: 'X', diffPixels: 10})),
});

describe('decideBlocking (spec:AST-030 FR12)', () => {
  const base = manifestOf(shot('core-a--x__l', 1), shot('core-b--x__l', 1));

  it("fails a shot the pull request's own change moves", () => {
    const decision = decideBlocking({
      verdict: verdictOf('core-a--x__l'),
      manifest: manifestOf(shot('core-a--x__l', 2)),
      updatedBaselines: baselineUpdates(base, base),
      mainReport: null,
    });
    expect(decision.blocks).toBe(true);
    expect(decision.own.map(entry => entry.key)).toEqual(['core-a--x__l']);
  });

  it("passes the same move when the pull request updates that shot's baseline", () => {
    const head = manifestOf(shot('core-a--x__l', 2), shot('core-b--x__l', 1));
    const decision = decideBlocking({
      verdict: verdictOf('core-a--x__l'),
      manifest: manifestOf(shot('core-a--x__l', 3)),
      updatedBaselines: baselineUpdates(base, head),
      mainReport: null,
    });
    expect(decision.blocks).toBe(false);
    expect(decision.baselineUpdated.map(entry => entry.key)).toEqual([
      'core-a--x__l',
    ]);
  });

  it('reports drift already on main with the same new image, and fails it moved to a different image', () => {
    const mainReport = {
      verdict: verdictOf('core-a--x__l'),
      manifest: manifestOf(shot('core-a--x__l', 7)),
    };
    const same = decideBlocking({
      verdict: verdictOf('core-a--x__l'),
      manifest: manifestOf(shot('core-a--x__l', 7)),
      updatedBaselines: new Set(),
      mainReport,
    });
    expect(same.blocks).toBe(false);
    expect(same.mainDrift.map(entry => entry.key)).toEqual(['core-a--x__l']);
    const different = decideBlocking({
      verdict: verdictOf('core-a--x__l'),
      manifest: manifestOf(shot('core-a--x__l', 8)),
      updatedBaselines: new Set(),
      mainReport,
    });
    expect(different.blocks).toBe(true);
    expect(different.own.map(entry => entry.key)).toEqual(['core-a--x__l']);
  });

  it("counts a shot main did not change as the pull request's own, and every shot as own without a report", () => {
    const mainReport = {
      verdict: verdictOf('core-b--x__l'),
      manifest: manifestOf(shot('core-b--x__l', 7)),
    };
    const decision = decideBlocking({
      verdict: verdictOf('core-a--x__l'),
      manifest: manifestOf(shot('core-a--x__l', 7)),
      updatedBaselines: new Set(),
      mainReport,
    });
    expect(decision.own.map(entry => entry.key)).toEqual(['core-a--x__l']);
    expect(decision.mainReportRead).toBe(true);
    const unread = decideBlocking({
      verdict: verdictOf('core-b--x__l'),
      manifest: manifestOf(shot('core-b--x__l', 7)),
      updatedBaselines: new Set(),
      mainReport: null,
    });
    expect(unread.own).toHaveLength(1);
    expect(blockingSummary(unread, {enforced: false})).toContain(
      'could not be read',
    );
  });

  it('carries the shots beyond the cap as reported only', () => {
    const decision = decideBlocking({
      verdict: {changes: [], context: {beyondCap: ['core-z--x__l']}},
      manifest: manifestOf(),
      updatedBaselines: new Set(),
      mainReport: null,
    });
    expect(decision.blocks).toBe(false);
    expect(blockingSummary(decision, {enforced: true})).toContain(
      '`core-z--x__l`',
    );
  });
});

describe('capShots (spec:AST-030 FR12 wide pull requests)', () => {
  const shots = (component, n) =>
    Array.from({length: n}, (_, i) => ({
      key: `core-${component.toLowerCase()}--s${i}__l`,
      component,
    }));

  it('checks a wide pull request within the cap, most affected component first, and names the rest', () => {
    const plan = [
      ...shots('Low', 70),
      ...shots('Top', 80),
      ...shots('Mid', 30),
    ];
    const {shots: kept, beyondCap} = capShots(
      plan,
      ['Top', 'Mid', 'Low'],
      WIDE_SHOT_CAP,
    );
    expect(kept).toHaveLength(120);
    expect(kept.slice(0, 80).every(s => s.component === 'Top')).toBe(true);
    expect(kept.slice(80, 110).every(s => s.component === 'Mid')).toBe(true);
    expect(kept.slice(110).every(s => s.component === 'Low')).toBe(true);
    expect(beyondCap).toHaveLength(60);
    expect(beyondCap[0]).toBe('core-low--s10__l');
  });

  it('keeps a plan within the cap whole, and puts unranked components last', () => {
    const {shots: kept, beyondCap} = capShots(
      [...shots('Other', 2), ...shots('Top', 3)],
      ['Top'],
      WIDE_SHOT_CAP,
    );
    expect(kept.map(s => s.component)).toEqual([
      'Top',
      'Top',
      'Top',
      'Other',
      'Other',
    ]);
    expect(beyondCap).toEqual([]);
  });

  it('refuses a cap that is not a positive whole number', () => {
    expect(() => capShots([], [], 0)).toThrow(/positive whole number/);
  });
});
