// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/ProgressBar/ProgressBar.doc.mjs) with this library's additions (./ProgressBar.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   formatValueLabel (callback returns a value; only void callbacks are portable today)
//   xstyle (web styling input)
// diverges from upstream:
//   valueText (value words such as "3 of 5 steps": core formats the value with formatValueLabel, a callback that returns a string, which the portable contract can't carry; the words themselves can be given)
// library additions (core does not document them; offered on iOS and Android): valueText
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** ProgressBar core contract: shared by iOS and Android. */
export interface ProgressBarCoreProps extends AstryxSharedBaseProps {
  /** accessible label */
  label: string;
  /** Current value (ignored when indeterminate). */
  value?: number;
  /** Maximum value. */
  max?: number;
  /** Visually hide the label (remains accessible). */
  isLabelHidden?: boolean;
  /** Show formatted value text (ignored when indeterminate). */
  hasValueLabel?: boolean;
  /** Semantic color variant. */
  variant?: 'accent' | 'success' | 'warning' | 'error' | 'neutral';
  /** Animated loading indicator for unknown progress. Under reduced motion it pulses in place instead of sliding. */
  isIndeterminate?: boolean;
  /** Fixed target marks drawn on the track at values in the same 0..max scale as value (e.g. a goal line). They stay visible whether progress is below or past them, and take their color from what they sit on: a mark inside the filled area uses the fill variant's on-color (on-accent, on-warning, on-error, and so on), a mark still out on the bare track uses the primary text color (the secondary one on a disabled bar, which dims everything it draws). Each mark requires a label: it is the mark's accessible name and the text revealed via a tooltip on hover/focus. Ignored when indeterminate. */
  marks?: ReadonlyArray<{value: number; label: string}>;
  /** Visually disabled state: grays out the fill and text. Use for canceled or inactive operations. */
  isDisabled?: boolean;
  /** The value words drawn beside the label and read as the value, in place of the percentage ("3 of 5 steps"); only with hasValueLabel, and not while indeterminate. Formatted by the caller (core's formatValueLabel, as a string). */
  valueText?: string;
}

export const PROGRESS_BAR_CONTRACT: ContractData = {
  name: 'ProgressBar',
  baseTarget: 'root',
  core: {
    label: {kind: 'string', required: true},
    value: {kind: 'number', required: false, default: 0},
    max: {kind: 'number', required: false, default: 100},
    isLabelHidden: {kind: 'boolean', required: false, default: false},
    hasValueLabel: {kind: 'boolean', required: false, default: false},
    variant: {
      kind: 'enum',
      required: false,
      values: ['accent', 'success', 'warning', 'error', 'neutral'],
      default: 'accent',
    },
    isIndeterminate: {kind: 'boolean', required: false, default: false},
    marks: {kind: 'array', required: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    valueText: {kind: 'string', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['formatValueLabel', 'xstyle'],
  divergesFromUpstream: ['valueText'],
  typeOverrides: [],
};
