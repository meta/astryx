// Copyright (c) Meta Platforms, Inc. and affiliates.

// The native drag-snap view (ios/controls/AstryxDragSnap.mm) and UIKit's large content viewer on a row inside it (React
// Native's `accessibilityShowsLargeContentViewer`, which adds a UILargeContentViewerInteraction to the row's view), as a
// mini player in iOS 26's fixed 48 pt tab accessory has them at the accessibility text sizes.
//
// Reference (UIKit): a tab bar's items offer the large content viewer on a stationary hold and still take a tap or a
// drag; UILargeContentViewerInteraction's gestureRecognizerForExclusionRelationship exists "to set up simultaneous
// recognition or failure relationships with other gesture recognizers" (UILargeContentViewer.h). So:
//   - a hold, then a drag past UIKit's pan threshold, begins the drag and ends the viewer (it does not finish on the item);
//   - a stationary hold shows the viewer (its recognizer begins) and the drag never begins.
// Before the fix the viewer's recognizer began during the hold and, not allowed to run with the drag's pan, failed the
// pan, so the drag up never started (App's A/B on iOS 26.2 at AX5: 0/3 with the viewer, 3/3 without).
//
// The touches are synthesized through UIApplication's event path (a HID-backed UITouch, test-only private API), so
// UIKit's own gesture arbitration runs. The viewer is on only at the accessibility text sizes
// (UILargeContentViewerInteraction.isEnabled): the run sets one (scripts/ios-unit-tests.sh's caller, e.g.
// `simctl ui <udid> content_size accessibility-extra-extra-extra-large`); at other sizes these tests skip, saying so.
// Hosted (touches need an app window). Simulator evidence only.
#import <XCTest/XCTest.h>

#import <dlfcn.h>
#import <mach/mach_time.h>
#import <objc/message.h>

#import "../../AstryxDragSnap.h"

#pragma mark - Touch synthesis (test only)

typedef struct __IOHIDEvent *AstryxHIDEventRef;
typedef AstryxHIDEventRef (*AstryxHIDCreateDigitizer)(CFAllocatorRef, uint64_t, uint32_t, uint32_t, uint32_t, uint32_t, uint32_t, double, double, double, double, double, Boolean, Boolean, uint32_t);
typedef AstryxHIDEventRef (*AstryxHIDCreateFinger)(CFAllocatorRef, uint64_t, uint32_t, uint32_t, uint32_t, double, double, double, double, double, double, double, double, double, double, Boolean, Boolean, uint32_t);
typedef void (*AstryxHIDAppend)(AstryxHIDEventRef, AstryxHIDEventRef, uint32_t);
typedef void (*AstryxHIDSetInteger)(AstryxHIDEventRef, uint32_t, CFIndex);
typedef void (*AstryxHIDSetSender)(AstryxHIDEventRef, uint64_t);

static const uint32_t kHandTransducer = 3;
static const uint32_t kEventRange = 1 << 0, kEventTouch = 1 << 1, kEventPosition = 1 << 2;
static const uint32_t kFieldDisplayIntegrated = (11 << 16) | 25;

