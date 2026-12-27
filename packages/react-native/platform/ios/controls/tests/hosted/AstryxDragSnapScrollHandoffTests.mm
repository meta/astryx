// Copyright (c) Meta Platforms, Inc. and affiliates.

// The native drag-and-snap view's hand-off with a vertical scroll view inside it (ios/controls/AstryxDragSnap.mm,
// `scrollHandoff`), as InlineSheet mounts it: a sheet between a top stop (0) and a lower one (300 pt), its body a scroll
// view that fills it.
//
// Reference (UIKit): UISheetPresentationController with a tracked scroll view
// (prefersScrollingExpandsWhenScrolledToEdge, Apple Maps' place sheet). One surface moves for each step of the finger:
//   - a drag on the list below the top stop grows the sheet and the list stays where it is, and a fling that grows
//     the sheet leaves the list where it was after the finger lifts (the list never coasts under a moving sheet);
//   - with the list at its top, a pull down moves the sheet, and a fling down leaves the list at its top (no bounce
//     under a moving sheet);
//   - the step that carries the sheet onto its top stop hands the rest of its travel to the list, so finger travel =
//     sheet travel + list travel (no hitch at the boundary).
//
// The touches are synthesized through UIApplication's event path (a HID-backed UITouch, test-only private API), so
// UIKit's own gesture arbitration between the view's pan and the scroll view's pan runs. Offsets are sampled on the
// main run loop with their own timestamps (never from a video). Hosted (touches need an app window). Simulator
// evidence only.
#import <XCTest/XCTest.h>

#import <dlfcn.h>
#import <mach/mach_time.h>
#import <objc/message.h>
#import <objc/runtime.h>

#import <react/renderer/components/AstryxPlatformSpec/Props.h>

#import "../../AstryxDragSnap.h"

using namespace facebook::react;

#pragma mark - Touch synthesis (test only; as AstryxDragSnapLargeContentTests.mm)

typedef struct __IOHIDEvent *AstryxHandoffHIDEventRef;
typedef AstryxHandoffHIDEventRef (*AstryxHandoffHIDCreateDigitizer)(CFAllocatorRef, uint64_t, uint32_t, uint32_t, uint32_t, uint32_t, uint32_t, double, double, double, double, double, Boolean, Boolean, uint32_t);
typedef AstryxHandoffHIDEventRef (*AstryxHandoffHIDCreateFinger)(CFAllocatorRef, uint64_t, uint32_t, uint32_t, uint32_t, double, double, double, double, double, double, double, double, double, double, Boolean, Boolean, uint32_t);
typedef void (*AstryxHandoffHIDAppend)(AstryxHandoffHIDEventRef, AstryxHandoffHIDEventRef, uint32_t);
typedef void (*AstryxHandoffHIDSetInteger)(AstryxHandoffHIDEventRef, uint32_t, CFIndex);
typedef void (*AstryxHandoffHIDSetSender)(AstryxHandoffHIDEventRef, uint64_t);

