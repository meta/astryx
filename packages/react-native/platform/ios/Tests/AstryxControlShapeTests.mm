// Copyright (c) Meta Platforms, Inc. and affiliates.

// XCTest of the control shape rule (common/cpp/AstryxControls/AstryxControlShape.h): the theme's element radius on a
// system button. The Kotlin twin is ControlShapeTest.kt.
#import <XCTest/XCTest.h>

#include <cmath>

#import "AstryxControlShape.h"

using astryx::controls::buttonCornerRadius;

@interface AstryxControlShapeTests : XCTestCase
@end

@implementation AstryxControlShapeTests

- (void)testAStandardButtonTakesTheThemesElementRadius
{
  XCTAssertEqualWithAccuracy(buttonCornerRadius(10, false), 10, 1e-9);
  XCTAssertEqualWithAccuracy(buttonCornerRadius(6.5, false, 44), 6.5, 1e-9);
}

- (void)testNoRadiusKeepsTheSystemsOwnCorners
{
  XCTAssertEqual(buttonCornerRadius(0, false), 0);
  XCTAssertEqual(buttonCornerRadius(-4, false), 0);
  XCTAssertEqual(buttonCornerRadius(NAN, false), 0);
  XCTAssertEqual(buttonCornerRadius(INFINITY, false), 0);
}

- (void)testGlassKeepsTheSystemsCapsule
{
  XCTAssertEqual(buttonCornerRadius(10, true), 0);
  XCTAssertEqual(buttonCornerRadius(9999, true, 44), 0);
}

- (void)testTheRadiusIsCappedAtHalfTheHeightWhenKnown
{
  XCTAssertEqualWithAccuracy(buttonCornerRadius(9999, false, 44), 22, 1e-9);
  XCTAssertEqualWithAccuracy(buttonCornerRadius(22, false, 44), 22, 1e-9);
  // An unknown height (0 or less) caps nothing.
  XCTAssertEqualWithAccuracy(buttonCornerRadius(9999, false, 0), 9999, 1e-9);
}

@end
