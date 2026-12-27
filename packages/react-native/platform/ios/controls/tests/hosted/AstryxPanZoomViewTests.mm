// Copyright (c) Meta Platforms, Inc. and affiliates.

// The pan and zoom surface (ios/controls/AstryxPanZoomView.mm) in a real window: the programmatic camera and the pinch.
//   - animateTo moves contentOffset (and zoomScale) over the duration with eased progress: at 30 % of the time the
//     camera has covered easeInOut(0.3) ≈ 19 % of the way (less than linear: Apple Maps' "little movement at +0.3 s"),
//     at 100 % it is there; the scale moves geometrically;
//   - the completion fires exactly once (finished), and an interrupted animation ends once, unfinished;
//   - under Reduce Motion animateTo jumps and completes finished;
//   - a pinch with a synthesized scale keeps the content point under the focal point fixed, and that point follows the
//     fingers when they move;
//   - revision 2: with camera frames on, every pinch step and every animateTo step sends one frame (scale / x monotonic
//     toward the target), the rubber band's ease back too, and nothing once the camera settles; with them off, none.
//   - a real one-finger pan (touches synthesized through UIApplication's event path, so UIKit's own gesture arbitration
//     and UIScrollView's delegate calls run) sends a settled camera with reason 'gesture' when it ends with no glide,
//     when its glide ends, when its bounce ends, and when a touch stops its glide.
//   - revision 3, onTap (real touches): a single tap sends one tap, only after the double-tap window (none at the lift),
//     with the content point (through the camera's scale) and the view point; a double tap zooms and sends none; a pan,
//     a two-finger pinch and a touch that stops a glide send none; the tap reaches React Native's event beat without any
//     other wake of the main run loop (the paint-latency test below).
// Hosted (a window and a display link). The test steps the animation clock itself (the display link is paused).
// Tolerances are a device pixel: UIScrollView rounds contentOffset to pixels (999.965 for 1000 at scale 1.23, 3×).
#import <XCTest/XCTest.h>

#import <dlfcn.h>
#import <mach/mach_time.h>
#import <QuartzCore/QuartzCore.h>
#import <objc/message.h>

#import "../../AstryxPanZoomCamera.h"
#import "../../AstryxPanZoomView.h"

namespace pz = astryx::panzoom;

/** UIScrollView rounds contentOffset to device pixels: one pixel (pt) is the tolerance for offsets, a pixel / scale for centres. */
static const double kPx = 0.34;

#pragma mark - Touch synthesis (test only; the same HID-backed UITouch path as AstryxDragSnapLargeContentTests.mm)

typedef struct __IOHIDEvent *AstryxPZHIDEventRef;
typedef AstryxPZHIDEventRef (*AstryxPZHIDCreateDigitizer)(CFAllocatorRef, uint64_t, uint32_t, uint32_t, uint32_t, uint32_t, uint32_t, double, double, double, double, double, Boolean, Boolean, uint32_t);
typedef AstryxPZHIDEventRef (*AstryxPZHIDCreateFinger)(CFAllocatorRef, uint64_t, uint32_t, uint32_t, uint32_t, double, double, double, double, double, double, double, double, double, double, Boolean, Boolean, uint32_t);
typedef void (*AstryxPZHIDAppend)(AstryxPZHIDEventRef, AstryxPZHIDEventRef, uint32_t);
typedef void (*AstryxPZHIDSetInteger)(AstryxPZHIDEventRef, uint32_t, CFIndex);
typedef void (*AstryxPZHIDSetSender)(AstryxPZHIDEventRef, uint64_t);

static AstryxPZHIDEventRef AstryxPZHIDEventForTouches(const CGPoint *points, NSUInteger count, UITouchPhase phase);

static AstryxPZHIDEventRef AstryxPZHIDEventForTouch(CGPoint point, UITouchPhase phase)
{
  return AstryxPZHIDEventForTouches(&point, 1, phase);
}

static AstryxPZHIDEventRef AstryxPZHIDEventForTouches(const CGPoint *points, NSUInteger count, UITouchPhase phase)
{
  static const uint32_t kHand = 3, kRange = 1 << 0, kTouch = 1 << 1, kPosition = 1 << 2, kDisplayIntegrated = (11 << 16) | 25;
  static void *iokit = dlopen("/System/Library/Frameworks/IOKit.framework/IOKit", RTLD_NOW);
  static auto createHand = (AstryxPZHIDCreateDigitizer)dlsym(iokit, "IOHIDEventCreateDigitizerEvent");
  static auto createFinger = (AstryxPZHIDCreateFinger)dlsym(iokit, "IOHIDEventCreateDigitizerFingerEventWithQuality");
  static auto append = (AstryxPZHIDAppend)dlsym(iokit, "IOHIDEventAppendEvent");
  static auto setInteger = (AstryxPZHIDSetInteger)dlsym(iokit, "IOHIDEventSetIntegerValue");
  static auto setSender = (AstryxPZHIDSetSender)dlsym(iokit, "IOHIDEventSetSenderID");
  if (createHand == nullptr || createFinger == nullptr || append == nullptr || setInteger == nullptr) return nullptr;
  uint64_t now = mach_absolute_time();
  AstryxPZHIDEventRef hand = createHand(kCFAllocatorDefault, now, kHand, 0, 0, kTouch, 0, 0, 0, 0, 0, 0, false, false, 0);
  setInteger(hand, kDisplayIntegrated, 1);
  if (setSender != nullptr) setSender(hand, 0x000000010000027F);
  BOOL touching = phase != UITouchPhaseEnded && phase != UITouchPhaseCancelled;
  uint32_t mask = phase == UITouchPhaseMoved ? kPosition : (kRange | kTouch);
  for (NSUInteger i = 0; i < count; i++) {
    AstryxPZHIDEventRef finger = createFinger(kCFAllocatorDefault, now, (uint32_t)(i + 1), (uint32_t)(i + 2), mask, points[i].x, points[i].y, 0, 0, 0, 5, 5, 1, 1, 1, touching, touching, 0);
    setInteger(finger, kDisplayIntegrated, 1);
    append(hand, finger, 0);
    CFRelease(finger);
  }
  return hand;
}