static AstryxHIDEventRef AstryxHIDEventForTouch(CGPoint point, UITouchPhase phase)
{
  static void *iokit = dlopen("/System/Library/Frameworks/IOKit.framework/IOKit", RTLD_NOW);
  static auto createHand = (AstryxHIDCreateDigitizer)dlsym(iokit, "IOHIDEventCreateDigitizerEvent");
  static auto createFinger = (AstryxHIDCreateFinger)dlsym(iokit, "IOHIDEventCreateDigitizerFingerEventWithQuality");
  static auto append = (AstryxHIDAppend)dlsym(iokit, "IOHIDEventAppendEvent");
  static auto setInteger = (AstryxHIDSetInteger)dlsym(iokit, "IOHIDEventSetIntegerValue");
  static auto setSender = (AstryxHIDSetSender)dlsym(iokit, "IOHIDEventSetSenderID");
  if (createHand == nullptr || createFinger == nullptr || append == nullptr || setInteger == nullptr) return nullptr;
  uint64_t now = mach_absolute_time();
  AstryxHIDEventRef hand = createHand(kCFAllocatorDefault, now, kHandTransducer, 0, 0, kEventTouch, 0, 0, 0, 0, 0, 0, false, false, 0);
  setInteger(hand, kFieldDisplayIntegrated, 1);
  if (setSender != nullptr) setSender(hand, 0x000000010000027F);
  BOOL touching = phase != UITouchPhaseEnded && phase != UITouchPhaseCancelled;
  uint32_t mask = phase == UITouchPhaseMoved ? kEventPosition : (kEventRange | kEventTouch);
  AstryxHIDEventRef finger = createFinger(kCFAllocatorDefault, now, 1, 2, mask, point.x, point.y, 0, 0, 0, 5, 5, 1, 1, 1, touching, touching, 0);
  setInteger(finger, kFieldDisplayIntegrated, 1);
  append(hand, finger, 0);
  CFRelease(finger);
  return hand;
}

/** One finger on the window, delivered through -[UIApplication sendEvent:] (UIKit's gesture environment sees it). */
@interface AstryxSynthFinger : NSObject
- (instancetype)initAt:(CGPoint)point inWindow:(UIWindow *)window;
- (void)moveTo:(CGPoint)point;
- (void)lift;
@end