static AstryxHandoffHIDEventRef AstryxHandoffHIDEvent(CGPoint point, UITouchPhase phase)
{
  static const uint32_t kHandTransducer = 3;
  static const uint32_t kEventRange = 1 << 0, kEventTouch = 1 << 1, kEventPosition = 1 << 2;
  static const uint32_t kFieldDisplayIntegrated = (11 << 16) | 25;
  static void *iokit = dlopen("/System/Library/Frameworks/IOKit.framework/IOKit", RTLD_NOW);
  static auto createHand = (AstryxHandoffHIDCreateDigitizer)dlsym(iokit, "IOHIDEventCreateDigitizerEvent");
  static auto createFinger = (AstryxHandoffHIDCreateFinger)dlsym(iokit, "IOHIDEventCreateDigitizerFingerEventWithQuality");
  static auto append = (AstryxHandoffHIDAppend)dlsym(iokit, "IOHIDEventAppendEvent");
  static auto setInteger = (AstryxHandoffHIDSetInteger)dlsym(iokit, "IOHIDEventSetIntegerValue");
  static auto setSender = (AstryxHandoffHIDSetSender)dlsym(iokit, "IOHIDEventSetSenderID");
  if (createHand == nullptr || createFinger == nullptr || append == nullptr || setInteger == nullptr) return nullptr;
  uint64_t now = mach_absolute_time();
  AstryxHandoffHIDEventRef hand = createHand(kCFAllocatorDefault, now, kHandTransducer, 0, 0, kEventTouch, 0, 0, 0, 0, 0, 0, false, false, 0);
  setInteger(hand, kFieldDisplayIntegrated, 1);
  if (setSender != nullptr) setSender(hand, 0x000000010000027F);
  BOOL touching = phase != UITouchPhaseEnded && phase != UITouchPhaseCancelled;
  uint32_t mask = phase == UITouchPhaseMoved ? kEventPosition : (kEventRange | kEventTouch);
  AstryxHandoffHIDEventRef finger = createFinger(kCFAllocatorDefault, now, 1, 2, mask, point.x, point.y, 0, 0, 0, 5, 5, 1, 1, 1, touching, touching, 0);
  setInteger(finger, kFieldDisplayIntegrated, 1);
  append(hand, finger, 0);
  CFRelease(finger);
  return hand;
}

/** One finger on the window, delivered through -[UIApplication sendEvent:] (UIKit's gesture environment sees it). */
@interface AstryxHandoffFinger : NSObject
- (instancetype)initAt:(CGPoint)point inWindow:(UIWindow *)window;
- (void)moveTo:(CGPoint)point;
- (void)lift;
@property (nonatomic, readonly) CGPoint point;
@end

@implementation AstryxHandoffFinger {
  UITouch *_touch;
  UIWindow *_window;
}

- (instancetype)initAt:(CGPoint)point inWindow:(UIWindow *)window
{
  if (self = [super init]) {
    _window = window;
    _point = point;
    _touch = [UITouch new];
    UIView *hit = [window hitTest:point withEvent:nil];
    ((void (*)(id, SEL, id))objc_msgSend)(_touch, NSSelectorFromString(@"setWindow:"), window);
    ((void (*)(id, SEL, CGPoint, BOOL))objc_msgSend)(_touch, NSSelectorFromString(@"_setLocationInWindow:resetPrevious:"), point, YES);
    ((void (*)(id, SEL, id))objc_msgSend)(_touch, NSSelectorFromString(@"setView:"), hit);
    if ([_touch respondsToSelector:NSSelectorFromString(@"setGestureView:")]) {
      ((void (*)(id, SEL, id))objc_msgSend)(_touch, NSSelectorFromString(@"setGestureView:"), hit);
    }
    if ([_touch respondsToSelector:NSSelectorFromString(@"_setIsTapToClick:")]) {
      ((void (*)(id, SEL, BOOL))objc_msgSend)(_touch, NSSelectorFromString(@"_setIsTapToClick:"), NO);
    }
    ((void (*)(id, SEL, NSUInteger))objc_msgSend)(_touch, NSSelectorFromString(@"setTapCount:"), 1);
    [self send:UITouchPhaseBegan];
  }
  return self;
}