/** One finger on the window, delivered through -[UIApplication sendEvent:] (UIKit's gesture environment sees it). */
@interface AstryxPZSynthFinger : NSObject
- (instancetype)initAt:(CGPoint)point inWindow:(UIWindow *)window;
- (instancetype)initAt:(CGPoint)point inWindow:(UIWindow *)window tapCount:(NSUInteger)tapCount;
- (void)moveTo:(CGPoint)point;
- (void)lift;
@end

@implementation AstryxPZSynthFinger {
  UITouch *_touch;
  CGPoint _point;
}

- (instancetype)initAt:(CGPoint)point inWindow:(UIWindow *)window
{
  return [self initAt:point inWindow:window tapCount:1];
}

- (instancetype)initAt:(CGPoint)point inWindow:(UIWindow *)window tapCount:(NSUInteger)tapCount
{
  if (self = [super init]) {
    _point = point;
    _touch = [UITouch new];
    UIView *hit = [window hitTest:point withEvent:nil];
    ((void (*)(id, SEL, id))objc_msgSend)(_touch, NSSelectorFromString(@"setWindow:"), window);
    ((void (*)(id, SEL, CGPoint, BOOL))objc_msgSend)(_touch, NSSelectorFromString(@"_setLocationInWindow:resetPrevious:"), point, YES);
    ((void (*)(id, SEL, id))objc_msgSend)(_touch, NSSelectorFromString(@"setView:"), hit);
    if ([_touch respondsToSelector:NSSelectorFromString(@"setGestureView:")]) ((void (*)(id, SEL, id))objc_msgSend)(_touch, NSSelectorFromString(@"setGestureView:"), hit);
    if ([_touch respondsToSelector:NSSelectorFromString(@"_setIsTapToClick:")]) ((void (*)(id, SEL, BOOL))objc_msgSend)(_touch, NSSelectorFromString(@"_setIsTapToClick:"), NO);
    ((void (*)(id, SEL, NSUInteger))objc_msgSend)(_touch, NSSelectorFromString(@"setTapCount:"), tapCount);
    [self send:UITouchPhaseBegan];
  }
  return self;
}

- (void)send:(UITouchPhase)phase
{
  ((void (*)(id, SEL, NSInteger))objc_msgSend)(_touch, NSSelectorFromString(@"setPhase:"), phase);
  ((void (*)(id, SEL, double))objc_msgSend)(_touch, NSSelectorFromString(@"setTimestamp:"), NSProcessInfo.processInfo.systemUptime);
  AstryxPZHIDEventRef hid = AstryxPZHIDEventForTouch(_point, phase);
  ((void (*)(id, SEL, void *))objc_msgSend)(_touch, NSSelectorFromString(@"_setHidEvent:"), hid);
  UIEvent *event = ((UIEvent * (*)(id, SEL)) objc_msgSend)(UIApplication.sharedApplication, NSSelectorFromString(@"_touchesEvent"));
  ((void (*)(id, SEL))objc_msgSend)(event, NSSelectorFromString(@"_clearTouches"));
  ((void (*)(id, SEL, void *))objc_msgSend)(event, NSSelectorFromString(@"_setHIDEvent:"), hid);
  ((void (*)(id, SEL, id, BOOL))objc_msgSend)(event, NSSelectorFromString(@"_addTouch:forDelayedDelivery:"), _touch, NO);
  [UIApplication.sharedApplication sendEvent:event];
  if (hid != nullptr) CFRelease(hid);
}

- (void)moveTo:(CGPoint)point
{
  _point = point;
  ((void (*)(id, SEL, CGPoint, BOOL))objc_msgSend)(_touch, NSSelectorFromString(@"_setLocationInWindow:resetPrevious:"), point, NO);
  [self send:UITouchPhaseMoved];
}

- (void)lift
{
  [self send:UITouchPhaseEnded];
}

@end

/** Two fingers on the window in one touches event (a pinch): both touches move and lift together. */
@interface AstryxPZSynthTwoFingers : NSObject
- (instancetype)initAt:(CGPoint)a and:(CGPoint)b inWindow:(UIWindow *)window;
- (void)moveTo:(CGPoint)a and:(CGPoint)b;
- (void)lift;
@end

@implementation AstryxPZSynthTwoFingers {
  UITouch *_touches[2];
  CGPoint _points[2];
}

- (instancetype)initAt:(CGPoint)a and:(CGPoint)b inWindow:(UIWindow *)window
{
  if (self = [super init]) {
    _points[0] = a;
    _points[1] = b;
    for (int i = 0; i < 2; i++) {
      UITouch *touch = [UITouch new];
      UIView *hit = [window hitTest:_points[i] withEvent:nil];
      ((void (*)(id, SEL, id))objc_msgSend)(touch, NSSelectorFromString(@"setWindow:"), window);
      ((void (*)(id, SEL, CGPoint, BOOL))objc_msgSend)(touch, NSSelectorFromString(@"_setLocationInWindow:resetPrevious:"), _points[i], YES);
      ((void (*)(id, SEL, id))objc_msgSend)(touch, NSSelectorFromString(@"setView:"), hit);
      if ([touch respondsToSelector:NSSelectorFromString(@"setGestureView:")]) ((void (*)(id, SEL, id))objc_msgSend)(touch, NSSelectorFromString(@"setGestureView:"), hit);
      if ([touch respondsToSelector:NSSelectorFromString(@"_setIsTapToClick:")]) ((void (*)(id, SEL, BOOL))objc_msgSend)(touch, NSSelectorFromString(@"_setIsTapToClick:"), NO);
      ((void (*)(id, SEL, NSUInteger))objc_msgSend)(touch, NSSelectorFromString(@"setTapCount:"), 1);
      _touches[i] = touch;
    }
    [self send:UITouchPhaseBegan];
  }
  return self;
}

