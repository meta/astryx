// Copyright (c) Meta Platforms, Inc. and affiliates.

// The drag-and-snap view's release after a finger that stopped (AstryxDragReleaseVelocity; the Android twin is
// DragSnapStepFlickTest's stop cases): a fast move that the finger then holds still for the stop time before lifting
// carries no flick, so the view lands by position; lifted without the stop, the same move's flick decides (the step
// flick). Drives the view's own release path (its pan velocity rule, then the release) with explicit times; hosted only
// because the controls tests live there.
#import <XCTest/XCTest.h>

#import <objc/runtime.h>

#import <react/renderer/components/AstryxPlatformSpec/Props.h>

#import "../../AstryxDragSnap.h"

using namespace facebook::react;

@interface AstryxDragSnap (StoppedFingerForTesting)
- (double)panReleaseVelocity:(double)vPtPerS now:(CFTimeInterval)now;
- (void)releaseWithVelocity:(double)vPtPerS;
- (void)tick:(CFTimeInterval)dt;
- (void)stop;
@end

@interface AstryxDragSnapStoppedFingerTests : XCTestCase
@end

@implementation AstryxDragSnapStoppedFingerTests {
  AstryxDragSnap *_drag;
  std::shared_ptr<AstryxDragSnapProps> _props;
}

- (void)setUp
{
  [super setUp];
  _drag = [[AstryxDragSnap alloc] initWithFrame:CGRectMake(0, 0, 40, 24)];
  // A switch's thumb: two rests 20 pt apart (midpoint 10), held at both ends, the step flick at 0.125 pt/ms.
  _props = std::make_shared<AstryxDragSnapProps>();
  _props->dragAxis = AstryxDragSnapDragAxis::Horizontal;
  _props->detents = {0, 20};
  _props->restIndex = 0;
  _props->horizontalBefore = 0;
  _props->horizontalAfter = 0;
  _props->horizontalDismissBefore = NAN;
  _props->horizontalDismissAfter = NAN;
  _props->canDismiss = false;
  _props->dragEnabled = true;
  _props->reduceMotion = false;
  _props->claim = 8;
  _props->springStiffness = 300;
  _props->springDamping = 34.6;
  _props->springMass = 1;
  _props->stepFlickVelocity = 0.125;
  _props->stepFlickMinTravel = 0;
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
  [self settle];
}

/** Frames until the view's move has landed (none when it is not moving: tick: is the move's frame). */
- (void)settle
{
  Ivar moving = class_getInstanceVariable(AstryxDragSnap.class, "_moving");
  XCTAssertTrue(moving != nullptr, @"AstryxDragSnap keeps _moving");
  for (int frame = 0; frame < 240 && moving && *(BOOL *)((uint8_t *)(__bridge void *)_drag + ivar_getOffset(moving)); frame++) {
    [_drag tick:1.0 / 60];
  }
}

- (void)setDouble:(const char *)name to:(double)value
{
  Ivar ivar = class_getInstanceVariable(AstryxDragSnap.class, name);
  XCTAssertTrue(ivar != nullptr, @"AstryxDragSnap keeps %s", name);
  if (ivar) *(double *)((uint8_t *)(__bridge void *)_drag + ivar_getOffset(ivar)) = value;
}

- (NSInteger)restIndex
{
  Ivar ivar = class_getInstanceVariable(AstryxDragSnap.class, "_restIndex");
  return ivar ? *(NSInteger *)((uint8_t *)(__bridge void *)_drag + ivar_getOffset(ivar)) : -1;
}

/** A release at `at` from the rest `from`, the pan's velocity `v` (pt/s), the finger last moving `stillMs` before the lift. */
- (NSInteger)releaseFrom:(double)from at:(double)at velocity:(double)v stillMs:(double)stillMs
{
  const CFTimeInterval now = 1000;
  [self setDouble:"_base" to:from];
  [self setDouble:"_position" to:at];
  [self setDouble:"_raw" to:at];
  [self setDouble:"_travel" to:at - from];
  [self setDouble:"_lastMoveAt" to:now - stillMs / 1000.0];
  [_drag releaseWithVelocity:[_drag panReleaseVelocity:v now:now]];
  [self settle];
  return [self restIndex];
}

- (void)testAFastMoveTowardOnHeldStillShortOfTheMidpointLandsByPosition
{
  // At 8 pt (short of the midpoint) moving at 400 pt/s toward the far rest, then 200 ms still: no flick is left.
  XCTAssertEqual([self releaseFrom:0 at:8 velocity:400 stillMs:200], 0);
}

- (void)testTheSameMoveLiftedWithoutAStopStepsOnByTheFlick
{
  XCTAssertEqual([self releaseFrom:0 at:8 velocity:400 stillMs:10], 1);
}

- (void)testAFastMoveBackHeldStillAboveTheMidpointStaysByPosition
{
  _props->restIndex = 1;
  [self apply];
  XCTAssertEqual([self restIndex], 1);
  XCTAssertEqual([self releaseFrom:20 at:12 velocity:-400 stillMs:200], 1);
}

- (void)testTheSameMoveBackLiftedWithoutAStopStepsBackByTheFlick
{
  _props->restIndex = 1;
  [self apply];
  XCTAssertEqual([self releaseFrom:20 at:12 velocity:-400 stillMs:10], 0);
}

@end
