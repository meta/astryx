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
    isBackSwipeAllowed:
      "Core runs in a browser, where no system back swipe competes with a drag; on iOS and Android the component's touch frame owns its horizontal drags, and this gives them back to the back gestures",
  },
  libraryProps: {
    backGesture: {
      type: {kind: 'enum', values: ['always', 'atLeadingEdge', 'never']},
      optional: true,
      doc: "When the back gesture may begin on a drag that starts on the toast. Unset: the toast keeps the drags toward the edge it dismisses to (the content-wide back swipe yields). 'always' or 'atLeadingEdge' give a drag toward the back direction to the back gesture; 'never' keeps that direction too. Under every value the leading screen-edge strip still goes back on iOS.",
    },
    isBackSwipeAllowed: {
      type: {kind: 'boolean'},
      optional: true,
      doc: "Deprecated: use backGesture (true = 'always'; removed in 0.2.0). A toast owns the drags toward the edge it dismisses to (the content-wide back swipe yields; the screen-edge one still goes back). True gives its horizontal drags to the back gestures. Default false.",
    },
  },
};
