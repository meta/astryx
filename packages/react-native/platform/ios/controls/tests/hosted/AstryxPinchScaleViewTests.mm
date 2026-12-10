// Copyright (c) Meta Platforms, Inc. and affiliates.

// The pinch source around a scroll view (ios/controls/AstryxPinchScaleView.mm) in a real window, with a UIScrollView
// inside it and touches synthesized through UIApplication's event path (UIKit's own gesture arbitration runs):
//   - the pinch recognizer is on the view (it sees touches inside the scroll view) and cancels no touches itself; the view
//     adds no scroll view of its own;
//   - one finger scrolls and leaves the scroll view's pan alone; a second finger disables it (the drag is cancelled
//     where it is) until every finger lifts, and the first finger of a pinch does not scroll after the second lifts;
//   - a real two-finger spread begins one pinch and ends it exactly once, when the second finger lifts, with the scale
//     (> 1) and a positive velocity; the frames start at 1 and grow, the focal point is the fingers' midpoint;
//   - the phases (synthesized recognizer scale and velocity): the scale is over the recognizer's scale at the begin and
//     the velocity over the same base; the end comes once, with the last scale and velocity, however many ends follow;
//     frames only with framesEnabled; after an end, the next reset token change sends one frame at scale 1 at the last
//     focal point (once; nothing during a pinch or before any end);
//   - leaving the window mid-pinch ends it once, cancelled, and gives the scroll view its pan back;
//   - pinchEnabled off: no pan is held and nothing is sent;
//   - content scale: during a real spread the scroll view's content view carries a sublayer transform of the pinch's
//     scale that draws the content point under the fingers at the begin at the fingers' midpoint (its own transform and
//     frame untouched), clipped below the screen's header (the adjusted top inset: a navigation bar's bottom edge), it
//     holds after the end, a new reset token puts it back to identity, and off draws nothing.
// Hosted (a window). Simulator evidence only.
#import <XCTest/XCTest.h>

#import <dlfcn.h>
#import <mach/mach_time.h>
#import <objc/message.h>

#import "../../AstryxPinchScaleView.h"


#pragma mark - Touch synthesis (test only; the same HID-backed UITouch path as AstryxDragSnapLargeContentTests.mm)

typedef struct __IOHIDEvent *AstryxPSHIDEventRef;
typedef AstryxPSHIDEventRef (*AstryxPSHIDCreateDigitizer)(CFAllocatorRef, uint64_t, uint32_t, uint32_t, uint32_t, uint32_t, uint32_t, double, double, double, double, double, Boolean, Boolean, uint32_t);
typedef AstryxPSHIDEventRef (*AstryxPSHIDCreateFinger)(CFAllocatorRef, uint64_t, uint32_t, uint32_t, uint32_t, double, double, double, double, double, double, double, double, double, double, Boolean, Boolean, uint32_t);
typedef void (*AstryxPSHIDAppend)(AstryxPSHIDEventRef, AstryxPSHIDEventRef, uint32_t);
typedef void (*AstryxPSHIDSetInteger)(AstryxPSHIDEventRef, uint32_t, CFIndex);
typedef void (*AstryxPSHIDSetSender)(AstryxPSHIDEventRef, uint64_t);

static AstryxPSHIDEventRef AstryxPSHIDEventForTouches(const CGPoint *points, NSUInteger count, UITouchPhase phase);

static AstryxPSHIDEventRef AstryxPSHIDEventForTouch(CGPoint point, UITouchPhase phase)
{
  return AstryxPSHIDEventForTouches(&point, 1, phase);
}

