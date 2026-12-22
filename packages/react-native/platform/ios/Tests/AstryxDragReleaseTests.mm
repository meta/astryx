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

@end
