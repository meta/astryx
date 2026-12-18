// Copyright (c) Meta Platforms, Inc. and affiliates.

// XCTest of the display-link frame-rate policy (ios/AstryxDisplayLinkPolicy.h): the rates per phase and power state,
// the application to a link, the registry's re-application when Low Power Mode changes, and that a released link
// drops out of it.
#import <XCTest/XCTest.h>

#import "AstryxDisplayLinkPolicy.h"

@interface AstryxDisplayLinkPolicyTickTarget : NSObject
- (void)tick:(CADisplayLink *)link;
@end

@implementation AstryxDisplayLinkPolicyTickTarget
- (void)tick:(CADisplayLink *)link
{
}
@end

@interface AstryxDisplayLinkPolicyTests : XCTestCase
@end

@implementation AstryxDisplayLinkPolicyTests {
  AstryxDisplayLinkPolicyTickTarget *_target;
}

- (void)setUp
{
  [super setUp];
  _target = [AstryxDisplayLinkPolicyTickTarget new];
}

/// A link that is never added to a run loop (the policy only sets its range).
- (CADisplayLink *)makeLink
{
  return [CADisplayLink displayLinkWithTarget:_target selector:@selector(tick:)];
}

static void AssertRates(AstryxDisplayLinkRates rates, float minimum, float maximum, float preferred, const char *what)
{
  XCTAssertEqualWithAccuracy(rates.minimum, minimum, 1e-6, @"%s minimum", what);
  XCTAssertEqualWithAccuracy(rates.maximum, maximum, 1e-6, @"%s maximum", what);
  XCTAssertEqualWithAccuracy(rates.preferred, preferred, 1e-6, @"%s preferred", what);
}

#pragma mark The policy as a function (phase × Low Power Mode)

- (void)testInteractingAndAnimatingPrefer120Within80To120
{
  AssertRates(AstryxDisplayLinkRatesForPhase(AstryxDisplayLinkPhaseInteracting, NO), 80, 120, 120, "interacting");
  AssertRates(AstryxDisplayLinkRatesForPhase(AstryxDisplayLinkPhaseAnimating, NO), 80, 120, 120, "animating");
}

- (void)testIdleIs60
{
  AssertRates(AstryxDisplayLinkRatesForPhase(AstryxDisplayLinkPhaseIdle, NO), 30, 60, 60, "idle");
}

- (void)testLowPowerModeCapsEveryPhaseAt60
{
  AssertRates(AstryxDisplayLinkRatesForPhase(AstryxDisplayLinkPhaseInteracting, YES), 60, 60, 60, "interacting, low power");
  AssertRates(AstryxDisplayLinkRatesForPhase(AstryxDisplayLinkPhaseAnimating, YES), 60, 60, 60, "animating, low power");
  AssertRates(AstryxDisplayLinkRatesForPhase(AstryxDisplayLinkPhaseIdle, YES), 30, 60, 60, "idle, low power");
}

- (void)testEveryRangeIsOrderedAndWithinProMotionsBounds
{
  AstryxDisplayLinkPhase phases[] = {AstryxDisplayLinkPhaseIdle, AstryxDisplayLinkPhaseInteracting, AstryxDisplayLinkPhaseAnimating};
  for (AstryxDisplayLinkPhase phase : phases) {
    BOOL powers[] = {NO, YES};
    for (BOOL lowPower : powers) {
      AstryxDisplayLinkRates rates = AstryxDisplayLinkRatesForPhase(phase, lowPower);
      XCTAssertLessThanOrEqual(rates.minimum, rates.preferred, @"phase %ld low power %d", (long)phase, lowPower);
      XCTAssertLessThanOrEqual(rates.preferred, rates.maximum, @"phase %ld low power %d", (long)phase, lowPower);
      XCTAssertGreaterThanOrEqual(rates.minimum, 10, @"phase %ld low power %d", (long)phase, lowPower);
      XCTAssertLessThanOrEqual(rates.maximum, 120, @"phase %ld low power %d", (long)phase, lowPower);
      if (lowPower) XCTAssertLessThanOrEqual(rates.maximum, 60, @"low power caps phase %ld", (long)phase);
    }
  }
}

- (void)testAnUnknownPhaseTakesTheIdleRates
{
  AssertRates(AstryxDisplayLinkRatesForPhase((AstryxDisplayLinkPhase)99, NO), 30, 60, 60, "unknown phase");
}

#pragma mark Applying to a link

