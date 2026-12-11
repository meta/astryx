// Copyright (c) Meta Platforms, Inc. and affiliates.

// HAND-WRITTEN CONTRACT: no core .doc.mjs; reduced from packages/core/src/Pagination/Pagination.doc.mjs by A §1.2
// PORTED from core Pagination's `variant="dots"` (its "dot indicators … for carousels and walkthroughs"): `page` (from
// 1), `totalPages`, `onChange`, `size`, `isDisabled` and `label` keep Pagination's names, types and defaults. Core
// draws dots between previous/next buttons; PageDots is the indicator alone. Added here:
// `onChange` is optional (no handler = a read-only indicator) and `variant` adds a numeric "2 / 5" readout.
// web-only, not offered here: none of the kept props (Pagination's item, page-size, sibling and first/last props are
// not part of a dots indicator)
// diverges from upstream: none (no upstream contract)
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/**
 * PageDots core contract: shared by iOS and Android.
 * @deprecated PageDots is not part of the SDK (Carousel's hasPageDots draws the dots). Removed in 0.8.0.
 */
export interface PageDotsCoreProps extends AstryxSharedBaseProps {
  /** Current page number, from 1 (core Pagination `page`). */
  page: number;
  /** Total number of pages (core Pagination `totalPages`). Keep it small: dots stop helping beyond about ten. */
  totalPages: number;
  /** Called with the new page when the reader taps toward a side or a screen reader adjusts it. Unset: read-only. */
  onChange?: (page: number) => void;
  /** The size of the indicator (core Pagination `size`). */
  size?: 'sm' | 'md';
  /** Whether the control takes no input (core Pagination `isDisabled`). */
  isDisabled?: boolean;
  /** Accessible name of the indicator (core Pagination `label`). Default: the catalog word for pages. */
  label?: string;
  /** Dots with the current one drawn long, or a "2 / 5" readout. */
  variant?: 'dots' | 'numeric';
}

/** @deprecated PageDots is not part of the SDK (Carousel's hasPageDots draws the dots). Removed in 0.8.0. */
export const PAGE_DOTS_CONTRACT: ContractData = {
  name: 'PageDots',
  baseTarget: 'root',
  core: {
    page: {kind: 'number', required: true},
    totalPages: {kind: 'number', required: true},
    onChange: {kind: 'fn', required: false},
    size: {kind: 'enum', required: false, values: ['sm', 'md'], default: 'md'},
    isDisabled: {kind: 'boolean', required: false, default: false},
    label: {kind: 'string', required: false},
    variant: {
      kind: 'enum',
      required: false,
      values: ['dots', 'numeric'],
      default: 'dots',
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
