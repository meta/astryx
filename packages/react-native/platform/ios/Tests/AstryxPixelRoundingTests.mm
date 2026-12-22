// Copyright (c) Meta Platforms, Inc. and affiliates.

// The native Button's fitting size rounds up to the device pixel, not to whole points (ios/controls/AstryxPixelRounding.h,
// used by AstryxNativeButtonView): UIKit's 34.333 pt medium button stays 34.333 at 3x (103 px) and is 34.5 at 2x (69 px).
#import <XCTest/XCTest.h>

#import "AstryxPixelRounding.h"

@interface AstryxPixelRoundingTests : XCTestCase
@end

@implementation AstryxPixelRoundingTests

- (void)testThirdOfAPointAtThreeTimesStaysOnItsPixel
{
  XCTAssertEqualWithAccuracy(AstryxCeilToPixel(103.0 / 3.0, 3), 103.0 / 3.0, 1e-9);
  XCTAssertEqualWithAccuracy(AstryxCeilToPixel(34.333333, 3), 103.0 / 3.0, 1e-9);
  XCTAssertEqualWithAccuracy(AstryxCeilToPixel(34.3333334, 3), 103.0 / 3.0, 1e-9);
}

- (void)testThirdOfAPointAtTwoTimesRoundsUpToTheNextPixel
{
  XCTAssertEqualWithAccuracy(AstryxCeilToPixel(103.0 / 3.0, 2), 34.5, 1e-9);
}

- (void)testWholeAndPartPixels
{
  XCTAssertEqualWithAccuracy(AstryxCeilToPixel(35, 3), 35, 1e-9);
  XCTAssertEqualWithAccuracy(AstryxCeilToPixel(35, 2), 35, 1e-9);
  // A part of a pixel beyond the tolerance takes the next pixel: never smaller than the system's size.
  XCTAssertEqualWithAccuracy(AstryxCeilToPixel(34.34, 3), 104.0 / 3.0, 1e-9);
  XCTAssertEqualWithAccuracy(AstryxCeilToPixel(80.1, 2), 80.5, 1e-9);
  XCTAssertEqualWithAccuracy(AstryxCeilToPixel(80.1, 1), 81, 1e-9);
}

- (void)testNoScaleCountsAsOne
{
  XCTAssertEqualWithAccuracy(AstryxCeilToPixel(34.333, 0), 35, 1e-9);
}

@end
