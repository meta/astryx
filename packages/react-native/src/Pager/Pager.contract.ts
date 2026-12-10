// Copyright (c) Meta Platforms, Inc. and affiliates.

// HAND-WRITTEN CONTRACT: no core .doc.mjs; reduced from packages/core/src/Carousel/Carousel.doc.mjs by A §1.2
// Added here: core and lab have no paged container; core Carousel scrolls items of any width.
// Pages are numbered from 1 like core Pagination's `page`, so a Pager and a PageDots share one value. `page` /
// `defaultPage` / `onPageChange` are a controlled pair with an uncontrolled default (core Collapsible's isOpen /
// defaultIsOpen pattern). `label` names the region as core Carousel's region word does.
// web-only, not offered here: none (no web counterpart)
// diverges from upstream: none (no upstream contract)
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/**
 * Pager core contract: shared by iOS and Android.
 * @deprecated Pager is not part of the SDK (Carousel is the web Carousel). Removed in 0.2.0.
 */
export interface PagerCoreProps extends AstryxSharedBaseProps {
  /** The pages: each child is one full-width page. */
  children: React.ReactNode;
  /** The current page, from 1 (controlled). Clamped to the pages there are. */
  page?: number;
  /** The first page shown when `page` is not set (uncontrolled). */
  defaultPage?: number;
  /** When the back gesture may begin on a drag that starts on the pager. 'atLeadingEdge' (the default): only on its first page; elsewhere the drag pages. 'always': a drag toward the back direction goes back from any page; the other way still pages. 'never': the pager keeps every horizontal drag. Under every value the leading screen-edge strip still goes back on iOS. */
  backGesture?: 'always' | 'atLeadingEdge' | 'never';
  /** Deprecated: use backGesture (true = 'always'; removed in 0.2.0). The pager owns a horizontal drag it can still page; on its first page the drag already goes back. True gave every horizontal drag on it to the back gestures. Default false. */
  isBackSwipeAllowed?: boolean;
  /** Called with the new page (from 1) when a swipe, the page control or a screen reader's adjust settles on another page. */
  onPageChange?: (page: number) => void;
  /** Name of the paged region and its page control, for screen readers. Default: the catalog word for pages. */
  label?: string;
}

/** @deprecated Pager is not part of the SDK (Carousel is the web Carousel). Removed in 0.2.0. */
export const PAGER_CONTRACT: ContractData = {
  name: 'Pager',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: true},
    page: {kind: 'number', required: false},
    defaultPage: {kind: 'number', required: false, default: 1},
    onPageChange: {kind: 'fn', required: false},
    label: {kind: 'string', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
