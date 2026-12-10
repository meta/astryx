// Copyright (c) Meta Platforms, Inc. and affiliates.

// How a host applies a change of its status bar request (AstryxStatusBarApplyChange, AstryxStatusBarForwarding.h), the
// rule the stack screen and the presentation host follow. Hosted (an app process; the update runs as the hosts run it).
//
// - A style-only change (a light/dark switch) runs its update with animations off and no inherited animation, so UIKit
//   applies the new glyph colour without its fade, also when the caller is itself inside an animation block.
// - A visibility change (`statusBarHidden`, `autoHideHomeIndicator`) runs inside a 0.25 s animation block, so UIKit
//   plays the requested `statusBarAnimation`; with the style changing too, the visibility change wins.
// - The update runs once, synchronously, in both cases.
#import <XCTest/XCTest.h>

#import "../../../AstryxStatusBarForwarding.h"

@interface AstryxStatusBarChangeAnimationTests : XCTestCase
@end

typedef struct {
  NSInteger runs;
  BOOL animationsEnabled;
  NSTimeInterval inheritedDuration;
} AstryxStatusBarObservedUpdate;

static AstryxStatusBarObservedUpdate AstryxStatusBarObserve(BOOL visibilityChanged)
{
  __block AstryxStatusBarObservedUpdate observed = {0, NO, -1};
  AstryxStatusBarApplyChange(visibilityChanged, ^{
    observed.runs += 1;
    observed.animationsEnabled = UIView.areAnimationsEnabled;
    observed.inheritedDuration = UIView.inheritedAnimationDuration;
  });
  return observed;
}

@implementation AstryxStatusBarChangeAnimationTests

- (void)testAStyleOnlyChangeRunsWithoutAnAnimationBlock
{
  AstryxStatusBarObservedUpdate observed = AstryxStatusBarObserve(NO);
  XCTAssertEqual(observed.runs, 1);
  XCTAssertFalse(observed.animationsEnabled);
  XCTAssertEqualWithAccuracy(observed.inheritedDuration, 0, 0.0001);
  XCTAssertTrue(UIView.areAnimationsEnabled, @"animations are on again after the update");
}

- (void)testAStyleOnlyChangeInsideACallersAnimationBlockStillDoesNotAnimate
{
  __block AstryxStatusBarObservedUpdate observed = {0, YES, -1};
  [UIView animateWithDuration:0.4 animations:^{
    observed = AstryxStatusBarObserve(NO);
  }];
  XCTAssertEqual(observed.runs, 1);
  XCTAssertFalse(observed.animationsEnabled);
}

- (void)testAVisibilityChangeRunsInsideTheQuarterSecondAnimationBlock
{
  // statusBarHidden or autoHideHomeIndicator changed (with or without the style): UIKit plays statusBarAnimation.
  AstryxStatusBarObservedUpdate observed = AstryxStatusBarObserve(YES);
  XCTAssertEqual(observed.runs, 1);
  XCTAssertTrue(observed.animationsEnabled);
  XCTAssertEqualWithAccuracy(observed.inheritedDuration, 0.25, 0.0001);
}

- (void)testANilUpdateIsIgnored
{
  AstryxStatusBarApplyChange(NO, nil);
  AstryxStatusBarApplyChange(YES, nil);
}

@end
