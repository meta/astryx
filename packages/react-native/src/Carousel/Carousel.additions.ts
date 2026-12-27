// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Carousel (rn-library.md section 4; authored by A §1.2: upstream has no
// components/Carousel.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Carousel',
  baseTarget: 'root',
  slots: {children: 'content'},
  sameMeaning: {children: "the component's content, as on the web"},
  /** Core's `boolean | SnapPaging` mixes kinds; the boolean is kept (the platform scroll view snaps and pages itself). */
  typeOverrides: {hasSnap: 'boolean'},
  webOnly: {
    'data-testid': 'web test selector; native platforms use the base id',
  },
  divergesFromUpstream: {
    itemWidth:
      'Core items keep their own width, and a web caller sizes them against the viewport with CSS (a percentage or container units); in React Native a child of a horizontal scroll view has no viewport width to resolve against, so the row sizes peeking, shelved and paged items itself',
    hasPageDots:
      'Core draws no position indicator; a phone carousel of peeking cards or full-width pages shows where it is with page dots, which are also its adjustable control for screen readers',
    backGesture:
      'Core runs in a browser, where no system back gesture competes with a drag; on iOS and Android it says when the back gesture may begin on a drag that starts on the component',
  },
  libraryProps: {
    itemWidth: {
      type: {kind: 'enum', values: ['auto', 'peek', 'shelf', 'page']},
      optional: true,
      doc: "How wide each item is drawn. 'auto' (default): its own width. 'peek': one item per view with the next one peeking at the trailing edge. 'shelf': two or more items per view (each at least 140) with the next one peeking. 'page': one item fills the view inside the padding, two paddings apart (gap is not used), and the row pages with the platform's paging, one item per swipe, whatever hasSnap says.",
    },
    hasPageDots: {
      type: {kind: 'boolean'},
      optional: true,
      doc: "Page dots under the row, one per resting position (each item start the row can reach), the current one drawn long; one adjustable element ('Page 2 of 5') whose increment/decrement or a tap on either half moves one position. Shown while the row overflows. Default false.",
    },
    backGesture: {
      type: {kind: 'enum', values: ['always', 'atLeadingEdge', 'never']},
      optional: true,
      doc: "When the back gesture may begin on a drag that starts on the carousel. 'atLeadingEdge' (the default): only once it shows its first item; until then the drag scrolls. 'always': a drag toward the back direction goes back from any position; the other way still scrolls. 'never': the carousel keeps every horizontal drag. Under every value the leading screen-edge strip still goes back on iOS.",
    },
  },
};
