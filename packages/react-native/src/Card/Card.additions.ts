// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Card (rn-library.md section 4). The upstream object, packages/native/src/components/Card.ts
// (Copyright (c) Meta Platforms, Inc. and affiliates, MIT; see upstream/LICENSE), is copied unchanged. Its
// contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Card',
  baseTarget: 'container',
  slots: {children: 'content'},
  sameMeaning: {children: "the component's content, as on the web"},
  divergesFromUpstream: {
    variant:
      "for a checkout card on the page's body colour inside a surface section: core's variants name the card, muted and palette fills; the web reaches the page's other backgrounds with a CSS variable, so the variant also takes the background roles body and surface (backgroundBody, backgroundSurface; bordered like default)",
  },
  libraryValues: {variant: ['body', 'surface']},
};
