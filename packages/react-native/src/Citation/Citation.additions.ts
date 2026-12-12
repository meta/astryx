// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Citation (rn-library.md section 4; authored by A §1.2: upstream has no components/Citation.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Citation',
  /** The citation chip or numbered badge (a Pressable when the url is accepted); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  types: {
    /** core's CitationSource without `icon` (a free-form React node, no portable form). */
    CitationSource: {
      title: {
        type: {kind: 'string'},
        doc: 'The source title: the label words and part of the accessible name.',
      },
      url: {
        type: {kind: 'string'},
        optional: true,
        doc: 'The destination, opened through the app opener when accepted.',
      },
      src: {
        type: {kind: 'string'},
        optional: true,
        doc: 'A favicon or logo image URL shown before the label.',
      },
    },
  },
};
