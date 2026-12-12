// Copyright (c) Meta Platforms, Inc. and affiliates.

// PageDots's props, which the library's own components draw with.
import type {AstryxSharedBaseProps} from '../../contract/base';

/**
 * PageDots core contract: shared by iOS and Android.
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
