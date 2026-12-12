// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Link (rn-library.md section 4; authored by A §1.2: upstream has no components/Link.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';
import {
  ON_PRESS_PROP,
  ON_PRESS_REASON,
  ON_PRESS_SAME_MEANING,
} from '../internal/pressProps';

export const additions: RNAdditions = {
  name: 'Link',
  doc: {file: 'Link/Link', component: 'Link'},
  /** The press target (Pressable, or the pressable Text inside a paragraph); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** The link words: a string (one text run, so it can flow inside a paragraph). */
    children: 'text',
  },
  /** core types it `MouseEventHandler`, the web alias of `(event: MouseEvent) => void`; restated so the press is portable. */
  typeOverrides: {onClick: '(event: MouseEvent) => void'},
  callbacks: ['onClick'],
  sameMeaning: {
    onClick: 'a press, as in Compose',
    children: "the component's content, as on the web",
    onPress: ON_PRESS_SAME_MEANING,
  },
  webOnly: {
    type: 'a link takes the type of the text around it',
    target:
      'HTML link target; a native link opens through the app opener (LinkProvider)',
    rel: 'HTML link relationship',
    download:
      'browser download of the linked URL; a native opener hands the URL to the system',
  },
  divergesFromUpstream: {
    onPress: ON_PRESS_REASON,
    icon: "a link such as \"All orders\" with a back arrow: the web puts an Icon element inside the link's children; a native link's words are one text run, so the glyph is its own slot, drawn before the words in the link's colour and inside its press target",
  },
  libraryProps: {
    onPress: ON_PRESS_PROP,
    icon: {
      type: {kind: 'icon'},
      optional: true,
      doc: 'A glyph before the words, in the link\'s colour, inside the same press target (a back arrow on "All orders"). Mirrored in RTL like the icon itself is.',
    },
  },
};
