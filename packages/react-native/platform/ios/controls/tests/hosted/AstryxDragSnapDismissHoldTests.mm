// Copyright (c) Meta Platforms, Inc. and affiliates.

// The drag-and-snap view's hold after a dismissal on iOS (named contract feature AstryxDragSnap.dismiss-hold; the Android
// twin is DragSnapDismissVelocityTest's hold case): once a release dismisses, a prop change (detents, the rest index)
// does not move the view back to its rest (no frame), so the component's exit on the values it drives runs to its end;
// the next command (or drag) clears the hold and the view rests on its index again. Drives the release rule and the
// props → finalizeUpdates path; hosted only because the controls tests live there.
#import <XCTest/XCTest.h>

#import <objc/runtime.h>

#import <react/renderer/components/AstryxPlatformSpec/Props.h>

#import "../../AstryxDragSnap.h"

using namespace facebook::react;

@interface AstryxDragSnap (DismissHoldForTesting)
- (void)releaseWithVelocity:(double)vPtPerS;
- (void)snapTo:(NSInteger)index animated:(BOOL)animated;
- (void)stop;
@end

@interface AstryxDragSnapDismissHoldTests : XCTestCase
@end

@implementation AstryxDragSnapDismissHoldTests {
  AstryxDragSnap *_drag;
  std::shared_ptr<AstryxDragSnapProps> _props;
}

- (void)setUp
{
  [super setUp];
  _drag = [[AstryxDragSnap alloc] initWithFrame:CGRectMake(0, 0, 320, 80)];
  // A Toast's sideways swipe: one rest, free past it both ways, dismiss lines at ±100 pt.
  _props = std::make_shared<AstryxDragSnapProps>();
  _props->dragAxis = AstryxDragSnapDragAxis::Horizontal;
  _props->detents = {0};
  _props->restIndex = 0;
  _props->horizontalBefore = -1;
  _props->horizontalAfter = -1;
  _props->horizontalDismissBefore = -100;
  _props->horizontalDismissAfter = 100;
  _props->canDismiss = true;
  _props->dragEnabled = true;
  _props->reduceMotion = true;
  _props->claim = 6;
  _props->springStiffness = 300;
  _props->springDamping = 34.6;
  _props->springMass = 1;
  [self apply];
}

- (void)tearDown
{
  [_drag stop];
  [super tearDown];
}

- (void)apply
{
  auto next = std::make_shared<AstryxDragSnapProps>(*_props);
  Props::Shared shared = next;
  [_drag updateProps:shared oldProps:shared];
  [_drag finalizeUpdates:RNComponentViewUpdateMaskProps];
}

- (Ivar)ivar:(const char *)name
{
  Ivar ivar = class_getInstanceVariable(AstryxDragSnap.class, name);
  XCTAssertTrue(ivar != nullptr, @"AstryxDragSnap keeps %s", name);
  return ivar;
}

- (double)doubleIvar:(const char *)name
{
  Ivar ivar = [self ivar:name];
  return ivar ? *(double *)((uint8_t *)(__bridge void *)_drag + ivar_getOffset(ivar)) : NAN;
}

- (void)setDoubleIvar:(const char *)name to:(double)value
{
  Ivar ivar = [self ivar:name];
  if (ivar) *(double *)((uint8_t *)(__bridge void *)_drag + ivar_getOffset(ivar)) = value;
}

- (BOOL)boolIvar:(const char *)name
{
  Ivar ivar = [self ivar:name];
  return ivar ? *(BOOL *)((uint8_t *)(__bridge void *)_drag + ivar_getOffset(ivar)) : NO;
}

/** A throw past the after line, released at 2 pt/ms: the release the pan's end makes. */
- (void)dismissAt:(double)at
{
  [self setDoubleIvar:"_base" to:0];
  [self setDoubleIvar:"_position" to:at];
  [self setDoubleIvar:"_raw" to:at];
  [self setDoubleIvar:"_travel" to:at];
  [_drag releaseWithVelocity:2000];
}

- (void)testAfterADismissalAPropChangeDoesNotMoveTheViewBackToItsRest
{
  [self dismissAt:160];
  XCTAssertTrue([self boolIvar:"_dismissHold"], @"a dismissal holds the view");
  // The component's exit runs; meanwhile its props change (a Toast's measured width, a palette's height).
  _props->detents = {30};
  [self apply];
  XCTAssertEqualWithAccuracy([self doubleIvar:"_position"], 160, 0.01, @"held where it was let go: no frame back to rest");
  _props->restIndex = 0;
  _props->horizontalDismissAfter = 140;
  [self apply];
  XCTAssertEqualWithAccuracy([self doubleIvar:"_position"], 160, 0.01);
  XCTAssertTrue([self boolIvar:"_dismissHold"]);
}

- (void)testTheNextCommandClearsTheHoldAndTheViewRestsOnItsNewRest
{
  [self dismissAt:160];
  _props->detents = {30};
  [self apply];
  [_drag snapTo:0 animated:NO];
  XCTAssertFalse([self boolIvar:"_dismissHold"]);
  XCTAssertEqualWithAccuracy([self doubleIvar:"_position"], 30, 0.01, @"the command lands on the new rest");
}

- (void)testAReleaseThatSettlesBackHoldsNothing
{
  [self setDoubleIvar:"_base" to:0];
  [self setDoubleIvar:"_position" to:40];
  [self setDoubleIvar:"_raw" to:40];
  [self setDoubleIvar:"_travel" to:40];
  [_drag releaseWithVelocity:0];
  XCTAssertFalse([self boolIvar:"_dismissHold"]);
  _props->detents = {30};
  [self apply];
  XCTAssertEqualWithAccuracy([self doubleIvar:"_position"], 30, 0.01, @"without a dismissal the view follows its rest");
}

@end
