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

@end
