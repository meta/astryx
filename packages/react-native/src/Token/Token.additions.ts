// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Token (rn-library.md section 4; authored by A §1.2: upstream has no components/Token.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';
import {
  ON_PRESS_PROP,
  ON_PRESS_REASON,
  ON_PRESS_SAME_MEANING,
} from '../internal/pressProps';

export const additions: RNAdditions = {
  name: 'Token',
  /** The token row (a Pressable when it has onClick or href); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** One leading glyph by shared icon name. */
    icon: 'icon',
    /** Trailing parts after the label: an Icon or a Badge, one or two. */
    endContent: 'content',
  },
  callbacks: ['onClick', 'onRemove'],
  sameMeaning: {
    onClick: 'a press, as in Compose',
    onPress: ON_PRESS_SAME_MEANING,
  },
  divergesFromUpstream: {
    onPress: ON_PRESS_REASON,
    removeLabel:
      'a filter chip read as "Remove filter Category": core\'s remove button reads its catalog word and the label; a filter chip needs the caller\'s words',
  },
  libraryProps: {
    onPress: ON_PRESS_PROP,
    removeLabel: {
      type: {kind: 'string'},
      optional: true,
      doc: 'The remove button\'s spoken name, in place of "Remove," and the label ("Remove filter Category"). Only with onRemove.',
    },
  },
};