static AstryxPSHIDEventRef AstryxPSHIDEventForTouches(const CGPoint *points, NSUInteger count, UITouchPhase phase)
{
  static const uint32_t kHand = 3, kRange = 1 << 0, kTouch = 1 << 1, kPosition = 1 << 2, kDisplayIntegrated = (11 << 16) | 25;
  static void *iokit = dlopen("/System/Library/Frameworks/IOKit.framework/IOKit", RTLD_NOW);
  static auto createHand = (AstryxPSHIDCreateDigitizer)dlsym(iokit, "IOHIDEventCreateDigitizerEvent");
  static auto createFinger = (AstryxPSHIDCreateFinger)dlsym(iokit, "IOHIDEventCreateDigitizerFingerEventWithQuality");
  static auto append = (AstryxPSHIDAppend)dlsym(iokit, "IOHIDEventAppendEvent");
  static auto setInteger = (AstryxPSHIDSetInteger)dlsym(iokit, "IOHIDEventSetIntegerValue");
  static auto setSender = (AstryxPSHIDSetSender)dlsym(iokit, "IOHIDEventSetSenderID");
  if (createHand == nullptr || createFinger == nullptr || append == nullptr || setInteger == nullptr) return nullptr;
  uint64_t now = mach_absolute_time();
  AstryxPSHIDEventRef hand = createHand(kCFAllocatorDefault, now, kHand, 0, 0, kTouch, 0, 0, 0, 0, 0, 0, false, false, 0);
  setInteger(hand, kDisplayIntegrated, 1);
  if (setSender != nullptr) setSender(hand, 0x000000010000027F);
  BOOL touching = phase != UITouchPhaseEnded && phase != UITouchPhaseCancelled;
  uint32_t mask = phase == UITouchPhaseMoved ? kPosition : (kRange | kTouch);
  for (NSUInteger i = 0; i < count; i++) {
    AstryxPSHIDEventRef finger = createFinger(kCFAllocatorDefault, now, (uint32_t)(i + 1), (uint32_t)(i + 2), mask, points[i].x, points[i].y, 0, 0, 0, 5, 5, 1, 1, 1, touching, touching, 0);
    setInteger(finger, kDisplayIntegrated, 1);
    append(hand, finger, 0);
    CFRelease(finger);
  }
  return hand;
}

/** One finger on the window, delivered through -[UIApplication sendEvent:] (UIKit's gesture environment sees it). */
@interface AstryxPSSynthFinger : NSObject
- (instancetype)initAt:(CGPoint)point inWindow:(UIWindow *)window;
- (instancetype)initAt:(CGPoint)point inWindow:(UIWindow *)window tapCount:(NSUInteger)tapCount;
- (void)moveTo:(CGPoint)point;
- (void)lift;
@end

