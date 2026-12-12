// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Toast',

  baseTarget: 'root',
  slots: {body: 'content', endContent: 'content'},
  sameMeaning: {
    body: "the toast's message content, as on the web (SwiftUI's View.body is a different member; a Swift binding renames it)",
  },
  typeOverrides: {
    onHide: "(reason: 'auto' | 'manual') => void",
    onDismiss: "(reason: 'auto' | 'manual') => void",
  },
  divergesFromUpstream: {
    backGesture:
      'Core runs in a browser, where no system back gesture competes with a drag; on iOS and Android it says when the back gesture may begin on a drag that starts on the component',
  },
  libraryProps: {
    backGesture: {
      type: {kind: 'enum', values: ['always', 'atLeadingEdge', 'never']},
      optional: true,
      doc: "When the back gesture may begin on a drag that starts on the toast. Unset: the toast keeps the drags toward the edge it dismisses to (the content-wide back swipe yields). 'always' or 'atLeadingEdge' give a drag toward the back direction to the back gesture; 'never' keeps that direction too. Under every value the leading screen-edge strip still goes back on iOS.",
    },
  },
};