- (void)send:(UITouchPhase)phase
{
  AstryxPZHIDEventRef hid = AstryxPZHIDEventForTouches(_points, 2, phase);
  UIEvent *event = ((UIEvent * (*)(id, SEL)) objc_msgSend)(UIApplication.sharedApplication, NSSelectorFromString(@"_touchesEvent"));
  ((void (*)(id, SEL))objc_msgSend)(event, NSSelectorFromString(@"_clearTouches"));
  ((void (*)(id, SEL, void *))objc_msgSend)(event, NSSelectorFromString(@"_setHIDEvent:"), hid);
  for (int i = 0; i < 2; i++) {
    ((void (*)(id, SEL, NSInteger))objc_msgSend)(_touches[i], NSSelectorFromString(@"setPhase:"), phase);
    ((void (*)(id, SEL, double))objc_msgSend)(_touches[i], NSSelectorFromString(@"setTimestamp:"), NSProcessInfo.processInfo.systemUptime);
    ((void (*)(id, SEL, void *))objc_msgSend)(_touches[i], NSSelectorFromString(@"_setHidEvent:"), hid);
    ((void (*)(id, SEL, id, BOOL))objc_msgSend)(event, NSSelectorFromString(@"_addTouch:forDelayedDelivery:"), _touches[i], NO);
  }
  [UIApplication.sharedApplication sendEvent:event];
  if (hid != nullptr) CFRelease(hid);
}

- (void)moveTo:(CGPoint)a and:(CGPoint)b
{
  _points[0] = a;
  _points[1] = b;
  for (int i = 0; i < 2; i++) ((void (*)(id, SEL, CGPoint, BOOL))objc_msgSend)(_touches[i], NSSelectorFromString(@"_setLocationInWindow:resetPrevious:"), _points[i], NO);
  [self send:UITouchPhaseMoved];
}

- (void)lift
{
  [self send:UITouchPhaseEnded];
}

@end

/** What the pinch recognizer reports at the moment UIScrollView's pan ends (the settled emit's guard reads it). */
@interface AstryxPZPanEndProbe : NSObject
@property (nonatomic, weak) UIPinchGestureRecognizer *pinch;
@property (nonatomic, copy) NSString *atPanEnd;
- (void)changed:(UIPanGestureRecognizer *)pan;
@end

@implementation AstryxPZPanEndProbe
- (void)changed:(UIPanGestureRecognizer *)pan
{
  if (pan.state == UIGestureRecognizerStateEnded || pan.state == UIGestureRecognizerStateCancelled) {
    _atPanEnd = [NSString stringWithFormat:@"pan state %ld; pinch numberOfTouches %lu, state %ld", (long)pan.state, (unsigned long)_pinch.numberOfTouches, (long)_pinch.state];
  }
}
@end

@interface AstryxPanZoomViewTests : XCTestCase
@end

@implementation AstryxPanZoomViewTests {
  UIWindow *_window;
  AstryxPanZoomView *_view;
  NSMutableArray<NSDictionary *> *_events;
}

- (void)setUp
{
  [super setUp];
  UIWindowScene *scene = nil;
  for (UIScene *candidate in UIApplication.sharedApplication.connectedScenes) {
    if ([candidate isKindOfClass:UIWindowScene.class]) scene = (UIWindowScene *)candidate;
  }
  _window = scene != nil ? [[UIWindow alloc] initWithWindowScene:scene] : [[UIWindow alloc] initWithFrame:UIScreen.mainScreen.bounds];
  _window.rootViewController = [UIViewController new];
  [_window makeKeyAndVisible];
  _view = [[AstryxPanZoomView alloc] initWithFrame:CGRectMake(0, 0, 400, 800)];
  [_window.rootViewController.view addSubview:_view];
  [_view configureForTestingContentSize:CGSizeMake(2000, 2000) minScale:0.5 maxScale:4 reduceMotion:NO];
  _events = [NSMutableArray array];
  __weak NSMutableArray *events = _events;
  _view.eventObserverForTesting = ^(NSDictionary<NSString *, id> *event) {
    [events addObject:event];
  };
  [_view setCamera:1000 y:1000 scale:1];
  [_events removeAllObjects];
}

- (void)tearDown
{
  _view.eventObserverForTesting = nil;
  [_view removeFromSuperview];
  _window.hidden = YES;
  _window = nil;
  [super tearDown];
}

- (NSArray<NSDictionary *> *)endsFor:(NSInteger)animationId
{
  return [_events filteredArrayUsingPredicate:[NSPredicate predicateWithBlock:^BOOL(NSDictionary *e, NSDictionary *bindings) {
                    return [e[@"type"] isEqual:@"end"] && [e[@"id"] integerValue] == animationId;
                  }]];
}

- (void)testInitialCameraIsTheViewportForm
{
  XCTAssertEqualWithAccuracy(_view.scrollView.contentOffset.x, 1000 - 200, kPx);
  XCTAssertEqualWithAccuracy(_view.scrollView.contentOffset.y, 1000 - 400, kPx);
  XCTAssertEqualWithAccuracy(_view.scrollView.zoomScale, 1, 1e-6);
}

