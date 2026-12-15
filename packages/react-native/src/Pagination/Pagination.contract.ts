// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Pagination/Pagination.doc.mjs) with this library's additions (./Pagination.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   changeAction (callback returns a value; only void callbacks are portable today)
//   getPageHref (callback returns a value; only void callbacks are portable today)
//   as (web component reference)
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Pagination core contract: shared by iOS and Android. */
export interface PaginationCoreProps extends AstryxSharedBaseProps {
  /** Current page number (1-based). Page 1 is the first page. */
  page: number;
  /** Called when the page changes. With getPageHref it also runs when a page link is activated: use it there for state or analytics, and do not navigate in it, because the link navigates. */
  onChange: (page: number) => void;
  /** Total number of items. Used to calculate page count. Takes precedence over totalPages if both provided. */
  totalItems?: number;
  /** Total number of pages. Use when you know page count but not item count. */
  totalPages?: number;
  /** Whether more pages exist after the current one. Use for cursor-based pagination where total is unknown. */
  hasMore?: boolean;
  /** Number of items per page. Coerced to a positive integer; non-finite values fall back to the default. */
  pageSize?: number;
  /** Available page size options. Shows a page size selector dropdown when provided. */
  pageSizeOptions?: ReadonlyArray<number>;
  /** Called when the page size changes. Automatically resets to page 1. */
  onPageSizeChange?: (pageSize: number) => void;
  /** Visual variant controlling what appears between prev/next buttons. 'pages' shows page number buttons with ellipsis, 'count' shows 'X-Y of Z' text, 'compact' shows 'Page X of Y' (add first/last buttons with hasFirstLast), 'dots' shows dot indicators, 'input' shows an editable page-number box with a leading label ('Page [ n ] / N') flanked by first/last buttons by default (the box needs a known total to clamp against, so it is disabled in cursor/hasMore mode), 'none' shows just prev/next buttons. */
  variant?: 'pages' | 'count' | 'compact' | 'dots' | 'input' | 'none';
  /** The noun rendered before the editable box in the 'input' variant, e.g. 'Page' or 'Row'. Navigation is always page-based (via onChange); this only relabels the box. Defaults to the localized 'Page'. */
  pageLabel?: string;
  /** Whether to show first/last («/») double-chevron buttons flanking prev/next. Applies to the 'input' variant (shown unless false) and the 'compact' variant (shown only when true); other variants ignore it. Omitted when the page count is unknown (cursor/hasMore pagination). */
  hasFirstLast?: boolean;
  /** Number of pages the previous/next buttons advance per click. Clamped to the valid page range, so a step that would overshoot lands on the first/last page. When greater than 1, the buttons' accessible names reflect the stride. Non-integer or values < 1 fall back to 1. */
  step?: number;
  /** Number of page buttons to show on each side of the current page. Only applies when variant='pages'. */
  siblingCount?: number;
  /** Size of the pagination controls. */
  size?: 'sm' | 'md';
  /** Whether the component is disabled. */
  isDisabled?: boolean;
  /** Accessible label for the navigation landmark. */
  label?: string;
}

export const PAGINATION_CONTRACT: ContractData = {
  name: 'Pagination',
  baseTarget: 'root',
  core: {
    page: {kind: 'number', required: true},
    onChange: {kind: 'fn', required: true},
    totalItems: {kind: 'number', required: false},
    totalPages: {kind: 'number', required: false},
    hasMore: {kind: 'boolean', required: false},
    pageSize: {kind: 'number', required: false, default: 10},
    pageSizeOptions: {kind: 'array', required: false},
    onPageSizeChange: {kind: 'fn', required: false},
    variant: {
      kind: 'enum',
      required: false,
      values: ['pages', 'count', 'compact', 'dots', 'input', 'none'],
      default: 'pages',
    },
    pageLabel: {kind: 'string', required: false},
    hasFirstLast: {kind: 'boolean', required: false},
    step: {kind: 'number', required: false, default: 1},
    siblingCount: {kind: 'number', required: false, default: 1},
    size: {kind: 'enum', required: false, values: ['sm', 'md'], default: 'md'},
    isDisabled: {kind: 'boolean', required: false, default: false},
    label: {kind: 'string', required: false, default: 'Pagination'},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['changeAction', 'getPageHref', 'as', 'xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
