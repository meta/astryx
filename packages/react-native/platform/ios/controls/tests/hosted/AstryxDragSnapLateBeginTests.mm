// Copyright (c) Meta Platforms, Inc. and affiliates.

// A fast drag that UIKit begins only after the finger has lifted (measured on iOS 26.2: a 26 pt XCUITest drag over a
// switch's thumb, 2 of 15 tries, the touch-up 14-18 ms after the pan passed its threshold but before its .began): the
// pan's first step still counts the travel from the touch-down, so the drag lands where it was thrown, as when the pan
// begins first. Drives the view's own touch watcher and pan handler with a recorded pan; hosted only because the controls
// tests live there.
#import <UIKit/UIGestureRecognizerSubclass.h>
#import <XCTest/XCTest.h>

#import <objc/runtime.h>

#import <react/renderer/components/AstryxPlatformSpec/Props.h>

#import "../../AstryxDragSnap.h"

using namespace facebook::react;

@interface AstryxDragSnap (LateBeginForTesting)
- (void)touchDownAt:(CGPoint)windowPoint;
- (void)touchUp;
- (void)onPan:(UIPanGestureRecognizer *)pan;
- (void)tick:(CFTimeInterval)dt;
- (void)stop;
@end

/** A pan whose state, place, translation and velocity the test sets (UIKit's own can't be driven from a test). */
@interface AstryxRecordedPan : UIPanGestureRecognizer
@property (nonatomic) UIGestureRecognizerState recordedState;
@property (nonatomic) CGPoint location;
@property (nonatomic) CGPoint translation;
@property (nonatomic) CGPoint speed;
@end

@implementation AstryxRecordedPan
- (UIGestureRecognizerState)state
{
  return self.recordedState;
}
- (CGPoint)locationInView:(UIView *)view
{
  return self.location;
}
- (CGPoint)translationInView:(UIView *)view
{
  return self.translation;
}
- (CGPoint)velocityInView:(UIView *)view
{
  return self.speed;
}
@end

@interface AstryxDragSnapLateBeginTests : XCTestCase
@end

@implementation AstryxDragSnapLateBeginTests {
  AstryxDragSnap *_drag;
  AstryxRecordedPan *_pan;
}

- (void)setUp
{
  [super setUp];
  _drag = [[AstryxDragSnap alloc] initWithFrame:CGRectMake(0, 0, 40, 24)];
  // The Switch's thumb (md): rests 12 pt apart, held at both ends, the step flick, its landing on a timed curve.
  auto props = std::make_shared<AstryxDragSnapProps>();
  props->dragAxis = AstryxDragSnapDragAxis::Horizontal;
  props->detents = {0, 12};
  props->restIndex = 0;
  props->horizontalBefore = 0;
  props->horizontalAfter = 0;
  props->horizontalDismissBefore = NAN;
  props->horizontalDismissAfter = NAN;
  props->canDismiss = false;
  props->dragEnabled = true;
  props->reduceMotion = false;
  props->claim = 8;
  props->springStiffness = 300;
  props->springDamping = 34.6;
  props->springMass = 1;
  props->stepFlickVelocity = 0.125;
  props->stepFlickMinTravel = 0;
  props->moveDuration = 150;
  props->moveEasing = {0.24, 1, 0.4, 1};
  props->moveSettles = true;
  Props::Shared shared = props;
  [_drag updateProps:shared oldProps:shared];
  [_drag finalizeUpdates:RNComponentViewUpdateMaskProps];
  // The view's own pan, replaced by a recorded one.
  _pan = [[AstryxRecordedPan alloc] initWithTarget:nil action:nil];
  Ivar pan = class_getInstanceVariable(AstryxDragSnap.class, "_pan");
  XCTAssertTrue(pan != nullptr, @"AstryxDragSnap keeps its pan in _pan");
  if (pan) object_setIvar(_drag, pan, _pan);
}

- (void)tearDown
{
  [_drag stop];
  [super tearDown];
}

- (NSInteger)restIndex
{
  Ivar ivar = class_getInstanceVariable(AstryxDragSnap.class, "_restIndex");
  return ivar ? *(NSInteger *)((uint8_t *)(__bridge void *)_drag + ivar_getOffset(ivar)) : -1;
}

- (void)settle
{
  Ivar moving = class_getInstanceVariable(AstryxDragSnap.class, "_moving");
  for (int frame = 0; frame < 240 && moving && *(BOOL *)((uint8_t *)(__bridge void *)_drag + ivar_getOffset(moving)); frame++) {
    [_drag tick:1.0 / 60];
  }
}

/** The pan at `state`: the finger at x (window), UIKit's translation (0 at .began: it leaves out its threshold), 500 pt/s. */
- (void)pan:(UIGestureRecognizerState)state atX:(double)x
{
  _pan.recordedState = state;
  _pan.location = CGPointMake(x, 360);
  _pan.translation = CGPointZero;
  _pan.speed = CGPointMake(500, 0);
  [_drag onPan:_pan];
}

- (void)testAFastDragThatBeginsAfterTheLiftStillLandsWhereItWasThrown
{
  // Down on the off thumb at 347, the finger 17.7 pt on and already lifted when the pan begins (the failing order).
  [_drag touchDownAt:CGPointMake(347, 360)];
  [_drag touchUp];
  [self pan:UIGestureRecognizerStateBegan atX:364.7];
  [self pan:UIGestureRecognizerStateEnded atX:364.7];
  [self settle];
  XCTAssertEqual([self restIndex], 1, @"the drag lands on, as when the pan begins before the lift");
}

- (void)testTheSameDragBegunBeforeTheLiftLandsOn
{
  [_drag touchDownAt:CGPointMake(347, 360)];
  [self pan:UIGestureRecognizerStateBegan atX:364.7];
  [self pan:UIGestureRecognizerStateEnded atX:364.7];
  [_drag touchUp];
  [self settle];
  XCTAssertEqual([self restIndex], 1);
}

@end