- (void)testApplySetsTheLinksRangeAndRecordsThePhase
{
  CADisplayLink *link = [self makeLink];
  XCTAssertNil(AstryxDisplayLinkPolicyPhase(link), @"not under the policy before it is applied");
  AstryxDisplayLinkApplyPolicy(link, AstryxDisplayLinkPhaseAnimating);
  XCTAssertEqualObjects(AstryxDisplayLinkPolicyPhase(link), @(AstryxDisplayLinkPhaseAnimating));
  if (@available(iOS 15.0, *)) {
    AstryxDisplayLinkRates expected = AstryxDisplayLinkRatesForPhase(AstryxDisplayLinkPhaseAnimating, NSProcessInfo.processInfo.lowPowerModeEnabled);
    XCTAssertEqualWithAccuracy(link.preferredFrameRateRange.minimum, expected.minimum, 1e-6);
    XCTAssertEqualWithAccuracy(link.preferredFrameRateRange.maximum, expected.maximum, 1e-6);
    XCTAssertEqualWithAccuracy(link.preferredFrameRateRange.preferred, expected.preferred, 1e-6);
  }
  [link invalidate];
}

- (void)testALaterPhaseReplacesTheEarlierOne
{
  CADisplayLink *link = [self makeLink];
  AstryxDisplayLinkApplyPolicy(link, AstryxDisplayLinkPhaseInteracting);
  AstryxDisplayLinkApplyPolicy(link, AstryxDisplayLinkPhaseIdle);
  XCTAssertEqualObjects(AstryxDisplayLinkPolicyPhase(link), @(AstryxDisplayLinkPhaseIdle));
  if (@available(iOS 15.0, *)) XCTAssertEqualWithAccuracy(link.preferredFrameRateRange.maximum, 60, 1e-6);
  [link invalidate];
}

- (void)testReapplyFollowsThePowerStateOnEveryLiveLink
{
  CADisplayLink *animating = [self makeLink];
  CADisplayLink *interacting = [self makeLink];
  CADisplayLink *idle = [self makeLink];
  AstryxDisplayLinkApplyPolicy(animating, AstryxDisplayLinkPhaseAnimating);
  AstryxDisplayLinkApplyPolicy(interacting, AstryxDisplayLinkPhaseInteracting);
  AstryxDisplayLinkApplyPolicy(idle, AstryxDisplayLinkPhaseIdle);
  if (@available(iOS 15.0, *)) {
    AstryxDisplayLinkPolicyReapply(YES);
    XCTAssertEqualWithAccuracy(animating.preferredFrameRateRange.maximum, 60, 1e-6, @"Low Power Mode caps a settle");
    XCTAssertEqualWithAccuracy(animating.preferredFrameRateRange.preferred, 60, 1e-6);
    XCTAssertEqualWithAccuracy(interacting.preferredFrameRateRange.maximum, 60, 1e-6, @"Low Power Mode caps a drag");
    XCTAssertEqualWithAccuracy(idle.preferredFrameRateRange.maximum, 60, 1e-6);
    AstryxDisplayLinkPolicyReapply(NO);
    XCTAssertEqualWithAccuracy(animating.preferredFrameRateRange.maximum, 120, 1e-6, @"leaving Low Power Mode restores the settle's range");
    XCTAssertEqualWithAccuracy(animating.preferredFrameRateRange.preferred, 120, 1e-6);
    XCTAssertEqualWithAccuracy(animating.preferredFrameRateRange.minimum, 80, 1e-6);
    XCTAssertEqualWithAccuracy(interacting.preferredFrameRateRange.maximum, 120, 1e-6);
    XCTAssertEqualWithAccuracy(idle.preferredFrameRateRange.maximum, 60, 1e-6, @"idle stays 60 either way");
  }
  [animating invalidate];
  [interacting invalidate];
  [idle invalidate];
}

- (void)testAReleasedLinkDropsOutOfThePolicy
{
  __weak CADisplayLink *weakLink = nil;
  @autoreleasepool {
    CADisplayLink *link = [self makeLink];
    AstryxDisplayLinkApplyPolicy(link, AstryxDisplayLinkPhaseAnimating);
    XCTAssertNotNil(AstryxDisplayLinkPolicyPhase(link));
    weakLink = link;
    [link invalidate];
    link = nil;
  }
  XCTAssertNil(weakLink, @"an invalidated link released by its owner is gone");
  // Nothing to re-apply to: the call must not touch a dead entry.
  AstryxDisplayLinkPolicyReapply(YES);
  AstryxDisplayLinkPolicyReapply(NO);
}

- (void)testANilLinkIsANoOp
{
  AstryxDisplayLinkApplyPolicy(nil, AstryxDisplayLinkPhaseAnimating);
  XCTAssertNil(AstryxDisplayLinkPolicyPhase(nil));
}

@end