- (void)send:(UITouchPhase)phase
{
  ((void (*)(id, SEL, NSInteger))objc_msgSend)(_touch, NSSelectorFromString(@"setPhase:"), phase);
  ((void (*)(id, SEL, double))objc_msgSend)(_touch, NSSelectorFromString(@"setTimestamp:"), NSProcessInfo.processInfo.systemUptime);
  AstryxHandoffHIDEventRef hid = AstryxHandoffHIDEvent(_point, phase);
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

#pragma mark - Recorders

/** Records every state a recognizer reports to its targets, with the time (s) since the log began. */
@interface AstryxHandoffStateLog : NSObject
@property (nonatomic, readonly) NSMutableArray<NSString *> *entries;
- (void)changed:(UIGestureRecognizer *)recognizer;
@end

@implementation AstryxHandoffStateLog {
  CFTimeInterval _t0;
}
- (instancetype)init
{
  if (self = [super init]) {
    _entries = [NSMutableArray new];
    _t0 = CACurrentMediaTime();
  }
  return self;
}
- (void)changed:(UIGestureRecognizer *)recognizer
{
  [_entries addObject:[NSString stringWithFormat:@"%ld@%.3f", (long)recognizer.state, CACurrentMediaTime() - _t0]];
}
@end

#pragma mark - Tests

static const double kLowerStop = 300;

@interface AstryxDragSnapScrollHandoffTests : XCTestCase
@end

@implementation AstryxDragSnapScrollHandoffTests {
  UIWindow *_window;
  AstryxDragSnap *_drag;
  UIScrollView *_list;
  AstryxHandoffStateLog *_sheetLog, *_listLog;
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
  _window.rootViewController.view.backgroundColor = UIColor.systemBackgroundColor;
  [_window makeKeyAndVisible];
  CGRect bounds = _window.rootViewController.view.bounds;
  // The sheet's panel: the drag view fills it and its body is a scroll view with a long list (InlineSheet's body).
  // Nothing here applies the emitted position (no Animated in a unit test), so the list stays under the finger.
  _drag = [[AstryxDragSnap alloc] initWithFrame:bounds];
  [_window.rootViewController.view addSubview:_drag];
  _list = [[UIScrollView alloc] initWithFrame:_drag.bounds];
  _list.contentInsetAdjustmentBehavior = UIScrollViewContentInsetAdjustmentNever;
  _list.alwaysBounceVertical = YES;
  _list.contentSize = CGSizeMake(bounds.size.width, 4000);
  for (int i = 0; i < 80; i++) {
    UIView *row = [[UIView alloc] initWithFrame:CGRectMake(0, i * 50, bounds.size.width, 49)];
    row.backgroundColor = i % 2 ? UIColor.secondarySystemBackgroundColor : UIColor.tertiarySystemBackgroundColor;
    [_list addSubview:row];
  }
  [_drag addSubview:_list];
  _sheetLog = [AstryxHandoffStateLog new];
  _listLog = [AstryxHandoffStateLog new];
  for (UIGestureRecognizer *recognizer in _drag.gestureRecognizers) {
    if ([recognizer isMemberOfClass:UIPanGestureRecognizer.class]) [recognizer addTarget:_sheetLog action:@selector(changed:)];
  }
  [_list.panGestureRecognizer addTarget:_listLog action:@selector(changed:)];
}

/** An object ivar of the drag view (test-only diagnostics). */
- (id)dragIvar:(const char *)name
{
  Ivar ivar = class_getInstanceVariable(AstryxDragSnap.class, name);
  return ivar != nullptr ? object_getIvar(_drag, ivar) : @"<no ivar>";
}

/** Both pans' state changes (1 began, 2 changed, 3 ended, 4 cancelled) and the drag view's tracking state, for a failure message. */
- (NSString *)pans
{
  id targets = nil;
  @try {
    targets = [_list.panGestureRecognizer valueForKey:@"_targets"];
  } @catch (NSException *) {
    targets = @"<unreadable>";
  }
  return [NSString stringWithFormat:@"sheet pan %@ | list pan %@ | target=%p contentPan=%p listPan=%p dragDriver=%p | list pan targets %@",
                                    [_sheetLog.entries componentsJoinedByString:@","], [_listLog.entries componentsJoinedByString:@","],
                                    [self dragIvar:"_target"], [self dragIvar:"_contentPan"], _list.panGestureRecognizer, [self dragIvar:"_dragDriver"], targets];
}

- (void)tearDown
{
  _window.hidden = YES;
  _window = nil;
  [super tearDown];
}

- (void)spin:(NSTimeInterval)seconds
{
  [NSRunLoop.mainRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:seconds]];
}

