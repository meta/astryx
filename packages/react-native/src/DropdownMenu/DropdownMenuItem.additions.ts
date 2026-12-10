// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for DropdownMenuItem (rn-library.md section 4; A §1.2). No upstream native additions exist; authored here.
import type {RNAdditions} from '../contract/additions';
import {
  ON_PRESS_PROP,
  ON_PRESS_REASON,
  ON_PRESS_SAME_MEANING,
} from '../internal/pressProps';

export const additions: RNAdditions = {
  name: 'DropdownMenuItem',
  /** The menuitem row. */
  baseTarget: 'root',
  slots: {
    icon: 'icon',
    label: 'text',
    description: 'text',
    endContent: 'content',
  },
  callbacks: ['onClick'],
  sameMeaning: {
    onClick: 'a press, as in Compose',
    onPress: ON_PRESS_SAME_MEANING,
  },
  webOnly: {target: 'HTML link target', rel: 'HTML link relationship'},
  divergesFromUpstream: {
    onPress: ON_PRESS_REASON,
    glyph:
      'An emoji or short text drawn in the icon’s place (a reaction); core’s icon slot takes a semantic icon name only, which a system menu maps to a platform symbol',
  },
  libraryProps: {
    onPress: ON_PRESS_PROP,
    glyph: {
      type: {kind: 'string'},
      optional: true,
      doc: 'An emoji or one or two characters drawn where the icon goes, in its own colours (a reaction such as 👍). A system menu renders it as the row’s image; `icon` wins when both are set.',
    },
  },
};