- (void)testAnimateToEasesThe48PointMoveOverOneSecond
{
  [_view animateTo:7 x:1048 y:1000 scale:1 durationMs:1000 easing:@"easeInOut"];
  [_view pauseDisplayLinkForTesting];
  CFTimeInterval start = _view.cameraAnimationStartTimeForTesting;
  XCTAssertGreaterThan(start, 0);
  [_view stepCameraAnimationAtTime:start + 0.3];
  double expected30 = 48 * pz::ease(pz::Easing::EaseInOut, 0.3);
  XCTAssertEqualWithAccuracy(_view.cameraCenter.x - 1000, expected30, kPx);
  XCTAssertEqualWithAccuracy(_view.scrollView.contentOffset.x, 800 + expected30, kPx);
  // Eased: well under linear's 14.4 pt at +0.3 s, but moving.
  XCTAssertGreaterThan(_view.cameraCenter.x - 1000, 4);
  XCTAssertLessThan(_view.cameraCenter.x - 1000, 0.3 * 48 - 4);
  XCTAssertEqual([self endsFor:7].count, 0u);
  [_view stepCameraAnimationAtTime:start + 1.0];
  XCTAssertEqualWithAccuracy(_view.cameraCenter.x, 1048, kPx);
  XCTAssertEqualWithAccuracy(_view.scrollView.contentOffset.x, 848, kPx);
  [_view stepCameraAnimationAtTime:start + 1.2];
  NSArray *ends = [self endsFor:7];
  XCTAssertEqual(ends.count, 1u);
  XCTAssertEqualObjects(ends.firstObject[@"finished"], @YES);
  NSDictionary *last = [_events filteredArrayUsingPredicate:[NSPredicate predicateWithFormat:@"type == 'camera'"]].lastObject;
  XCTAssertEqualObjects(last[@"settled"], @YES);
  XCTAssertEqualObjects(last[@"reason"], @"animation");
}

- (void)testAnimateToMovesTheScaleGeometrically
{
  [_view animateTo:8 x:1000 y:1000 scale:2 durationMs:1000 easing:@"easeInOut"];
  [_view pauseDisplayLinkForTesting];
  CFTimeInterval start = _view.cameraAnimationStartTimeForTesting;
  [_view stepCameraAnimationAtTime:start + 0.3];
  double p = pz::ease(pz::Easing::EaseInOut, 0.3);
  XCTAssertEqualWithAccuracy(_view.scrollView.zoomScale, std::pow(2.0, p), 1e-4);
  // The centre stays put while zooming about it.
  XCTAssertEqualWithAccuracy(_view.cameraCenter.x, 1000, kPx);
  [_view stepCameraAnimationAtTime:start + 1];
  XCTAssertEqualWithAccuracy(_view.scrollView.zoomScale, 2, 1e-6);
  XCTAssertEqualWithAccuracy(_view.scrollView.contentOffset.x, 2000 - 200, kPx);
  XCTAssertEqual([self endsFor:8].count, 1u);
}

- (void)testInterruptedAnimationEndsOnceUnfinished
{
  [_view animateTo:9 x:1200 y:1000 scale:1 durationMs:1000 easing:@"easeInOut"];
  [_view pauseDisplayLinkForTesting];
  [_view animateTo:10 x:900 y:1000 scale:1 durationMs:1000 easing:@"linear"];
  [_view pauseDisplayLinkForTesting];
  XCTAssertEqual([self endsFor:9].count, 1u);
  XCTAssertEqualObjects([self endsFor:9].firstObject[@"finished"], @NO);
  [_view setCamera:1000 y:1000 scale:1];
  XCTAssertEqual([self endsFor:10].count, 1u);
  XCTAssertEqualObjects([self endsFor:10].firstObject[@"finished"], @NO);
  XCTAssertEqual([self endsFor:9].count, 1u);
}

- (void)testReduceMotionJumpsAndCompletes
{
  [_view configureForTestingContentSize:CGSizeMake(2000, 2000) minScale:0.5 maxScale:4 reduceMotion:YES];
  [_view animateTo:11 x:1048 y:1000 scale:1 durationMs:1000 easing:@"easeInOut"];
  XCTAssertEqualWithAccuracy(_view.cameraCenter.x, 1048, kPx);
  XCTAssertLessThan(_view.cameraAnimationStartTimeForTesting, 0);
  XCTAssertEqual([self endsFor:11].count, 1u);
  XCTAssertEqualObjects([self endsFor:11].firstObject[@"finished"], @YES);
}

- (void)testTargetsClampToTheContent
{
  [_view setCamera:-500 y:5000 scale:10];
  XCTAssertEqualWithAccuracy(_view.cameraScale, 4, 1e-6);
  XCTAssertEqualWithAccuracy(_view.cameraCenter.x, 200 / 4.0, kPx);
  XCTAssertEqualWithAccuracy(_view.cameraCenter.y, 2000 - 400 / 4.0, kPx);
}

- (void)testPinchKeepsTheFocalPointFixed
{
  CGPoint focal = CGPointMake(100, 300);
  // The content point under the focal: (offset + focal) / scale = (800 + 100, 600 + 300).
  [_view pinchBeganAt:focal];
  [_view pinchChangedWithScale:2 focal:focal];
  CGPoint o = _view.scrollView.contentOffset;
  double s = _view.scrollView.zoomScale;
  XCTAssertEqualWithAccuracy(s, 2, 1e-6);
  XCTAssertEqualWithAccuracy((o.x + focal.x) / s, 900, kPx);
  XCTAssertEqualWithAccuracy((o.y + focal.y) / s, 900, kPx);
  // The fingers move: the same content point follows them.
  CGPoint moved = CGPointMake(160, 340);
  [_view pinchChangedWithScale:2.5 focal:moved];
  o = _view.scrollView.contentOffset;
  s = _view.scrollView.zoomScale;
  XCTAssertEqualWithAccuracy((o.x + moved.x) / s, 900, kPx);
  XCTAssertEqualWithAccuracy((o.y + moved.y) / s, 900, kPx);
  [_view pinchEndedAt:moved];
  NSDictionary *last = _events.lastObject;
  XCTAssertEqualObjects(last[@"type"], @"camera");
  XCTAssertEqualObjects(last[@"settled"], @YES);
  XCTAssertEqualObjects(last[@"reason"], @"gesture");
}

