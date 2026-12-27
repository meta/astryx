// Copyright (c) Meta Platforms, Inc. and affiliates.

// The drag-and-snap view's release report (ios/controls/AstryxDragRelease.h; the Android twin is DragReleaseTest.kt):
// the dismiss event carries the release velocity in pt/ms along the axis, signed, so a component's exit continues at the
// finger's speed.
#import <XCTest/XCTest.h>

#include <limits>

#import "AstryxDragRelease.h"

@interface AstryxDragReleaseTests : XCTestCase
@end

@implementation AstryxDragReleaseTests

- (void)testTheDismissVelocityIsThePansVelocityInPointsPerMillisecond
{
  XCTAssertEqualWithAccuracy(AstryxDragDismissVelocity(1800), 1.8, 1e-12);
  XCTAssertEqualWithAccuracy(AstryxDragDismissVelocity(-640), -0.64, 1e-12, @"a release toward the before end stays negative");
  XCTAssertEqualWithAccuracy(AstryxDragDismissVelocity(0), 0, 1e-12);
}

- (void)testAnUnmeasuredVelocityIsZero
{
  XCTAssertEqual(AstryxDragDismissVelocity(std::numeric_limits<double>::quiet_NaN()), 0);
  XCTAssertEqual(AstryxDragDismissVelocity(std::numeric_limits<double>::infinity()), 0);
}


- (void)testTheStepFlickPicksTheFirstDetentBeyondTheReleaseThatWayElseTheEnd
{
  const double stops[] = {0, 100, 200};
  XCTAssertEqual(AstryxDragStepFlickIndex(40, 1, stops, 3), 1);
  XCTAssertEqual(AstryxDragStepFlickIndex(140, 1, stops, 3), 2);
  XCTAssertEqual(AstryxDragStepFlickIndex(200, 1, stops, 3), 2);
  XCTAssertEqual(AstryxDragStepFlickIndex(100.2, 1, stops, 3), 2);
  XCTAssertEqual(AstryxDragStepFlickIndex(160, -1, stops, 3), 1);
  XCTAssertEqual(AstryxDragStepFlickIndex(60, -1, stops, 3), 0);
  XCTAssertEqual(AstryxDragStepFlickIndex(-5, -1, stops, 3), 0);
  XCTAssertEqual(AstryxDragStepFlickIndex(5, 1, stops, 0), 0);
}

- (void)testATimedMoveEasesOnTheCubicBezierAsReactNativesEasingBezier
{
  XCTAssertEqual(AstryxDragCubicBezier(0.24, 1, 0.4, 1, 0), 0);
  XCTAssertEqual(AstryxDragCubicBezier(0.24, 1, 0.4, 1, 1), 1);
  XCTAssertEqualWithAccuracy(AstryxDragCubicBezier(0.42, 0, 0.58, 1, 0.5), 0.5, 1e-6);
  XCTAssertEqualWithAccuracy(AstryxDragCubicBezier(0, 0, 1, 1, 0.25), 0.25, 1e-6);
  // CSS ease-in-out at 0.25 is 0.12916, and symmetric about the middle.
  XCTAssertEqualWithAccuracy(AstryxDragCubicBezier(0.42, 0, 0.58, 1, 0.25), 0.12916, 1e-4);
  XCTAssertEqualWithAccuracy(AstryxDragCubicBezier(0.42, 0, 0.58, 1, 0.75), 0.87084, 1e-4);
  double previous = 0;
  for (int i = 1; i <= 100; i++) {
    const double y = AstryxDragCubicBezier(0.24, 1, 0.4, 1, i / 100.0);
    XCTAssertGreaterThanOrEqual(y, previous - 1e-9);
    previous = y;
  }
}


- (void)testTheNearestDetentBreaksAnExactTieTowardTheHigherIndexWhenAsked
{
  const double two[] = {0, 20};
  const double three[] = {0, 100, 200};
  const double mirrored[] = {-20, 0};
  XCTAssertEqual(AstryxDragNearestIndex(10, two, 2, false), 0);
  XCTAssertEqual(AstryxDragNearestIndex(10, two, 2, true), 1);
  XCTAssertEqual(AstryxDragNearestIndex(9.99, two, 2, true), 0);
  XCTAssertEqual(AstryxDragNearestIndex(150, three, 3, true), 2);
  XCTAssertEqual(AstryxDragNearestIndex(-10, mirrored, 2, false), 0);
}


- (void)testAPropUpdateFollowsTheSharedIdleRule
{
  XCTAssertEqual(AstryxDragIdleUpdate(false, false, false, 0, false, false, 0, 0, false, true), AstryxDragIdleAnchor, @"first props anchor");
  XCTAssertEqual(AstryxDragIdleUpdate(false, false, false, 0, false, true, 1, 0, true, true), AstryxDragIdleMove, @"an index change moves on the timed curve");
  XCTAssertEqual(AstryxDragIdleUpdate(false, false, false, 0, false, true, 1, 0, true, false), AstryxDragIdleAnchor, @"an index change without a timed move anchors");
  XCTAssertEqual(AstryxDragIdleUpdate(false, false, false, 0, false, true, 0, 0, true, true), AstryxDragIdleAnchor, @"detents that moved anchor");
  XCTAssertEqual(AstryxDragIdleUpdate(false, false, false, 0, false, true, 1, 1, false, true), AstryxDragIdleNone, @"at rest: nothing");
  XCTAssertEqual(AstryxDragIdleUpdate(false, true, true, 1, false, true, 0, 0, true, true), AstryxDragIdleRetarget, @"a second toggle retargets the view's own timed move");
  XCTAssertEqual(AstryxDragIdleUpdate(false, true, true, 1, false, true, 1, 0, true, true), AstryxDragIdleNone, @"the same index during the move: nothing");
  XCTAssertEqual(AstryxDragIdleUpdate(false, true, false, 1, false, true, 0, 0, true, true), AstryxDragIdleNone, @"a release's settle is not retargeted");
  XCTAssertEqual(AstryxDragIdleUpdate(true, false, false, 0, false, true, 1, 0, true, true), AstryxDragIdleNone, @"a drag: nothing");
  XCTAssertEqual(AstryxDragIdleUpdate(false, false, false, 0, true, true, 0, 0, true, true), AstryxDragIdleNone, @"after a dismissal the view holds");
  XCTAssertEqual(AstryxDragIdleUpdate(false, false, false, 0, true, true, 1, 0, true, true), AstryxDragIdleNone, @"after a dismissal an index change holds too");
}


- (void)testAFingerStillForTheStopTimeBeforeLiftingCarriesNoVelocity
{
  XCTAssertEqual(AstryxDragReleaseVelocity(1200, 0), 1200);
  XCTAssertEqual(AstryxDragReleaseVelocity(-800, 39), -800);
  XCTAssertEqual(AstryxDragReleaseVelocity(1200, 40), 1200);
  XCTAssertEqual(AstryxDragReleaseVelocity(1200, 41), 0);
  XCTAssertEqual(AstryxDragReleaseVelocity(-800, 99), 0);
  XCTAssertEqual(AstryxDragReleaseVelocity(-800, 1300), 0);
}

@end
