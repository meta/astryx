// Copyright (c) Meta Platforms, Inc. and affiliates.

// The drag-and-snap view's catch-up (ios/controls/AstryxDragTravel.h; the Android twin is DragTravelTest.kt): UIKit
// recognizes a pan only after its movement threshold and its translation then leaves that threshold out; the finger's
// travel since touch-down must be the drag's first step, so the surface jumps to the finger at recognition and then
// tracks it 1:1 — no offset trails the finger (against UIKit's sheet).
#import <XCTest/XCTest.h>

#import "AstryxDragTravel.h"

@interface AstryxDragTravelTests : XCTestCase
@end

@implementation AstryxDragTravelTests

- (void)testTheFirstStepAtRecognitionCarriesTheTravelSinceTouchDown
{
  // The simulator's numbers: recognized after 11.3 pt of upward finger travel while UIKit's translation reads 1.3 pt.
  AstryxDragTravel steps;
  steps.begin(-11.3, -1.3);
  XCTAssertEqualWithAccuracy(steps.step(-1.3), -11.3, 1e-9, @"the surface moves the whole travel since touch-down at once");
  XCTAssertEqualWithAccuracy(steps.step(-3.8), -2.5, 1e-9);
  XCTAssertEqualWithAccuracy(steps.step(-2.3), 1.5, 1e-9);
}

- (void)testATranslationThatAlreadyCountsFromTouchDownIsTakenAsIs
{
  // A recognizer whose translation includes the travel (no threshold left out): no bias, the same catch-up.
  AstryxDragTravel steps;
  steps.begin(10, 10);
  XCTAssertEqualWithAccuracy(steps.step(10), 10, 1e-9);
  XCTAssertEqualWithAccuracy(steps.step(12.5), 2.5, 1e-9);
}

- (void)testTheSurfaceStaysUnderTheFingerForTheWholeDrag
{
  const double threshold = 10; // what UIKit's translation leaves out
  AstryxDragTravel steps;
  const double base = 400; // the detent the drag starts from
  double surface = base;
  // A 150 pt/s drag sampled at 60 fps, recognized at its sixth sample (15 pt of travel, a translation of 5).
  for (int frame = 6; frame <= 90; frame++) {
    const double finger = -2.5 * frame;
    const double translation = finger + threshold;
    if (frame == 6) steps.begin(finger, translation);
    surface += steps.step(translation);
    XCTAssertEqualWithAccuracy(surface - base, finger, 1e-9, @"no offset trails the finger at frame %d", frame);
  }
}

- (void)testEachDragCountsFromItsOwnTouchDown
{
  AstryxDragTravel steps;
  steps.begin(-12, -2);
  steps.step(-30);
  steps.step(-80);
  steps.begin(9, 0);
  XCTAssertEqualWithAccuracy(steps.step(0), 9, 1e-9, @"the second drag's catch-up is its own travel, not the first drag's");
}

- (void)testARecognitionWithNoTravelYetMovesNothing
{
  // Recognized on velocity before any travel (a fast flick): no catch-up, then 1:1.
  AstryxDragTravel steps;
  steps.begin(0, 0);
  XCTAssertEqualWithAccuracy(steps.step(0), 0, 1e-9);
  XCTAssertEqualWithAccuracy(steps.step(4), 4, 1e-9);
}

@end