- (void)testPinchPastMaxRubberBandsAndSettlesBack
{
  [_view pinchBeganAt:CGPointMake(200, 400)];
  [_view pinchChangedWithScale:8 focal:CGPointMake(200, 400)];
  XCTAssertGreaterThan(_view.scrollView.zoomScale, 4);
  XCTAssertLessThan(_view.scrollView.zoomScale, 8);
  [_view pinchEndedAt:CGPointMake(200, 400)];
  [_view pauseDisplayLinkForTesting];
  [_view stepCameraAnimationAtTime:_view.cameraAnimationStartTimeForTesting + 1];
  XCTAssertEqualWithAccuracy(_view.scrollView.zoomScale, 4, 1e-6);
}

- (void)testEasingCurveMatchesUIKit
{
  CAMediaTimingFunction *uikit = [CAMediaTimingFunction functionWithName:kCAMediaTimingFunctionEaseInEaseOut];
  float c1[2], c2[2];
  [uikit getControlPointAtIndex:1 values:c1];
  [uikit getControlPointAtIndex:2 values:c2];
  XCTAssertEqualWithAccuracy(c1[0], 0.42, 1e-3);
  XCTAssertEqualWithAccuracy(c2[0], 0.58, 1e-3);
  XCTAssertEqualWithAccuracy(pz::ease(pz::Easing::EaseInOut, 0.5), 0.5, 1e-4);
  XCTAssertLessThan(pz::ease(pz::Easing::EaseInOut, 0.3), 0.2);
}

#pragma mark Revision 2: camera frames

- (NSArray<NSDictionary *> *)frames
{
  return [_events filteredArrayUsingPredicate:[NSPredicate predicateWithFormat:@"type == 'frame'"]];
}

- (void)testFramesAreOffByDefault
{
  [_view animateTo:20 x:1048 y:1000 scale:2 durationMs:1000 easing:@"easeInOut"];
  [_view pauseDisplayLinkForTesting];
  CFTimeInterval start = _view.cameraAnimationStartTimeForTesting;
  [_view stepCameraAnimationAtTime:start + 0.5];
  [_view stepCameraAnimationAtTime:start + 1.1];
  XCTAssertEqual([self frames].count, 0u);
}

- (void)testTurningFramesOnSendsTheCurrentCameraOnce
{
  _view.cameraFramesEnabled = YES;
  NSArray *frames = [self frames];
  XCTAssertEqual(frames.count, 1u);
  XCTAssertEqualWithAccuracy([frames.firstObject[@"x"] doubleValue], 1000, kPx);
  XCTAssertEqualWithAccuracy([frames.firstObject[@"scale"] doubleValue], 1, 1e-6);
  // At rest nothing more goes out (an unchanged camera sends nothing).
  [_view setCamera:1000 y:1000 scale:1];
  XCTAssertEqual([self frames].count, 1u);
}

- (void)testAnimateToSendsAFramePerStepMonotonicAndNoneAfterSettling
{
  _view.cameraFramesEnabled = YES;
  [_events removeAllObjects];
  [_view animateTo:21 x:1048 y:1000 scale:2 durationMs:1000 easing:@"easeInOut"];
  [_view pauseDisplayLinkForTesting];
  CFTimeInterval start = _view.cameraAnimationStartTimeForTesting;
  for (int i = 1; i <= 10; i++) [_view stepCameraAnimationAtTime:start + 0.1 * i];
  NSArray<NSDictionary *> *frames = [self frames];
  XCTAssertGreaterThanOrEqual(frames.count, 9u);
  for (NSUInteger i = 1; i < frames.count; i++) {
    XCTAssertGreaterThanOrEqual([frames[i][@"scale"] doubleValue], [frames[i - 1][@"scale"] doubleValue]);
    XCTAssertGreaterThanOrEqual([frames[i][@"x"] doubleValue], [frames[i - 1][@"x"] doubleValue] - 1e-9);
  }
  XCTAssertLessThan([frames.firstObject[@"scale"] doubleValue], 1.2);
  XCTAssertEqualWithAccuracy([frames.lastObject[@"scale"] doubleValue], 2, 1e-6);
  XCTAssertEqualWithAccuracy([frames.lastObject[@"x"] doubleValue], 1048, kPx);
  XCTAssertEqual([self endsFor:21].count, 1u);
  // Settled: more display-link steps (or none) send nothing.
  NSUInteger settled = frames.count;
  [_view stepCameraAnimationAtTime:start + 1.5];
  [_view stepCameraAnimationAtTime:start + 2];
  XCTAssertEqual([self frames].count, settled);
}

- (void)testPinchSendsAFramePerStepIncludingTheRubberBandAndItsEaseBack
{
  _view.cameraFramesEnabled = YES;
  [_events removeAllObjects];
  CGPoint focal = CGPointMake(200, 400);
  [_view pinchBeganAt:focal];
  double scales[] = {1.2, 1.6, 2.4, 3.6, 5, 7};
  for (double scale : scales) [_view pinchChangedWithScale:scale focal:focal];
  NSArray<NSDictionary *> *frames = [self frames];
  XCTAssertEqual(frames.count, 6u);
  for (NSUInteger i = 1; i < frames.count; i++) XCTAssertGreaterThan([frames[i][@"scale"] doubleValue], [frames[i - 1][@"scale"] doubleValue]);
  // Past max the frames follow the rubber band.
  XCTAssertGreaterThan([frames.lastObject[@"scale"] doubleValue], 4);
  XCTAssertLessThan([frames.lastObject[@"scale"] doubleValue], 7);
  [_view pinchEndedAt:focal];
  [_view pauseDisplayLinkForTesting];
  CFTimeInterval start = _view.cameraAnimationStartTimeForTesting;
  XCTAssertGreaterThan(start, 0);
  for (int i = 1; i <= 5; i++) [_view stepCameraAnimationAtTime:start + 0.05 * i];
  frames = [self frames];
  XCTAssertGreaterThan(frames.count, 6u);
  for (NSUInteger i = 7; i < frames.count; i++) XCTAssertLessThanOrEqual([frames[i][@"scale"] doubleValue], [frames[i - 1][@"scale"] doubleValue]);
  XCTAssertEqualWithAccuracy([frames.lastObject[@"scale"] doubleValue], 4, 1e-6);
  NSUInteger settled = frames.count;
  [_view stepCameraAnimationAtTime:start + 1];
  XCTAssertEqual([self frames].count, settled);
}