@implementation AstryxSynthFinger {
  UITouch *_touch;
  UIWindow *_window;
  CGPoint _point;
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
  AstryxHIDEventRef hid = AstryxHIDEventForTouch(_point, phase);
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

/** Records every state a recognizer reports to its targets (Began, Changed, Ended, Cancelled). */
@interface AstryxStateLog : NSObject
@property (nonatomic, readonly) NSMutableArray<NSNumber *> *states;
- (void)changed:(UIGestureRecognizer *)recognizer;
- (BOOL)has:(UIGestureRecognizerState)state;
@end

@implementation AstryxStateLog
- (instancetype)init
{
  if (self = [super init]) _states = [NSMutableArray new];
  return self;
}
- (void)changed:(UIGestureRecognizer *)recognizer
{
  [_states addObject:@(recognizer.state)];
}
- (BOOL)has:(UIGestureRecognizerState)state
{
  return [_states containsObject:@(state)];
}
@end

/** The viewer's delegate: whether it finished on the item (a hold released in place) or not. */
@interface AstryxViewerProbe : NSObject <UILargeContentViewerInteractionDelegate>
@property (nonatomic) NSInteger endedOnItem;
@end

@implementation AstryxViewerProbe
- (void)largeContentViewerInteraction:(UILargeContentViewerInteraction *)interaction didEndOnItem:(id<UILargeContentViewerItem>)item atPoint:(CGPoint)point
{
  _endedOnItem += 1;
}
@end

#pragma mark - Tests

@interface AstryxDragSnapLargeContentTests : XCTestCase
@end

@implementation AstryxDragSnapLargeContentTests {
  UIWindow *_window;
  AstryxDragSnap *_drag;
  UIView *_row;
  UILargeContentViewerInteraction *_interaction;
  AstryxViewerProbe *_probe;
  AstryxStateLog *_panLog, *_viewerLog;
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
  // The mini player: a 48 pt drag view near the bottom (the tab accessory's height), and its row filling it with the
  // viewer on, as React Native mounts `accessibilityShowsLargeContentViewer` (showsLargeContentViewer + an interaction).
  _drag = [[AstryxDragSnap alloc] initWithFrame:CGRectMake(16, bounds.size.height - 160, bounds.size.width - 32, 48)];
  [_window.rootViewController.view addSubview:_drag];
  _row = [[UIView alloc] initWithFrame:_drag.bounds];
  _row.backgroundColor = UIColor.secondarySystemBackgroundColor;
  _row.showsLargeContentViewer = YES;
  _row.largeContentTitle = @"Now Playing";
  _probe = [AstryxViewerProbe new];
  _interaction = [[UILargeContentViewerInteraction alloc] initWithDelegate:_probe];
  [_row addInteraction:_interaction];
  [_drag addSubview:_row];
  _panLog = [AstryxStateLog new];
  _viewerLog = [AstryxStateLog new];
  [[self dragPan] addTarget:_panLog action:@selector(changed:)];
  [_interaction.gestureRecognizerForExclusionRelationship addTarget:_viewerLog action:@selector(changed:)];
  [self spin:0.3];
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

- (UIPanGestureRecognizer *)dragPan
{
  for (UIGestureRecognizer *recognizer in _drag.gestureRecognizers) {
    if ([recognizer isMemberOfClass:UIPanGestureRecognizer.class]) return (UIPanGestureRecognizer *)recognizer;
  }
  return nil;
}

- (void)requireViewer
{
  XCTSkipUnless(UILargeContentViewerInteraction.isEnabled, @"the large content viewer is off at this text size: run with an accessibility text size (simctl ui <udid> content_size accessibility-extra-extra-extra-large)");
}

- (CGPoint)rowCenter
{
  return [_row convertPoint:CGPointMake(CGRectGetMidX(_row.bounds), CGRectGetMidY(_row.bounds)) toView:nil];
}

/** Holds still for `hold` s, then drags up 60 pt in 4 pt steps a frame apart (past UIKit's ~10 pt pan threshold). */
- (void)holdFor:(NSTimeInterval)hold thenDragUp:(BOOL)drag
{
  CGPoint start = [self rowCenter];
  AstryxSynthFinger *finger = [[AstryxSynthFinger alloc] initAt:start inWindow:_window];
  [self spin:hold];
  if (drag) {
    for (int i = 1; i <= 15; i++) {
      [finger moveTo:CGPointMake(start.x, start.y - 4 * i)];
      [self spin:1.0 / 60];
    }
  }
  [finger lift];
  [self spin:0.3];
}

- (void)testTheSynthesizedTouchReachesTheRow
{
  XCTAssertEqual([_window hitTest:[self rowCenter] withEvent:nil], _row);
  XCTAssertNotNil([self dragPan]);
  XCTAssertNotNil(_interaction.gestureRecognizerForExclusionRelationship);
}

- (void)testADragWithNoHoldBeginsTheDrag
{
  [self holdFor:0.02 thenDragUp:YES];
  XCTAssertTrue([_panLog has:UIGestureRecognizerStateBegan], @"pan states %@", _panLog.states);
}

- (void)testAHoldThenADragPastTheThresholdBeginsTheDragAndEndsTheViewer
{
  [self requireViewer];
  // The A/B's gesture (0.3 s hold, then up), and a longer hold well past the viewer's own delay.
  for (NSNumber *hold in @[ @0.3, @0.8 ]) {
    [_panLog.states removeAllObjects];
    [_viewerLog.states removeAllObjects];
    _probe.endedOnItem = 0;
    [self holdFor:hold.doubleValue thenDragUp:YES];
    XCTAssertTrue([_panLog has:UIGestureRecognizerStateBegan], @"hold %@ s: the drag begins (pan states %@, viewer states %@)", hold, _panLog.states, _viewerLog.states);
    XCTAssertFalse([_viewerLog has:UIGestureRecognizerStateEnded], @"hold %@ s: the viewer does not finish on the item once the drag took over (viewer states %@)", hold, _viewerLog.states);
    XCTAssertEqual(_probe.endedOnItem, 0, @"hold %@ s: no viewer action on the item", hold);
  }
}

- (void)testAStationaryHoldShowsTheViewerAndNeverBeginsTheDrag
{
  [self requireViewer];
  [self holdFor:1.2 thenDragUp:NO];
  XCTAssertTrue([_viewerLog has:UIGestureRecognizerStateBegan], @"the viewer's recognizer begins on a stationary hold (viewer states %@)", _viewerLog.states);
  XCTAssertFalse([_panLog has:UIGestureRecognizerStateBegan], @"the drag never begins without movement (pan states %@)", _panLog.states);
}

@end