/** InlineSheet's props on the native view (InlineSheet.tsx: nativeMetrics, nativeEdges, isScrollHandoff), resting on `index`. */
- (void)restOn:(NSInteger)index
{
  auto props = std::make_shared<AstryxDragSnapProps>();
  props->dragAxis = AstryxDragSnapDragAxis::Vertical;
  props->detents = {0, kLowerStop};
  props->restIndex = (int)index;
  props->verticalBefore = 1e9;
  props->verticalAfter = 1e9;
  props->verticalDismissBefore = NAN;
  props->verticalDismissAfter = NAN;
  props->canDismiss = false;
  props->dragEnabled = true;
  props->scrollHandoff = true;
  props->claim = 10;
  props->verticalIntent = 1;
  props->projectionFactor = 0.2;
  props->projectionMinTravel = 0;
  props->stepPerFling = true;
  props->rubberDimension = 800;
  props->rubberCoefficient = 0.55;
  props->springStiffness = 300;
  props->springDamping = 34.6;
  props->springMass = 1;
  Props::Shared shared = props;
  [_drag updateProps:shared oldProps:shared];
  [_drag finalizeUpdates:RNComponentViewUpdateMaskProps];
  [self spin:0.2];
}

/**
 * The view's position along its axis (pt, + down): the value it emits to Animated's native driver, read from its
 * `_position` ivar (KVC's "position" finds UIView's own CGPoint accessor first).
 */
- (double)sheet
{
  Ivar ivar = class_getInstanceVariable(AstryxDragSnap.class, "_position");
  XCTAssertTrue(ivar != nullptr, @"AstryxDragSnap keeps its position in _position");
  if (ivar == nullptr) return NAN;
  return *(double *)((uint8_t *)(__bridge void *)_drag + ivar_getOffset(ivar));
}

- (double)listOffset
{
  return _list.contentOffset.y + _list.adjustedContentInset.top;
}

/** The list's offset range over `seconds` after a release, sampled on the main run loop with its own clock. */
- (void)sampleFor:(NSTimeInterval)seconds min:(double *)minOut max:(double *)maxOut
{
  double lo = [self listOffset], hi = lo;
  CFTimeInterval end = CACurrentMediaTime() + seconds;
  while (CACurrentMediaTime() < end) {
    [self spin:1.0 / 120];
    double y = [self listOffset];
    lo = MIN(lo, y);
    hi = MAX(hi, y);
  }
  *minOut = lo;
  *maxOut = hi;
}

- (CGPoint)start
{
  CGRect bounds = _drag.bounds;
  return [_drag convertPoint:CGPointMake(CGRectGetMidX(bounds), CGRectGetMidY(bounds) + 120) toView:nil];
}

- (void)testTheSynthesizedTouchReachesTheList
{
  UIView *hit = [_window hitTest:[self start] withEvent:nil];
  XCTAssertTrue(hit == _list || [hit isDescendantOfView:_list], @"hit %@", hit);
}

/** Below the top stop a fast drag up grows the sheet; after the finger lifts the list must not coast (it was held). */
- (void)testAFlingThatRaisesTheSheetLeavesTheListAtItsTop
{
  [self restOn:1];
  XCTAssertEqualWithAccuracy([self sheet], kLowerStop, 0.5);
  CGPoint p = [self start];
  AstryxHandoffFinger *finger = [[AstryxHandoffFinger alloc] initAt:p inWindow:_window];
  // 12 steps of 15 pt, 1/120 s apart (≈1800 pt/s): 180 pt of travel, all below the top stop (300 → ~120).
  for (int i = 1; i <= 12; i++) {
    [finger moveTo:CGPointMake(p.x, p.y - 15 * i)];
    [self spin:1.0 / 120];
  }
  double during = [self listOffset];
  double sheetAtLift = [self sheet];
  [finger lift];
  double lo = 0, hi = 0;
  [self sampleFor:1.0 min:&lo max:&hi];
  XCTAssertLessThan(sheetAtLift, kLowerStop - 60, @"the drag grew the sheet (position at lift %.1f)", sheetAtLift);
  XCTAssertEqualWithAccuracy(during, 0, 0.5, @"the list is held at its top while the sheet moves");
  XCTAssertLessThanOrEqual(hi, 0.5, @"after the release the list stays at its top (it coasted to %.1f pt under the moving sheet)", hi);
  XCTAssertGreaterThanOrEqual(lo, -0.5, @"after the release the list does not bounce (min %.1f pt)", lo);
}

