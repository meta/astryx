// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Unit tests for the component-scores page's ledger labels.
 * @input Fixture ledger rows and label maps, with values named like members
 *   that every object inherits.
 * @output Each lookup reads such a value as unknown and takes its fallback.
 * @position Node unit tests beside scoreLabels.ts.
 */

import {describe, expect, it} from 'vitest';

import type {LedgerEntry} from '../../../../generated/componentScores';

import {
  formatAuditMode,
  gradeVariant,
  ownValue,
  readAuditSection,
  weakestSection,
} from './scoreLabels';

/** A ledger row with only the fields these helpers read. */
function row(sections: Record<string, unknown>): LedgerEntry {
  return {sections} as unknown as LedgerEntry;
}

const TITLES = {a11y: 'Accessibility', behavior: 'Behavior'};
const WEIGHTS = {a11y: 20, behavior: 30};

describe('ownValue', () => {
  it('reads an own key, and reads an inherited name as unknown', () => {
    expect(ownValue(TITLES, 'a11y')).toBe('Accessibility');
    expect(ownValue(TITLES, 'constructor')).toBeUndefined();
    expect(ownValue(TITLES, 'toString')).toBeUndefined();
    expect(ownValue(TITLES, '__proto__')).toBeUndefined();
  });
});

describe('gradeVariant', () => {
  it('maps a known grade, and gives a grade named like an Object member the neutral badge', () => {
    expect(gradeVariant('A')).toBe('success');
    expect(gradeVariant('F')).toBe('error');
    expect(gradeVariant('constructor')).toBe('neutral');
    expect(gradeVariant('__proto__')).toBe('neutral');
  });
});

describe('formatAuditMode', () => {
  it('labels a known mode, and shows a mode named like an Object member as itself', () => {
    expect(formatAuditMode('N')).toBe('N · Nightly');
    expect(formatAuditMode('constructor')).toBe('constructor');
    expect(formatAuditMode('__proto__')).toBe('__proto__');
    expect(formatAuditMode(null)).toBe('Not published');
  });
});

describe('weakestSection', () => {
  it('names the weakest section by its title, and by its id when the id is named like an Object member', () => {
    expect(
      weakestSection(
        row({
          a11y: {state: 'scored', score: 4, weight: 20},
          behavior: {state: 'scored', score: 2, weight: 30},
        }),
        TITLES,
      ),
    ).toBe('Behavior (2/5)');
    expect(
      weakestSection(
        row({constructor: {state: 'scored', score: 1, weight: 10}}),
        TITLES,
      ),
    ).toBe('constructor (1/5)');
  });
});

describe('readAuditSection', () => {
  it('gives a section the row lacks its declared weight, and weight 0 for an id named like an Object member', () => {
    expect(readAuditSection(row({}), 'a11y', WEIGHTS)).toEqual({
      score: null,
      weight: 20,
      state: 'not_measured',
    });
    expect(readAuditSection(row({}), 'constructor', WEIGHTS)).toEqual({
      score: null,
      weight: 0,
      state: 'not_measured',
    });
  });
});