- (void)testAPanOfTheScrollViewSendsFrames
{
  _view.cameraFramesEnabled = YES;
  [_events removeAllObjects];
  // UIScrollView's own movement (a drag, its glide and bounce) arrives through scrollViewDidScroll.
  for (int i = 1; i <= 4; i++) _view.scrollView.contentOffset = CGPointMake(800 + 10 * i, 600);
  NSArray<NSDictionary *> *frames = [self frames];
  XCTAssertEqual(frames.count, 4u);
  XCTAssertEqualWithAccuracy([frames.lastObject[@"x"] doubleValue], 1040, kPx);
}

#pragma mark - One-finger pan: the settled camera (real touches)

- (void)spin:(NSTimeInterval)seconds
{
  [NSRunLoop.mainRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:seconds]];
}

- (NSArray<NSDictionary *> *)settledCameras
{
  return [_events filteredArrayUsingPredicate:[NSPredicate predicateWithBlock:^BOOL(NSDictionary *e, NSDictionary *bindings) {
                    return [e[@"type"] isEqual:@"camera"] && [e[@"settled"] boolValue];
                  }]];
}

- (AstryxPZPanEndProbe *)panEndProbe
{
  AstryxPZPanEndProbe *probe = [AstryxPZPanEndProbe new];
  for (UIGestureRecognizer *recognizer in _view.scrollView.gestureRecognizers) {
    if ([recognizer isKindOfClass:UIPinchGestureRecognizer.class] && recognizer != _view.scrollView.pinchGestureRecognizer) probe.pinch = (UIPinchGestureRecognizer *)recognizer;
  }
  [_view.scrollView.panGestureRecognizer addTarget:probe action:@selector(changed:)];
  return probe;
}

- (CGPoint)viewCenterInWindow
{
  return [_view convertPoint:CGPointMake(200, 400) toView:nil];
}

/** Drags `dx` pt horizontally in `steps` moves a frame apart; `hold` s still before lifting (0: lift while moving). */
- (void)dragBy:(CGFloat)dx steps:(int)steps hold:(NSTimeInterval)hold
{
  CGPoint start = [self viewCenterInWindow];
  AstryxPZSynthFinger *finger = [[AstryxPZSynthFinger alloc] initAt:start inWindow:_window];
  [self spin:1.0 / 60];
  for (int i = 1; i <= steps; i++) {
    [finger moveTo:CGPointMake(start.x + dx * i / steps, start.y)];
    [self spin:1.0 / 60];
  }
  // A finger held still keeps reporting where it is (stationary moves a frame apart), so UIKit's pan velocity falls to
  // zero before the lift, as on a device (with no events at all during the hold the lift kept the last move's velocity).
  CGPoint end = CGPointMake(start.x + dx, start.y);
  for (NSTimeInterval held = 0; held < hold; held += 1.0 / 60) {
    [finger moveTo:end];
    [self spin:1.0 / 60];
  }
  [finger lift];
}

- (void)waitForRest
{
  for (int i = 0; i < 400 && (_view.scrollView.isDecelerating || _view.scrollView.isDragging); i++) [self spin:0.02];
  [self spin:0.1];
}

- (void)assertSettledAtCurrentCamera:(NSString *)what probe:(AstryxPZPanEndProbe *)probe
{
  NSArray<NSDictionary *> *settled = [self settledCameras];
  XCTAssertGreaterThan(settled.count, 0u, @"%@: a settled camera reaches the emitter (%@; events %@)", what, probe.atPanEnd, _events);
  NSDictionary *last = settled.lastObject;
  XCTAssertEqualObjects(last[@"reason"], @"gesture", @"%@", what);
  XCTAssertEqualWithAccuracy([last[@"x"] doubleValue], _view.cameraCenter.x, kPx, @"%@: the settled camera is where the camera rests", what);
  XCTAssertEqualWithAccuracy([last[@"y"] doubleValue], _view.cameraCenter.y, kPx, @"%@", what);
}

- (void)testTheSynthesizedTouchReachesTheScrollView
{
  UIView *hit = [_window hitTest:[self viewCenterInWindow] withEvent:nil];
  XCTAssertTrue(hit == _view.scrollView || [hit isDescendantOfView:_view.scrollView], @"hit %@", hit);
}

- (void)testAOneFingerPanWithNoGlideSendsASettledGestureCamera
{
  // App's report: a 143 pt pan, held still before the lift (no fling).
  AstryxPZPanEndProbe *probe = [self panEndProbe];
  [self dragBy:-143 steps:24 hold:0.25];
  [self spin:0.1];
  XCTAssertFalse(_view.scrollView.isDecelerating, @"no glide after a held lift");
  [self waitForRest];
  XCTAssertGreaterThan(_view.cameraCenter.x, 1100, @"the pan moved the camera");
  [self assertSettledAtCurrentCamera:@"pan, no glide" probe:probe];
}

- (void)testAFlingSendsASettledGestureCameraWhenTheGlideEnds
{
  AstryxPZPanEndProbe *probe = [self panEndProbe];
  [self dragBy:-240 steps:6 hold:0];
  [self spin:0.05];
  XCTAssertTrue(_view.scrollView.isDecelerating, @"a fling glides");
  [_events removeAllObjects];
  [self waitForRest];
  [self assertSettledAtCurrentCamera:@"glide end" probe:probe];
}

- (void)testAPanPastTheEdgeSendsASettledGestureCameraWhenTheBounceEnds
{
  // At the left edge (the centre at half the viewport), a held drag to the right pulls past it; the lift bounces back.
  [_view setCamera:200 y:1000 scale:1];
  [_events removeAllObjects];
  AstryxPZPanEndProbe *probe = [self panEndProbe];
  [self dragBy:120 steps:20 hold:0.25];
  [self waitForRest];
  XCTAssertEqualWithAccuracy(_view.cameraCenter.x, 200, kPx, @"the bounce returns to the edge");
  [self assertSettledAtCurrentCamera:@"bounce end" probe:probe];
}