/** At the top stop with the list at its top, a fast pull down moves the sheet; the list must stay at its top (no bounce). */
- (void)testADownwardFlingAtTheListTopMovesTheSheetAndTheListHoldsItsTop
{
  [self restOn:0];
  CGPoint p = [self start];
  p.y -= 300;
  AstryxHandoffFinger *finger = [[AstryxHandoffFinger alloc] initAt:p inWindow:_window];
  for (int i = 1; i <= 12; i++) {
    [finger moveTo:CGPointMake(p.x, p.y + 15 * i)];
    [self spin:1.0 / 120];
  }
  double sheetAtLift = [self sheet];
  [finger lift];
  double lo = 0, hi = 0;
  [self sampleFor:1.0 min:&lo max:&hi];
  XCTAssertGreaterThan(sheetAtLift, 60, @"the pull moved the sheet down (position at lift %.1f)", sheetAtLift);
  XCTAssertGreaterThanOrEqual(lo, -0.5, @"the list does not bounce below its top under the moving sheet (min %.1f pt)", lo);
  XCTAssertLessThanOrEqual(hi, 0.5, @"the list does not scroll (max %.1f pt)", hi);
}

/** The step that brings the sheet onto its top stop hands the rest of its travel to the list (no hitch). */
- (void)testTheStepThatCrossesTheTopStopGoesOnToTheList
{
  [self restOn:1];
  CGPoint p = [self start];
  AstryxHandoffFinger *finger = [[AstryxHandoffFinger alloc] initAt:p inWindow:_window];
  double y = p.y;
  // Slow 10 pt steps while the sheet is more than 25 pt below its top stop.
  int guard = 0;
  while ([self sheet] > 25 && guard++ < 80) {
    y -= 10;
    [finger moveTo:CGPointMake(p.x, y)];
    [self spin:1.0 / 30];
  }
  double before = [self sheet];
  XCTAssertGreaterThan(before, 0.5, @"the sheet is still below its top stop before the crossing step");
  XCTAssertLessThan(before, 50, @"a slow drag on the list below the top stop grows the sheet (%d steps; %@)", guard, [self pans]);
  XCTAssertEqualWithAccuracy([self listOffset], 0, 0.5, @"the list is held while the sheet grows (%@)", [self pans]);
  // One 40 pt step crosses the stop with `40 - before` pt left over, then ten 10 pt steps scroll the list.
  y -= 40;
  [finger moveTo:CGPointMake(p.x, y)];
  [self spin:1.0 / 30];
  for (int i = 0; i < 10; i++) {
    y -= 10;
    [finger moveTo:CGPointMake(p.x, y)];
    [self spin:1.0 / 30];
  }
  double expected = 40 - before + 100;
  double sheetAfter = [self sheet];
  double list = [self listOffset];
  [finger lift];
  [self spin:0.3];
  XCTAssertEqualWithAccuracy(sheetAfter, 0, 0.5, @"the sheet rests on its top stop");
  XCTAssertEqualWithAccuracy(list, expected, 3, @"finger travel past the stop = list travel (lost %.1f pt at the boundary)", expected - list);
}

/** A slow drag (300 pt/s in 10 pt steps) on the list below the top stop grows the sheet, as a fast one does. */
- (void)testASlowDragOnTheListBelowTheTopStopGrowsTheSheet
{
  [self restOn:1];
  CGPoint p = [self start];
  AstryxHandoffFinger *finger = [[AstryxHandoffFinger alloc] initAt:p inWindow:_window];
  for (int i = 1; i <= 12; i++) {
    [finger moveTo:CGPointMake(p.x, p.y - 10 * i)];
    [self spin:1.0 / 30];
  }
  double sheet = [self sheet];
  double list = [self listOffset];
  [finger lift];
  [self spin:0.5];
  XCTAssertLessThan(sheet, kLowerStop - 60, @"the sheet grew (position %.1f, list %.1f; %@)", sheet, list, [self pans]);
  XCTAssertEqualWithAccuracy(list, 0, 0.5, @"the list stays at its top (%@)", [self pans]);
}

