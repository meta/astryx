// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Carousel/Carousel.doc.mjs) with this library's additions (./Carousel.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   aria-label (HTML attribute)
//   ref (web element reference)
//   handleRef (web element reference)
//   xstyle (web styling input)
//   className ("className" already means something else in web)
//   style (web styling input)
//   data-testid (web test selector; native platforms use the base id)
// diverges from upstream:
//   itemWidth (Core items keep their own width, and a web caller sizes them against the viewport with CSS (a percentage or container units); in React Native a child of a horizontal scroll view has no viewport width to resolve against, so the row sizes peeking, shelved and paged items itself)
//   hasPageDots (Core draws no position indicator; a phone carousel of peeking cards or full-width pages shows where it is with page dots, which are also its adjustable control for screen readers)
//   backGesture (Core runs in a browser, where no system back gesture competes with a drag; on iOS and Android it says when the back gesture may begin on a drag that starts on the component)
// library additions (core does not document them; offered on iOS and Android): itemWidth, hasPageDots, backGesture
// type overrides:
//   hasSnap (doc type replaced by `boolean`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Carousel core contract: shared by iOS and Android. */
export interface CarouselCoreProps extends AstryxSharedBaseProps {
  /** Carousel items rendered in a horizontal scroll container. */
  children: React.ReactNode;
  /** Gap between items using the spacing token scale. */
  gap?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4;
  /** Show prev/next navigation buttons when content is scrollable. */
  hasButtons?: boolean;
  /** Show a gradient edge-fade mask when content overflows, signalling that more items exist off-screen. */
  hasEdgeFade?: boolean;
  /** Wrap-around scrolling: next at the end scrolls to the start, prev at the start scrolls to the end. Buttons stay visible at both edges. Only engages when content overflows. */
  hasLoop?: boolean;
  /** Snap each child to the start edge. hasSnap uses native CSS scroll snap. hasSnap={useSnapPaging()} adds iOS paging under a finger and on a trackpad swipe, on the same stops: a flick moves one view, or one item with useSnapPaging({pages: 'item'}). Only that value loads the paging code. */
  hasSnap?: boolean;
  /** Inline padding inside the scroll container, with matching scroll-padding so snap points align to the content edge. */
  padding?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** How wide each item is drawn. 'auto' (default): its own width. 'peek': one item per view with the next one peeking at the trailing edge. 'shelf': two or more items per view (each at least 140) with the next one peeking. 'page': one item fills the view inside the padding, two paddings apart (gap is not used), and the row pages with the platform's paging, one item per swipe, whatever hasSnap says. */
  itemWidth?: 'auto' | 'peek' | 'shelf' | 'page';
  /** Page dots under the row, one per resting position (each item start the row can reach), the current one drawn long; one adjustable element ('Page 2 of 5') whose increment/decrement or a tap on either half moves one position. Shown while the row overflows. Default false. */
  hasPageDots?: boolean;
  /** When the back gesture may begin on a drag that starts on the carousel. 'atLeadingEdge' (the default): only once it shows its first item; until then the drag scrolls. 'always': a drag toward the back direction goes back from any position; the other way still scrolls. 'never': the carousel keeps every horizontal drag. Under every value the leading screen-edge strip still goes back on iOS. */
  backGesture?: 'always' | 'atLeadingEdge' | 'never';
}

export const CAROUSEL_CONTRACT: ContractData = {
  name: 'Carousel',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: true},
    gap: {
      kind: 'numberEnum',
      required: false,
      values: [0, 0.5, 1, 1.5, 2, 3, 4],
      default: 1,
    },
    hasButtons: {kind: 'boolean', required: false, default: true},
    hasEdgeFade: {kind: 'boolean', required: false, default: true},
    hasLoop: {kind: 'boolean', required: false, default: false},
    hasSnap: {kind: 'boolean', required: false, default: false},
    padding: {
      kind: 'numberEnum',
      required: false,
      values: [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10],
    },
    itemWidth: {
      kind: 'enum',
      required: false,
      values: ['auto', 'peek', 'shelf', 'page'],
    },
    hasPageDots: {kind: 'boolean', required: false},
    backGesture: {
      kind: 'enum',
      required: false,
      values: ['always', 'atLeadingEdge', 'never'],
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [
    'aria-label',
    'ref',
    'handleRef',
    'xstyle',
    'className',
    'style',
    'data-testid',
  ],
  divergesFromUpstream: ['itemWidth', 'hasPageDots', 'backGesture'],
  typeOverrides: ['hasSnap'],
};