- (void)testATouchThatStopsAGlideSendsASettledGestureCamera
{
  AstryxPZPanEndProbe *probe = [self panEndProbe];
  [self dragBy:-240 steps:6 hold:0];
  [self spin:0.08];
  XCTAssertTrue(_view.scrollView.isDecelerating, @"a fling glides");
  [_events removeAllObjects];
  AstryxPZSynthFinger *finger = [[AstryxPZSynthFinger alloc] initAt:[self viewCenterInWindow] inWindow:_window];
  [self spin:0.1];
  [finger lift];
  [self spin:0.3];
  XCTAssertFalse(_view.scrollView.isDecelerating, @"the touch stopped the glide");
  [self assertSettledAtCurrentCamera:@"touch stops the glide" probe:probe];
}

#pragma mark - Revision 3: onTap (real touches)

- (NSArray<NSDictionary *> *)taps
{
  return [_events filteredArrayUsingPredicate:[NSPredicate predicateWithBlock:^BOOL(NSDictionary *e, NSDictionary *bindings) {
                    return [e[@"type"] isEqual:@"tap"];
                  }]];
}

/** One finger down and up at a view point (`tapCount` 2 for the second tap of a double tap). */
- (void)tapAt:(CGPoint)viewPoint tapCount:(NSUInteger)tapCount
{
  AstryxPZSynthFinger *finger = [[AstryxPZSynthFinger alloc] initAt:[_view convertPoint:viewPoint toView:nil] inWindow:_window tapCount:tapCount];
  [self spin:0.04];
  [finger lift];
}

- (void)testASingleTapSendsOnTapAfterTheDoubleTapWindow
{
  [self tapAt:CGPointMake(100, 300) tapCount:1];
  [self spin:0.05];
  XCTAssertEqual([self taps].count, 0u, @"no tap at the lift: the double-tap window is still open (%@)", _events);
  [self spin:0.6];
  NSArray<NSDictionary *> *taps = [self taps];
  XCTAssertEqual(taps.count, 1u, @"exactly one tap once the double tap failed (%@)", _events);
  // The camera (1000, 1000) at scale 1 is at the viewport's centre (200, 400).
  XCTAssertEqualWithAccuracy([taps.firstObject[@"viewX"] doubleValue], 100, 0.5);
  XCTAssertEqualWithAccuracy([taps.firstObject[@"viewY"] doubleValue], 300, 0.5);
  XCTAssertEqualWithAccuracy([taps.firstObject[@"x"] doubleValue], 900, 0.5);
  XCTAssertEqualWithAccuracy([taps.firstObject[@"y"] doubleValue], 900, 0.5);
  XCTAssertEqualWithAccuracy(_view.cameraScale, 1, 1e-6, @"a single tap does not zoom");
}

- (void)testTheTapsContentPointFollowsTheCamerasScale
{
  [_view setCamera:1000 y:1000 scale:2];
  [_events removeAllObjects];
  [self tapAt:CGPointMake(100, 300) tapCount:1];
  [self spin:0.6];
  NSArray<NSDictionary *> *taps = [self taps];
  XCTAssertEqual(taps.count, 1u, @"%@", _events);
  XCTAssertEqualWithAccuracy([taps.firstObject[@"x"] doubleValue], 950, 0.5, @"100 pt left of the centre at scale 2 is 50 content pt");
  XCTAssertEqualWithAccuracy([taps.firstObject[@"y"] doubleValue], 950, 0.5);
}

- (void)testADoubleTapZoomsAndSendsNoTap
{
  [self tapAt:CGPointMake(200, 400) tapCount:1];
  [self spin:0.08];
  [self tapAt:CGPointMake(201, 401) tapCount:2];
  [self spin:0.8];
  XCTAssertEqual([self taps].count, 0u, @"neither tap of a double tap is a tap (%@)", _events);
  XCTAssertEqualWithAccuracy(_view.cameraScale, 2, 0.01, @"the double tap zoomed by doubleTapScale");
}

- (void)testAPanSendsNoTap
{
  [self dragBy:-143 steps:24 hold:0.25];
  [self waitForRest];
  [self spin:0.6];
  XCTAssertGreaterThan(_view.cameraCenter.x, 1100, @"the pan moved the camera");
  XCTAssertEqual([self taps].count, 0u, @"%@", _events);
}

- (void)testAPinchSendsNoTap
{
  CGPoint c = [self viewCenterInWindow];
  AstryxPZSynthTwoFingers *fingers = [[AstryxPZSynthTwoFingers alloc] initAt:CGPointMake(c.x - 40, c.y) and:CGPointMake(c.x + 40, c.y) inWindow:_window];
  [self spin:1.0 / 60];
  for (int i = 1; i <= 12; i++) {
    [fingers moveTo:CGPointMake(c.x - 40 - 6 * i, c.y) and:CGPointMake(c.x + 40 + 6 * i, c.y)];
    [self spin:1.0 / 60];
  }
  [fingers lift];
  [self spin:0.8];
  XCTAssertEqual([self taps].count, 0u, @"a two-finger pinch is not a tap (%@; scale now %.3f)", _events, _view.cameraScale);
}

- (void)testATouchThatStopsAGlideSendsNoTap
{
  [self dragBy:-240 steps:6 hold:0];
  [self spin:0.08];
  XCTAssertTrue(_view.scrollView.isDecelerating, @"a fling glides");
  [_events removeAllObjects];
  [self tapAt:[_view convertPoint:[self viewCenterInWindow] fromView:nil] tapCount:1];
  [self spin:0.6];
  XCTAssertFalse(_view.scrollView.isDecelerating, @"the touch stopped the glide");
  XCTAssertEqual([self taps].count, 0u, @"stopping a glide is not a tap (%@)", _events);
}