/** The same 120 pt in 10 pt steps at 120 Hz (fast, small steps): separates step size from speed. */
- (void)testAFastDragInSmallStepsGrowsTheSheet
{
  [self restOn:1];
  CGPoint p = [self start];
  AstryxHandoffFinger *finger = [[AstryxHandoffFinger alloc] initAt:p inWindow:_window];
  for (int i = 1; i <= 12; i++) {
    [finger moveTo:CGPointMake(p.x, p.y - 10 * i)];
    [self spin:1.0 / 120];
  }
  double sheet = [self sheet];
  double list = [self listOffset];
  [finger lift];
  [self spin:0.5];
  XCTAssertLessThan(sheet, kLowerStop - 60, @"the sheet grew (position %.1f, list %.1f; %@)", sheet, list, [self pans]);
}

/** Contract C1: a drag that begins at the top stop with the list scrolled stays the list's (the sheet never moves). */
- (void)testADragThatBeginsWithTheListScrolledStaysTheLists
{
  [self restOn:0];
  _list.contentOffset = CGPointMake(0, 200 - _list.adjustedContentInset.top);
  [self spin:0.1];
  CGPoint p = [self start];
  p.y -= 300;
  AstryxHandoffFinger *finger = [[AstryxHandoffFinger alloc] initAt:p inWindow:_window];
  double maxSheet = 0;
  for (int i = 1; i <= 40; i++) {
    [finger moveTo:CGPointMake(p.x, p.y + 10 * i)];
    [self spin:1.0 / 60];
    maxSheet = MAX(maxSheet, [self sheet]);
  }
  double list = [self listOffset];
  [finger lift];
  // UIKit's bounce back from the overscroll takes about a second to come to rest.
  [self spin:1.6];
  XCTAssertLessThanOrEqual(maxSheet, 0.5, @"the sheet never moves (max %.1f; %@)", maxSheet, [self pans]);
  XCTAssertLessThan(list, 0.5, @"the list came back to its top and rubber-banded past it (offset %.1f at the end of the drag)", list);
  XCTAssertEqualWithAccuracy([self listOffset], 0, 1.0, @"the list settles at its top");
}


#pragma mark Nested scroll views (a drawn BottomSheet's scrolling body around a List)

/**
 * Replaces the long list with a drawn BottomSheet's body: a scroll view that does not bounce, its content 34 pt taller
 * than it, holding a List that renders its own scroll view at its content's height (it bounces but never scrolls). The
 * finger lands on the inner list. Returns the body; `*inner` is the list's scroll view.
 */
- (UIScrollView *)nestBodyWithInner:(UIScrollView **)inner
{
  [_list removeFromSuperview];
  CGRect bounds = _drag.bounds;
  UIScrollView *body = [[UIScrollView alloc] initWithFrame:CGRectMake(0, 84, bounds.size.width, bounds.size.height - 84)];
  body.contentInsetAdjustmentBehavior = UIScrollViewContentInsetAdjustmentNever;
  body.bounces = NO;
  body.contentSize = CGSizeMake(bounds.size.width, body.bounds.size.height + 34);
  UIScrollView *list = [[UIScrollView alloc] initWithFrame:CGRectMake(16, 16, bounds.size.width - 32, body.bounds.size.height + 2)];
  list.contentInsetAdjustmentBehavior = UIScrollViewContentInsetAdjustmentNever;
  list.alwaysBounceVertical = YES;
  list.contentSize = list.bounds.size;
  for (int i = 0; i * 50 < list.bounds.size.height; i++) {
    UIView *row = [[UIView alloc] initWithFrame:CGRectMake(0, i * 50, list.bounds.size.width, 49)];
    row.backgroundColor = i % 2 ? UIColor.secondarySystemBackgroundColor : UIColor.tertiarySystemBackgroundColor;
    [list addSubview:row];
  }
  [body addSubview:list];
  [_drag addSubview:body];
  [list.panGestureRecognizer addTarget:_listLog action:@selector(changed:)];
  _list = list;
  *inner = list;
  return body;
}

