// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Labels the component-scores page gives ledger values.
 * @input Values from the wiki ledger, and the page's label and weight maps.
 * @output A section's title, an audit mode's label, a grade's badge variant.
 * @position Pure helpers beside the component-scores page.
 */

import type {BadgeVariant} from '@astryxdesign/core/Badge';

import type {
  LedgerEntry,
  LedgerSection,
} from '../../../../generated/componentScores';

/**
 * `map[key]` when `key` is one of the map's own keys, else undefined. A
 * ledger value such as `constructor`, `toString` or `__proto__` then reads as
 * unknown, not as a member that every object inherits.
 */
export function ownValue<T>(
  map: Readonly<Record<string, T>>,
  key: string,
): T | undefined {
  return Object.hasOwn(map, key) ? map[key] : undefined;
}

export const GRADE_VARIANT: Readonly<Record<string, BadgeVariant>> = {
  A: 'success',
  B: 'success',
  C: 'warning',
  D: 'warning',
  F: 'error',
};

export const AUDIT_MODE_LABELS: Readonly<Record<string, string>> = {
  N: 'Nightly',
  P: 'Promotion',
  O: 'On-demand',
  R: 'Review',
};

/** The badge variant for a grade. A grade the map does not know is neutral. */
export function gradeVariant(grade: string): BadgeVariant {
  return ownValue(GRADE_VARIANT, grade) ?? 'neutral';
}

/** The lowest section carrying a published per-section score. */
export function weakestSection(
  entry: LedgerEntry,
  titles: Readonly<Record<string, string>>,
): string | null {
  let worst: {id: string; score: number} | null = null;
  for (const [id, section] of Object.entries(entry.sections || {})) {
    if (section.state !== 'scored' || typeof section.score !== 'number') {
      continue;
    }
    if (!worst || section.score < worst.score) {
      worst = {id, score: section.score};
    }
  }
  return worst
    ? `${ownValue(titles, worst.id) ?? worst.id} (${worst.score}/5)`
    : null;
}

export function formatAuditMode(mode: string | null): string {
  if (!mode) {
    return 'Not published';
  }
  const label = ownValue(AUDIT_MODE_LABELS, mode);
  return label ? mode + ' · ' + label : mode;
}

export function readAuditSection(
  entry: LedgerEntry,
  id: string,
  weights: Readonly<Record<string, number>>,
): LedgerSection {
  return (
    (entry.sections ? ownValue(entry.sections, id) : undefined) ?? {
      score: null,
      weight: ownValue(weights, id) ?? 0,
      state: 'not_measured',
    }
  );
}
