// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Switch (rn-library.md section 4). The upstream object (packages/native/src/components/Switch.ts,
// Copyright (c) Meta Platforms, Inc. and affiliates, MIT) copied unchanged, plus the labelIcon slot (DECISIONS A1) and
// the drag's back-swipe arbitration prop (platform/dragOwner), a library addition shared by every horizontal drag owner.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Switch',
  // The web Switch forwards base props to its root wrapper.
  baseTarget: 'root',
  // Apple switch rows follow the system toggle layout, label leading and
  // system spacing (Swift component API A2); Android and Windows keep both
  // props until a ruling covers them.
  onlyOn: {
    labelPosition: {
      platforms: ['android', 'windows'],
      reason: 'Apple rows follow the system toggle layout (component API A2)',
    },
    labelSpacing: {
      platforms: ['android', 'windows'],
      reason: "Apple rows use the system's spacing (component API A2)",
    },
  },
  slots: {labelIcon: 'icon'},
  divergesFromUpstream: {
    labelIcon: 'icon slot declared ahead of upstream, DECISIONS A1',
    isBackSwipeAllowed:
      "Core runs in a browser, where no system back swipe competes with a drag; on iOS and Android the drawn switch's track owns the drags that start on it, and this gives them back to the back gestures",
  },
  libraryProps: {
    isBackSwipeAllowed: {
      type: {kind: 'boolean'},
      optional: true,
      doc: "The drawn switch's track owns a drag that starts on it (the thumb follows the finger): iOS's content-wide back swipe and a navigator's horizontal gestures leave it alone. True gives them back: the back gestures win and the thumb only follows a drag they do not take. Default false.",
    },
  },
};