/** A point on the inner list, near the top of the sheet. */
- (CGPoint)nestedStartIn:(UIScrollView *)inner
{
  return [inner convertPoint:CGPointMake(CGRectGetMidX(inner.bounds), 120) toView:nil];
}

/**
 * A fresh drag down from the nested list at its top moves the sheet (the body's pan began and owned every step, so the
 * sheet never moved); the body and the list stay at their tops under the moving sheet.
 */
- (void)testADragDownFromANestedListAtTheTopMovesTheSheet
{
  [self restOn:0];
  UIScrollView *inner = nil;
  UIScrollView *body = [self nestBodyWithInner:&inner];
  [self spin:0.1];
  CGPoint p = [self nestedStartIn:inner];
  UIView *hit = [_window hitTest:p withEvent:nil];
  XCTAssertTrue(hit == inner || [hit isDescendantOfView:inner], @"the finger lands on the inner list (hit %@)", hit);
  AstryxHandoffFinger *finger = [[AstryxHandoffFinger alloc] initAt:p inWindow:_window];
  double minBody = 0, maxBody = 0, minInner = 0, maxInner = 0;
  for (int i = 1; i <= 40; i++) {
    [finger moveTo:CGPointMake(p.x, p.y + 10 * i)];
    [self spin:1.0 / 60];
    minBody = MIN(minBody, body.contentOffset.y);
    maxBody = MAX(maxBody, body.contentOffset.y);
    minInner = MIN(minInner, inner.contentOffset.y);
    maxInner = MAX(maxInner, inner.contentOffset.y);
  }
  double sheetAtLift = [self sheet];
  [finger lift];
  [self spin:0.5];
  XCTAssertGreaterThan(sheetAtLift, 200, @"the drag moved the sheet down (position at lift %.1f; target=%p body=%p inner=%p; %@)", sheetAtLift,
                       [self dragIvar:"_target"], body, inner, [self pans]);
  XCTAssertEqualWithAccuracy(minBody, 0, 0.5, @"the body stays at its top");
  XCTAssertEqualWithAccuracy(maxBody, 0, 0.5, @"the body does not scroll under the moving sheet");
  XCTAssertGreaterThanOrEqual(minInner, -0.5, @"the inner list does not bounce under the moving sheet (min %.1f pt)", minInner);
  XCTAssertLessThanOrEqual(maxInner, 0.5, @"the inner list does not scroll (max %.1f pt)", maxInner);
}

/** The body is the scroll view that scrolls: the drag tracks it, and a scrolled body keeps a drag down (contract C1). */
- (void)testANestedListInAScrolledBodyKeepsTheDrag
{
  [self restOn:0];
  UIScrollView *inner = nil;
  UIScrollView *body = [self nestBodyWithInner:&inner];
  body.contentOffset = CGPointMake(0, 30);
  [self spin:0.1];
  CGPoint p = [self nestedStartIn:inner];
  AstryxHandoffFinger *finger = [[AstryxHandoffFinger alloc] initAt:p inWindow:_window];
  double maxSheet = 0;
  for (int i = 1; i <= 20; i++) {
    [finger moveTo:CGPointMake(p.x, p.y + 10 * i)];
    [self spin:1.0 / 60];
    maxSheet = MAX(maxSheet, [self sheet]);
  }
  id target = [self dragIvar:"_target"];
  [finger lift];
  [self spin:0.5];
  XCTAssertTrue(target == body, @"the drag tracks the body, the scroll view that scrolls (target %@)", target);
  XCTAssertLessThanOrEqual(maxSheet, 0.5, @"the sheet never moves while the body is scrolled (max %.1f; %@)", maxSheet, [self pans]);
}

@end