@implementation AstryxPSSynthFinger {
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
  AstryxPSHIDEventRef hid = AstryxPSHIDEventForTouch(_point, phase);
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
@interface AstryxPSSynthTwoFingers : NSObject
- (instancetype)initAt:(CGPoint)a and:(CGPoint)b inWindow:(UIWindow *)window;
- (void)moveTo:(CGPoint)a and:(CGPoint)b;
- (void)lift;
/** The second finger lifts; the first stays down (stationary). */
- (void)liftSecond;
/** The first finger (the one left after liftSecond) lifts. */
- (void)liftFirst;
@end

@implementation AstryxPSSynthTwoFingers {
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
  AstryxPSHIDEventRef hid = AstryxPSHIDEventForTouches(_points, 2, phase);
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

- (void)sendFirst:(UITouchPhase)first second:(UITouchPhase)second count:(int)count
{
  UITouchPhase phases[2] = {first, second};
  AstryxPSHIDEventRef hid = AstryxPSHIDEventForTouches(_points, (NSUInteger)count, phases[count - 1] == UITouchPhaseEnded ? UITouchPhaseEnded : UITouchPhaseMoved);
  UIEvent *event = ((UIEvent * (*)(id, SEL)) objc_msgSend)(UIApplication.sharedApplication, NSSelectorFromString(@"_touchesEvent"));
  ((void (*)(id, SEL))objc_msgSend)(event, NSSelectorFromString(@"_clearTouches"));
  ((void (*)(id, SEL, void *))objc_msgSend)(event, NSSelectorFromString(@"_setHIDEvent:"), hid);
  for (int i = 0; i < count; i++) {
    ((void (*)(id, SEL, NSInteger))objc_msgSend)(_touches[i], NSSelectorFromString(@"setPhase:"), phases[i]);
    ((void (*)(id, SEL, double))objc_msgSend)(_touches[i], NSSelectorFromString(@"setTimestamp:"), NSProcessInfo.processInfo.systemUptime);
    ((void (*)(id, SEL, void *))objc_msgSend)(_touches[i], NSSelectorFromString(@"_setHidEvent:"), hid);
    ((void (*)(id, SEL, id, BOOL))objc_msgSend)(event, NSSelectorFromString(@"_addTouch:forDelayedDelivery:"), _touches[i], NO);
  }
  [UIApplication.sharedApplication sendEvent:event];
  if (hid != nullptr) CFRelease(hid);
}

- (void)liftSecond
{
  [self sendFirst:UITouchPhaseStationary second:UITouchPhaseEnded count:2];
}

- (void)liftFirst
{
  [self sendFirst:UITouchPhaseEnded second:UITouchPhaseEnded count:1];
}

@end

@interface AstryxPinchScaleViewTests : XCTestCase
@end

@implementation AstryxPinchScaleViewTests {
  UIWindow *_window;
  AstryxPinchScaleView *_view;
  UIScrollView *_scrollView;
  UIView *_row;
  UIView *_cell;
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
  _view = [[AstryxPinchScaleView alloc] initWithFrame:CGRectMake(0, 0, 400, 800)];
  _scrollView = [[UIScrollView alloc] initWithFrame:_view.bounds];
  _scrollView.contentSize = CGSizeMake(400, 8000);
  _row = [[UIView alloc] initWithFrame:CGRectMake(0, 0, 400, 8000)];
  // The content view holds one view (as React Native's container holds its content view): the masks go on it.
  _cell = [[UIView alloc] initWithFrame:_row.bounds];
  [_row addSubview:_cell];
  [_scrollView addSubview:_row];
  [_view addSubview:_scrollView];
  [_window.rootViewController.view addSubview:_view];
  _view.framesEnabled = YES;
  _events = [NSMutableArray array];
  __weak NSMutableArray *events = _events;
  _view.eventObserverForTesting = ^(NSDictionary<NSString *, id> *event) {
    [events addObject:event];
  };
  // The window's insets reach the scroll view (its adjusted top inset) before a test reads its resting offset.
  [_window layoutIfNeeded];
  [self spin:0.05];
}

- (void)tearDown
{
  _view.eventObserverForTesting = nil;
  [_view removeFromSuperview];
  _window.hidden = YES;
  _window = nil;
  [super tearDown];
}

- (void)spin:(NSTimeInterval)seconds
{
  [NSRunLoop.mainRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:seconds]];
}

- (NSArray<NSDictionary *> *)eventsOfType:(NSString *)type
{
  return [_events filteredArrayUsingPredicate:[NSPredicate predicateWithBlock:^BOOL(NSDictionary *e, NSDictionary *bindings) {
                    return [e[@"type"] isEqual:type];
                  }]];
}

/** A rect in the content cell's coordinates as drawn in the scroll view (through the content view's sublayer transform). */
- (CGRect)drawnRectOf:(CGRect)rect
{
  CGRect inRow = CGRectOffset(rect, CGRectGetMinX(_cell.frame), CGRectGetMinY(_cell.frame));
  CGPoint c = CGPointMake(CGRectGetMidX(_row.bounds), CGRectGetMidY(_row.bounds));
  CGAffineTransform m = CATransform3DGetAffineTransform(_row.layer.sublayerTransform);
  CGRect aroundCentre = CGRectOffset(inRow, -c.x, -c.y);
  CGRect drawn = CGRectOffset(CGRectApplyAffineTransform(aroundCentre, m), c.x, c.y);
  return [_row convertRect:drawn toView:_scrollView];
}

- (CGPoint)centre
{
  return [_view convertPoint:CGPointMake(200, 400) toView:_window];
}

/** Two fingers 80 pt apart at the centre, spread by 12 pt per step for `steps` frames. */
- (AstryxPSSynthTwoFingers *)spreadSteps:(int)steps
{
  CGPoint c = [self centre];
  AstryxPSSynthTwoFingers *fingers = [[AstryxPSSynthTwoFingers alloc] initAt:CGPointMake(c.x - 40, c.y) and:CGPointMake(c.x + 40, c.y) inWindow:_window];
  [self spin:1.0 / 60];
  for (int i = 1; i <= steps; i++) {
    [fingers moveTo:CGPointMake(c.x - 40 - 6 * i, c.y) and:CGPointMake(c.x + 40 + 6 * i, c.y)];
    [self spin:1.0 / 60];
  }
  return fingers;
}

- (void)testThePinchRecognizerIsOnTheViewAndCancelsNoTouches
{
  XCTAssertTrue([_view.gestureRecognizers containsObject:_view.pinchRecognizer]);
  XCTAssertFalse(_view.pinchRecognizer.cancelsTouchesInView);
  XCTAssertTrue(_view.pinchRecognizer.enabled);
  // The view adds no scroll view of its own: a screen's content-scroll-view lookup meets the one inside it first.
  NSUInteger scrollViews = 0;
  for (UIView *child in _view.subviews) scrollViews += [child isKindOfClass:UIScrollView.class] ? 1 : 0;
  XCTAssertEqual(scrollViews, 1u);
  XCTAssertFalse([_view isKindOfClass:UIScrollView.class]);
}

- (void)testOneFingerLeavesTheScrollViewsPanAlone
{
  CGPoint c = [self centre];
  CGFloat rest = _scrollView.contentOffset.y;
  AstryxPSSynthFinger *finger = [[AstryxPSSynthFinger alloc] initAt:c inWindow:_window];
  [self spin:1.0 / 60];
  for (int i = 1; i <= 8; i++) {
    [finger moveTo:CGPointMake(c.x, c.y - 12 * i)];
    [self spin:1.0 / 60];
  }
  XCTAssertTrue(_scrollView.panGestureRecognizer.enabled);
  XCTAssertEqual(_view.suppressedScrollViewsForTesting.count, 0u);
  [finger lift];
  [self spin:0.1];
  XCTAssertGreaterThan(_scrollView.contentOffset.y, rest + 20, @"one finger scrolls");
  XCTAssertEqual(_events.count, 0u);
}

- (void)testASecondFingerHoldsThePanOffUntilEveryFingerLifts
{
  CGPoint c = [self centre];
  AstryxPSSynthTwoFingers *fingers = [[AstryxPSSynthTwoFingers alloc] initAt:CGPointMake(c.x - 40, c.y) and:CGPointMake(c.x + 40, c.y) inWindow:_window];
  [self spin:1.0 / 60];
  XCTAssertFalse(_scrollView.panGestureRecognizer.enabled, @"two fingers down: the scroll view's pan is off");
  XCTAssertEqualObjects(_view.suppressedScrollViewsForTesting, @[ _scrollView ]);
  // Two fingers sliding together do not scroll (the offset stays where the window's insets put it).
  CGFloat rest = _scrollView.contentOffset.y;
  for (int i = 1; i <= 8; i++) {
    [fingers moveTo:CGPointMake(c.x - 40, c.y - 10 * i) and:CGPointMake(c.x + 40, c.y - 10 * i)];
    [self spin:1.0 / 60];
  }
  XCTAssertEqualWithAccuracy(_scrollView.contentOffset.y, rest, 0.5);
  // The second lifts: the pan stays off (the first finger of a pinch does not scroll).
  [fingers liftSecond];
  [self spin:1.0 / 60];
  XCTAssertFalse(_scrollView.panGestureRecognizer.enabled);
  [fingers liftFirst];
  [self spin:0.1];
  XCTAssertTrue(_scrollView.panGestureRecognizer.enabled, @"every finger lifted: the pan is back");
  XCTAssertEqual(_view.suppressedScrollViewsForTesting.count, 0u);
}

- (void)testARealSpreadBeginsOnePinchAndEndsItOnceWhenTheSecondFingerLifts
{
  AstryxPSSynthTwoFingers *fingers = [self spreadSteps:15];
  XCTAssertTrue(_view.isPinchingForTesting, @"the spread began a pinch (%@)", _events);
  XCTAssertEqual([self eventsOfType:@"begin"].count, 1u);
  NSArray<NSDictionary *> *frames = [self eventsOfType:@"frame"];
  XCTAssertGreaterThan(frames.count, 2u);
  XCTAssertEqualWithAccuracy([frames.firstObject[@"scale"] doubleValue], 1, 1e-9, @"the first frame is the begin, at 1");
  XCTAssertGreaterThan([frames.lastObject[@"scale"] doubleValue], 1.3);
  XCTAssertEqualWithAccuracy([frames.lastObject[@"focalX"] doubleValue], 200, 1, @"the focal point is the fingers' midpoint in the view");
  [fingers liftSecond];
  [self spin:1.0 / 60];
  NSArray<NSDictionary *> *ends = [self eventsOfType:@"end"];
  XCTAssertEqual(ends.count, 1u, @"%@", _events);
  XCTAssertFalse([ends.firstObject[@"cancelled"] boolValue]);
  XCTAssertGreaterThan([ends.firstObject[@"scale"] doubleValue], 1.3);
  XCTAssertGreaterThan([ends.firstObject[@"velocity"] doubleValue], 0, @"a spread ends with a positive velocity");
  [fingers liftFirst];
  [self spin:0.2];
  XCTAssertEqual([self eventsOfType:@"end"].count, 1u, @"one end per pinch (%@)", _events);
  XCTAssertTrue(_scrollView.panGestureRecognizer.enabled);
}

- (void)testThePhasesScaleOverTheBeginAndEndOnce
{
  [_view pinchBeganWithScale:1.05 focal:CGPointMake(100, 300)];
  [_view pinchChangedWithScale:1.575 focal:CGPointMake(110, 310) velocity:2.1];
  [_view pinchEndedCancelled:NO velocity:2.1];
  [_view pinchEndedCancelled:NO velocity:9];
  [_view pinchEndedCancelled:YES velocity:9];
  NSArray<NSDictionary *> *frames = [self eventsOfType:@"frame"];
  XCTAssertEqual(frames.count, 2u);
  XCTAssertEqualWithAccuracy([frames[0][@"scale"] doubleValue], 1, 1e-9);
  XCTAssertEqualWithAccuracy([frames[1][@"scale"] doubleValue], 1.5, 1e-9);
  NSArray<NSDictionary *> *ends = [self eventsOfType:@"end"];
  XCTAssertEqual(ends.count, 1u);
  XCTAssertEqualWithAccuracy([ends[0][@"scale"] doubleValue], 1.5, 1e-9);
  XCTAssertEqualWithAccuracy([ends[0][@"velocity"] doubleValue], 2.0, 1e-9);
  XCTAssertEqualWithAccuracy([ends[0][@"focalX"] doubleValue], 110, 1e-9);
  XCTAssertFalse([ends[0][@"cancelled"] boolValue]);
}

- (void)testTheResetTokenAfterAnEndSendsOneFrameAtScaleOne
{
  // Nothing is held before any pinch.
  _view.contentResetToken = _view.contentResetToken + 1;
  XCTAssertEqual([self eventsOfType:@"frame"].count, 0u);
  [_view pinchBeganWithScale:1 focal:CGPointMake(100, 300)];
  [_view pinchChangedWithScale:1.6 focal:CGPointMake(110, 330) velocity:1];
  // A token change while the pinch is under way sends nothing: the pinch keeps driving the values.
  _view.contentResetToken = _view.contentResetToken + 1;
  XCTAssertEqual([self eventsOfType:@"frame"].count, 2u);
  [_view pinchEndedCancelled:NO velocity:1];
  XCTAssertEqual([self eventsOfType:@"frame"].count, 2u);
  _view.contentResetToken = _view.contentResetToken + 1;
  NSArray<NSDictionary *> *frames = [self eventsOfType:@"frame"];
  XCTAssertEqual(frames.count, 3u);
  XCTAssertEqualWithAccuracy([frames[2][@"scale"] doubleValue], 1, 1e-9);
  XCTAssertEqualWithAccuracy([frames[2][@"focalX"] doubleValue], 110, 1e-9);
  XCTAssertEqualWithAccuracy([frames[2][@"focalY"] doubleValue], 330, 1e-9);
  XCTAssertTrue([frames[2][@"reset"] boolValue]);
  // Once only.
  _view.contentResetToken = _view.contentResetToken + 1;
  XCTAssertEqual([self eventsOfType:@"frame"].count, 3u);
}

- (void)testARealSpreadsResetFrameComesInTheMountThatResetsTheContent
{
  _view.contentScaleEnabled = YES;
  AstryxPSSynthTwoFingers *fingers = [self spreadSteps:12];
  [fingers lift];
  [self spin:0.1];
  XCTAssertFalse(CATransform3DIsIdentity(_row.layer.sublayerTransform));
  NSUInteger before = [self eventsOfType:@"frame"].count;
  __block BOOL identityWhenSent = NO;
  __weak UIView *row = _row;
  void (^observer)(NSDictionary *) = _view.eventObserverForTesting;
  _view.eventObserverForTesting = ^(NSDictionary *event) {
    if ([event[@"reset"] boolValue]) identityWhenSent = CATransform3DIsIdentity(row.layer.sublayerTransform);
    observer(event);
  };
  _view.contentResetToken = _view.contentResetToken + 1;
  NSArray<NSDictionary *> *frames = [self eventsOfType:@"frame"];
  XCTAssertEqual(frames.count, before + 1);
  XCTAssertEqualWithAccuracy([frames.lastObject[@"scale"] doubleValue], 1, 1e-9);
  // Sent in the same prop update, right after the content went back to identity.
  XCTAssertTrue(identityWhenSent);
}

- (void)testNoFramesWithoutFramesEnabled
{
  _view.framesEnabled = NO;
  [_view pinchBeganWithScale:1 focal:CGPointZero];
  [_view pinchChangedWithScale:1.2 focal:CGPointZero velocity:1];
  [_view pinchEndedCancelled:NO velocity:1];
  _view.contentResetToken = _view.contentResetToken + 1;
  XCTAssertEqual([self eventsOfType:@"frame"].count, 0u);
  XCTAssertEqual([self eventsOfType:@"begin"].count, 1u);
  XCTAssertEqual([self eventsOfType:@"end"].count, 1u);
}

- (void)testLeavingTheWindowMidPinchEndsItOnceCancelledAndGivesThePanBack
{
  AstryxPSSynthTwoFingers *fingers = [self spreadSteps:10];
  XCTAssertTrue(_view.isPinchingForTesting);
  [_view removeFromSuperview];
  NSArray<NSDictionary *> *ends = [self eventsOfType:@"end"];
  XCTAssertEqual(ends.count, 1u);
  XCTAssertTrue([ends.firstObject[@"cancelled"] boolValue]);
  XCTAssertTrue(_scrollView.panGestureRecognizer.enabled);
  [_window.rootViewController.view addSubview:_view];
  [fingers lift];
  [self spin:0.1];
  XCTAssertEqual([self eventsOfType:@"end"].count, 1u);
}

- (void)testPinchOffHoldsNothingAndSendsNothing
{
  _view.pinchEnabled = NO;
  XCTAssertFalse(_view.pinchRecognizer.enabled);
  AstryxPSSynthTwoFingers *fingers = [self spreadSteps:10];
  XCTAssertTrue(_scrollView.panGestureRecognizer.enabled);
  [fingers lift];
  [self spin:0.1];
  XCTAssertEqual(_events.count, 0u);
}

- (void)testTheContentTransformKeepsTheAnchorUnderTheFingers
{
  CGPoint c = CGPointMake(200, 4000);
  CATransform3D t = AstryxPinchContentTransform(CGPointMake(150, 380), CGPointMake(170, 400), c, 1.5);
  // A sublayer at content point p is drawn at c + M·(p − c): the anchor lands on the fingers.
  CGAffineTransform m = CATransform3DGetAffineTransform(t);
  CGPoint drawn = CGPointApplyAffineTransform(CGPointMake(150 - c.x, 380 - c.y), m);
  XCTAssertEqualWithAccuracy(drawn.x + c.x, 170, 1e-9);
  XCTAssertEqualWithAccuracy(drawn.y + c.y, 400, 1e-9);
  XCTAssertEqualWithAccuracy(m.a, 1.5, 1e-9);
  XCTAssertEqualWithAccuracy(m.d, 1.5, 1e-9);
}

- (void)testARealSpreadScalesTheContentHoldsItAndTheResetTokenPutsItBack
{
  _view.contentScaleEnabled = YES;
  // Another view at index 0 of the scroll view (as the screen's large-title band is): the content view is still the row.
  UIView *band = [[UIView alloc] initWithFrame:CGRectMake(0, -100, 400, 100)];
  [_scrollView insertSubview:band atIndex:0];
  CGRect frameBefore = _row.frame;
  CGFloat rest = _scrollView.contentOffset.y;
  AstryxPSSynthTwoFingers *fingers = [self spreadSteps:15];
  XCTAssertEqual(_view.scaledContentForTesting, _row, @"the scroll view's content view carries the scale");
  CATransform3D t = _row.layer.sublayerTransform;
  double scale = [[self eventsOfType:@"frame"].lastObject[@"scale"] doubleValue];
  XCTAssertGreaterThan(scale, 1.3);
  XCTAssertEqualWithAccuracy(t.m11, scale, 1e-6);
  XCTAssertEqualWithAccuracy(t.m22, scale, 1e-6);
  XCTAssertTrue(CATransform3DIsIdentity(_row.layer.transform), @"the content view's own transform stays identity");
  XCTAssertTrue(CGRectEqualToRect(_row.frame, frameBefore), @"layout is untouched");
  XCTAssertTrue(CATransform3DIsIdentity(band.layer.sublayerTransform), @"the band is not the content");
  // The grown content stays below the scroll view's top inset: the content's own layer carries a mask that, drawn
  // through the scale, covers exactly the visible area under it (on the content's layer, not the container's).
  XCTAssertNil(_row.layer.mask);
  CALayer *mask = _cell.layer.mask;
  XCTAssertNotNil(mask);
  CGRect visible = [self drawnRectOf:mask.frame];
  XCTAssertEqualWithAccuracy(CGRectGetMinY(visible), _scrollView.contentOffset.y + _scrollView.adjustedContentInset.top, 0.5);
  XCTAssertEqualWithAccuracy(CGRectGetMaxY(visible), CGRectGetMaxY(_scrollView.bounds), 0.5);
  XCTAssertEqualWithAccuracy(_scrollView.contentOffset.y, rest, 0.5);
  // The content point under the fingers at the begin (the window centre: x 200 in the content) is drawn at the
  // fingers' midpoint now (also x 200: a symmetric spread).
  CGPoint centre = CGPointMake(CGRectGetMidX(_row.bounds), CGRectGetMidY(_row.bounds));
  CGPoint anchor = [_view convertPoint:CGPointMake(200, 400) toView:_row];
  CGPoint drawn = CGPointApplyAffineTransform(CGPointMake(anchor.x - centre.x, anchor.y - centre.y), CATransform3DGetAffineTransform(t));
  XCTAssertEqualWithAccuracy(drawn.x + centre.x, anchor.x, 0.5);
  XCTAssertEqualWithAccuracy(drawn.y + centre.y, anchor.y, 0.5);
  [fingers liftSecond];
  [fingers liftFirst];
  [self spin:0.1];
  XCTAssertEqualWithAccuracy(_row.layer.sublayerTransform.m11, scale, 1e-6, @"held after the end");
  _view.contentResetToken = 1;
  XCTAssertTrue(CATransform3DIsIdentity(_row.layer.sublayerTransform), @"the new token resets it at once");
  XCTAssertNil(_cell.layer.mask, @"and takes its mask away");
  XCTAssertNil(_view.scaledContentForTesting);
}

- (void)testUnderANavigationBarTheMaskEndsAtTheBarsBottom
{
  // A scroll view under a large-title navigation bar is inset by the bar's height: the mask starts at the bar's bottom edge.
  UIViewController *screen = [UIViewController new];
  UINavigationController *navigation = [[UINavigationController alloc] initWithRootViewController:screen];
  navigation.navigationBar.prefersLargeTitles = YES;
  screen.title = @"Grid";
  _window.rootViewController = navigation;
  [_view removeFromSuperview];
  _view.frame = screen.view.bounds;
  _scrollView.frame = _view.bounds;
  [screen.view addSubview:_view];
  [_window layoutIfNeeded];
  [self spin:0.1];
  _view.contentScaleEnabled = YES;
  AstryxPSSynthTwoFingers *fingers = [self spreadSteps:12];
  XCTAssertEqual(_view.scaledContentForTesting, _row);
  CALayer *mask = _cell.layer.mask;
  XCTAssertNotNil(mask);
  UINavigationBar *bar = navigation.navigationBar;
  CGFloat barBottom = CGRectGetMaxY([bar convertRect:bar.bounds toView:nil]);
  CGFloat maskTop = CGRectGetMinY([_scrollView convertRect:[self drawnRectOf:mask.frame] toView:nil]);
  XCTAssertGreaterThan(barBottom, 60);
  XCTAssertEqualWithAccuracy(maskTop, barBottom, 0.5, @"the grown content is clipped at the bar's bottom edge");
  [fingers lift];
  [self spin:0.1];
}

- (void)testWithoutContentScaleNothingIsDrawn
{
  AstryxPSSynthTwoFingers *fingers = [self spreadSteps:12];
  XCTAssertTrue(_view.isPinchingForTesting);
  XCTAssertTrue(CATransform3DIsIdentity(_row.layer.sublayerTransform));
  [fingers lift];
  [self spin:0.1];
}

@end