#pragma mark - Revision 3: the tap reaches React Native's event beat at once (paint latency)

static NSString *AstryxPZActivityName(CFRunLoopActivity a)
{
  switch (a) {
    case kCFRunLoopEntry: return @"entry";
    case kCFRunLoopBeforeTimers: return @"beforeTimers";
    case kCFRunLoopBeforeSources: return @"beforeSources";
    case kCFRunLoopBeforeWaiting: return @"beforeWaiting";
    case kCFRunLoopAfterWaiting: return @"afterWaiting";
    case kCFRunLoopExit: return @"exit";
    default: return [NSString stringWithFormat:@"0x%lx", (unsigned long)a];
  }
}

/**
 * React Native 0.88's Fabric event beat (React/Fabric/RCTSurfacePresenter.mm: an AppleEventBeat on a MainRunLoopObserver,
 * React/Fabric/Utils/PlatformRunLoopObserver.mm) is a CFRunLoopObserver on the main run loop: kCFRunLoopBeforeWaiting
 * only, order 0, common modes. An emitter call only requests the beat (EventBeat::request sets a flag; EventQueue::onEnqueue);
 * the queued event goes to JavaScript when that observer next fires and induces it. The double here is the same observer
 * with the same request/induce rule; when it induces with the tap requested it paints a marker view (standing for the
 * handler's state change: JavaScript, the commit and the mount all follow the beat), and the test reads the time from the
 * tap's emission to that paint. The run loop is run the way UIApplication runs it (CFRunLoopRunInMode with
 * returnAfterSourceHandled false: it sleeps until a port, a timer or a wake), not with NSRunLoop's runUntilDate:, whose
 * re-entry after every handled source adds the extra run-loop pass that hides the stall. No accessibility or XCUI query
 * runs (those wake the app).
 */
- (void)testATapReachesReactNativesEventBeatWithoutAnotherWake
{
  __block CFTimeInterval emitted = 0, painted = 0;
  __block BOOL requested = NO;
  __block CFRunLoopActivity lastActivity = 0;
  __block NSString *emitPhase = nil;
  __block NSArray<NSString *> *emitStack = nil;
  NSMutableArray<NSString *> *trace = [NSMutableArray array];
  UIView *marker = [[UIView alloc] initWithFrame:CGRectMake(0, 0, 10, 10)];
  marker.backgroundColor = UIColor.whiteColor;
  [_window.rootViewController.view addSubview:marker];

  // Last in every pass: what the run loop did after the emission (and the phase the emission happened in).
  CFRunLoopObserverRef tracer = CFRunLoopObserverCreateWithHandler(kCFAllocatorDefault, kCFRunLoopAllActivities, true, LONG_MAX, ^(CFRunLoopObserverRef observer, CFRunLoopActivity activity) {
    lastActivity = activity;
    if (emitted > 0 && trace.count < 24) [trace addObject:[NSString stringWithFormat:@"+%.1f ms %@", (CACurrentMediaTime() - emitted) * 1000, AstryxPZActivityName(activity)]];
  });
  // React Native's event beat: BeforeWaiting, order 0, common modes; induces only when requested.
  CFRunLoopObserverRef beat = CFRunLoopObserverCreateWithHandler(kCFAllocatorDefault, kCFRunLoopBeforeWaiting, true, 0, ^(CFRunLoopObserverRef observer, CFRunLoopActivity activity) {
    if (!requested) return;
    requested = NO;
    marker.backgroundColor = UIColor.blackColor;
    painted = CACurrentMediaTime();
    if (trace.count < 24) [trace addObject:[NSString stringWithFormat:@"+%.1f ms beat (handler painted)", (painted - emitted) * 1000]];
  });
  CFRunLoopAddObserver(CFRunLoopGetMain(), tracer, kCFRunLoopCommonModes);
  CFRunLoopAddObserver(CFRunLoopGetMain(), beat, kCFRunLoopCommonModes);

  __weak NSMutableArray *events = _events;
  _view.eventObserverForTesting = ^(NSDictionary<NSString *, id> *event) {
    [events addObject:event];
    if (![event[@"type"] isEqual:@"tap"]) return;
    emitted = CACurrentMediaTime();
    requested = YES; // the emitter call that follows requests the beat
    emitPhase = AstryxPZActivityName(lastActivity);
    NSArray<NSString *> *stack = [NSThread callStackSymbols];
    emitStack = [stack subarrayWithRange:NSMakeRange(0, MIN((NSUInteger)24, stack.count))];
  };

  [self tapAt:CGPointMake(100, 300) tapCount:1];
  // One long run, as the app's: the double-tap window passes (a timer), the tap is emitted, then nothing else is scheduled.
  CFRunLoopRunInMode(kCFRunLoopDefaultMode, 1.5, false);

  CFRunLoopRemoveObserver(CFRunLoopGetMain(), beat, kCFRunLoopCommonModes);
  CFRunLoopRemoveObserver(CFRunLoopGetMain(), tracer, kCFRunLoopCommonModes);
  CFRelease(beat);
  CFRelease(tracer);
  [marker removeFromSuperview];

  NSString *report = [NSString stringWithFormat:@"emitted in phase %@; run loop after the emission: %@; emission stack:\n%@", emitPhase, [trace componentsJoinedByString:@", "], [emitStack componentsJoinedByString:@"\n"]];
  NSLog(@"[panzoom-tap-paint] %@", report);
  XCTAssertEqual([self taps].count, 1u, @"one tap (%@)", _events);
  XCTAssertGreaterThan(emitted, 0, @"the tap was emitted");
  XCTAssertGreaterThan(painted, 0, @"React Native's event beat never ran after the tap within 1.5 s: the event stays queued until another wake (%@)", report);
  if (painted > 0) XCTAssertLessThan((painted - emitted) * 1000, 50.0, @"the handler's paint waited %.0f ms after the tap (%@)", (painted - emitted) * 1000, report);
}

@end
