// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/NumberInput/internal/number.ts
 * @input Typed or pasted text, the locale, min/max/step and integer-only
 * @output The committed number (or null when the text is not a number), clamped and stepped as core does
 * @position NumberInput's commit rules: a pasted "1,234,234,234" is read under the field's locale; an entry beyond
 *   min/max commits at the bound; integer-only rounds; steps keep the precision of the value and step.
 */

import {normalizeNumberText} from '../../i18n/intlSupport';

/** The number a person typed or pasted under `locale`, or null. Grouping separators and spaces are ignored. */
export function parseLocaleNumber(text: string, locale: string): number | null {
  // Native digits, the locale's separators and bidi marks are normalised in one place (i18n/intlSupport.ts).
  const normalized = normalizeNumberText(text, locale);
  if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(normalized)) {
    return null;
  }
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

function decimals(value: number): number {
  const text = String(value);
  const dot = text.indexOf('.');
  return dot < 0 ? 0 : text.length - dot - 1;
}

export interface NumberRules {
  readonly min?: number | undefined;
  readonly max?: number | undefined;
  readonly isIntegerOnly: boolean;
}

/** Clamps to min/max and rounds when integer-only. */
export function constrain(value: number, rules: NumberRules): number {
  let next = rules.isIntegerOnly ? Math.round(value) : value;
  if (rules.min !== undefined && next < rules.min) {
    next = rules.min;
  }
  if (rules.max !== undefined && next > rules.max) {
    next = rules.max;
  }
  return next;
}

/** One step up (+1) or down (-1) from `value`, constrained, keeping the precision of the value and the step. */
export function stepValue(
  value: number,
  step: number,
  direction: 1 | -1,
  rules: NumberRules,
): number {
  const precision = Math.max(decimals(value), decimals(step));
  const next = Number((value + direction * step).toFixed(precision));
  return constrain(next, rules);
}
