// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The drag-and-snap view's finger travel turned into view steps
// (ios/controls/AstryxDragSnap.mm; the Android twin is DragTravel in AstryxDragSnap.kt). Header-only, no UIKit:
// ios/Tests/AstryxDragTravelTests.mm checks it.
//
// The travel is the finger's movement along the drag axis since touch-down. A drag is taken only after some travel
// (UIKit's pan threshold on iOS, the `claim` on Android); the first step, when it is taken, carries all the travel so
// far, so the surface catches up with the finger and stays under it — as UIKit's own sheet does — instead of starting
// that distance late and trailing the finger by it for the whole drag. Each later step is the change since the previous.
//
// UIKit's pan recognizer does not report that travel: at .began its translation leaves out its threshold (measured on
// the iOS 26.2 simulator: 11.3 pt of finger travel since touch-down, a translation of 1.3 pt). So the drag begins with the
// travel since touch-down measured from the touch itself, and every later translation is shifted by the difference.
#pragma once

struct AstryxDragTravel {
  double last = 0;
  double bias = 0;

  /**
   * A new drag, recognized after `travelSinceDown` of finger travel from its touch-down while the recognizer reports
   * `translation` (UIKit's leaves out its threshold): later translations are shifted by the difference.
   */
  void begin(double travelSinceDown, double translation)
  {
    last = 0;
    bias = travelSinceDown - translation;
  }

  /** The view's step for the recognizer's translation now (the first call after begin() is the catch-up). */
  double step(double translation)
  {
    double travel = translation + bias;
    double delta = travel - last;
    last = travel;
    return delta;
  }
};
