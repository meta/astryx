// Copyright (c) Meta Platforms, Inc. and affiliates.

// The drag-and-snap view's timed moves on iOS (named contract feature AstryxDragSnap.timed-move; the Android twin is
// DragSnapTimedMoveTest): a rest index change while idle moves the view on the timed curve (frames between the ends,
// landing on the new rest), and a second change while that move runs retargets it at once. Drives the view's own
// props → finalizeUpdates → tick: path with explicit frame times; hosted only because the controls tests live there.
#import <XCTest/XCTest.h>

#import <objc/runtime.h>

#import <react/renderer/components/AstryxPlatformSpec/Props.h>

#import "../../AstryxDragSnap.h"

using namespace facebook::react;

@interface AstryxDragSnap (TimedMoveForTesting)
- (void)tick:(CFTimeInterval)dt;
- (void)stop;
@end

@interface AstryxDragSnapTimedMoveTests : XCTestCase
@end

@implementation AstryxDragSnapTimedMoveTests {
  AstryxDragSnap *_drag;
  std::shared_ptr<AstryxDragSnapProps> _props;
}

- (void)setUp
{
  [super setUp];
  _drag = [[AstryxDragSnap alloc] initWithFrame:CGRectMake(0, 0, 40, 24)];
  // A switch's thumb: two rests 20 pt apart, held at both ends, moves on 150 ms of the theme's standard ease.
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
  _props->moveDuration = 150;
  _props->moveEasing = {0.24, 1, 0.4, 1};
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

- (double)doubleIvar:(const char *)name
{
  Ivar ivar = class_getInstanceVariable(AstryxDragSnap.class, name);
  XCTAssertTrue(ivar != nullptr, @"AstryxDragSnap keeps %s", name);
  return ivar ? *(double *)((uint8_t *)(__bridge void *)_drag + ivar_getOffset(ivar)) : NAN;
}

- (BOOL)boolIvar:(const char *)name
{
  Ivar ivar = class_getInstanceVariable(AstryxDragSnap.class, name);
  XCTAssertTrue(ivar != nullptr, @"AstryxDragSnap keeps %s", name);
  return ivar ? *(BOOL *)((uint8_t *)(__bridge void *)_drag + ivar_getOffset(ivar)) : NO;
}

- (NSInteger)integerIvar:(const char *)name
{
  Ivar ivar = class_getInstanceVariable(AstryxDragSnap.class, name);
  XCTAssertTrue(ivar != nullptr, @"AstryxDragSnap keeps %s", name);
  return ivar ? *(NSInteger *)((uint8_t *)(__bridge void *)_drag + ivar_getOffset(ivar)) : -1;
}

- (void)testAnIdleRestChangeMovesOnTheTimedCurveAndLandsOnTheNewRest
{
  XCTAssertEqualWithAccuracy([self doubleIvar:"_position"], 0, 0.01);
  _props->restIndex = 1;
  [self apply];
  XCTAssertTrue([self boolIvar:"_moving"], @"an index change while anchored starts a timed move");
  XCTAssertTrue([self boolIvar:"_timed"]);
  [_drag tick:0.03];
  const double partWay = [self doubleIvar:"_position"];
  XCTAssertGreaterThan(partWay, 0.5, @"a move, not a jump");
  XCTAssertLessThan(partWay, 19.5);
  for (int frame = 0; frame < 20 && [self boolIvar:"_moving"]; frame++) [_drag tick:1.0 / 60];
  XCTAssertFalse([self boolIvar:"_moving"]);
  XCTAssertEqualWithAccuracy([self doubleIvar:"_position"], 20, 0.01);
  XCTAssertEqual([self integerIvar:"_restIndex"], 1);
}

- (void)testASecondChangeDuringTheMoveRetargetsItAtOnce
{
  _props->restIndex = 1;
  [self apply];
  [_drag tick:0.04];
  XCTAssertGreaterThan([self doubleIvar:"_position"], 0.5);
  _props->restIndex = 0;
  [self apply];
  XCTAssertTrue([self boolIvar:"_moving"], @"the newer index retargets the running move");
  XCTAssertEqual([self integerIvar:"_goalIndex"], 0);
  for (int frame = 0; frame < 20 && [self boolIvar:"_moving"]; frame++) [_drag tick:1.0 / 60];
  XCTAssertEqualWithAccuracy([self doubleIvar:"_position"], 0, 0.01);
  XCTAssertEqual([self integerIvar:"_restIndex"], 0);
}

- (void)testWithoutATimedMoveAnIndexChangeAnchorsWithoutMotion
{
  _props->moveDuration = 0;
  [self apply];
  _props->restIndex = 1;
  [self apply];
  XCTAssertFalse([self boolIvar:"_moving"]);
  XCTAssertEqualWithAccuracy([self doubleIvar:"_position"], 20, 0.01);
}

@end
