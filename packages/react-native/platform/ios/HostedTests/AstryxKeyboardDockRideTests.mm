// Copyright (c) Meta Platforms, Inc. and affiliates.

// The keyboard dock rides a notification-driven keyboard show and hide on the render server: on every display frame of
// the keyboard's animation the children's DRAWN bottom (presentation layers) sits on the keyboard's drawn top (the
// keyboard's own host view in UIKit's keyboard window, through its presentation layer — what the render server
// composites; the keyboard layout guide's presentation runs a frame AHEAD of it, so it is logged, never the
// reference), never below it, at a screen's bottom and in a large-detent page sheet UIKit does not lift (the Social
// comments composer's form sheet). A padding commit mid-ride (React Native's padding landing in one un-animated commit:
// the dock's frame grows up by the keyboard's height) moves nothing on screen.
//
// The bug (iOS 27 simulator, 30/30 clips): a main-thread display link copied the guide's presented top into
// the carrier's model each frame, drawn a frame later — at t = +1 frame the composer still stood at its rest while the
// keyboard had climbed, and every later frame lagged by one frame's travel (9–12 frames covered per show, worst 78 pt).
//
// Hosted (a real window, a real software keyboard). Simulator evidence only.
#import <XCTest/XCTest.h>

#include <cmath>
#include <vector>

#import <AstryxPlatform/AstryxDisplayLinkPolicy.h>
#import <AstryxPlatform/AstryxKeyboardDockView.h>
#import <React/RCTViewComponentView.h>

/** The dock's testing hooks (implemented beside the view, declared here rather than in its shipped header). */
@interface AstryxKeyboardDockView (AstryxTesting)
- (BOOL)isRidingKeyboardForTesting;
@end

/** One display frame: the children's drawn bottom and the keyboard's drawn top, window points, and the frame's time. */
struct AstryxRideSample {
  CFTimeInterval time;
  CGFloat childBottom;
  CGFloat keyboardTop;
  CGFloat guideTop;
};

static const CGFloat kDockHeight = 72;

/** A frame of a layer tree as drawn: every layer on the way to the window through its presentation layer. */
static CGRect AstryxDrawnFrameInWindow(UIView *view)
{
  CALayer *layer = view.layer.presentationLayer ?: view.layer;
  CGRect rect = layer.bounds;
  UIView *current = view;
  CALayer *currentLayer = layer;
  while (current.superview != nil) {
    UIView *parent = current.superview;
    CALayer *parentLayer = parent.layer.presentationLayer ?: parent.layer;
    rect = [currentLayer convertRect:rect toLayer:parentLayer];
    current = parent;
    currentLayer = parentLayer;
  }
  return rect;
}

/**
 * The view UIKit slides for the keyboard: outside the test's window, the outermost view as tall as the keyboard (the end
 * frame's height) and as wide as the screen — the keyboard's host view in UIKit's own keyboard window, whatever its
 * class is called on this system. Nil when there is none yet.
 */
static UIView *AstryxKeyboardHostView(UIWindow *testWindow, CGFloat keyboardHeight)
{
  if (keyboardHeight <= 0) return nil;
  CGFloat screenWidth = CGRectGetWidth(UIScreen.mainScreen.bounds);
  for (UIScene *scene in UIApplication.sharedApplication.connectedScenes) {
    if (![scene isKindOfClass:UIWindowScene.class]) continue;
    for (UIWindow *window in ((UIWindowScene *)scene).windows) {
      if (window == testWindow || window.hidden) continue;
      NSMutableArray<UIView *> *queue = [NSMutableArray arrayWithObject:window];
      NSUInteger visited = 0;
      while (queue.count > 0 && visited < 2000) {
        UIView *view = queue.firstObject;
        [queue removeObjectAtIndex:0];
        visited++;
        CGRect frame = [view convertRect:view.bounds toView:nil];
        if (view != window && std::fabs(CGRectGetHeight(frame) - keyboardHeight) <= 2 && CGRectGetWidth(frame) >= screenWidth - 1) return view;
        [queue addObjectsFromArray:view.subviews];
      }
    }
  }
  return nil;
}

@interface AstryxKeyboardDockRideTests : XCTestCase
@end

@implementation AstryxKeyboardDockRideTests {
  UIWindow *_window;
  UIViewController *_root;
  BOOL _keyboardDocked;
  BOOL _sampling;
  CADisplayLink *_link;
  std::vector<AstryxRideSample> _samples;
  UIView *_child;
  UIView *_reference;
  UIView *_keyboardView;
  CGFloat _keyboardHeight;
  void (^_onFrame)(NSUInteger frame);
}

- (void)setUp
{
  [super setUp];
  UIWindowScene *scene = nil;
  for (UIScene *candidate in UIApplication.sharedApplication.connectedScenes) {
    if ([candidate isKindOfClass:UIWindowScene.class]) scene = (UIWindowScene *)candidate;
  }
  _window = scene != nil ? [[UIWindow alloc] initWithWindowScene:scene] : [[UIWindow alloc] initWithFrame:UIScreen.mainScreen.bounds];
  _root = [UIViewController new];
  _root.view.backgroundColor = UIColor.whiteColor;
  _window.rootViewController = _root;
  [_window makeKeyAndVisible];
  [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(keyboardWillChange:) name:UIKeyboardWillChangeFrameNotification object:nil];
  [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(keyboardDidChange:) name:UIKeyboardDidChangeFrameNotification object:nil];
  [self spin:0.2];
}

- (void)tearDown
{
  [self stopSampling];
  [NSNotificationCenter.defaultCenter removeObserver:self];
  [_window endEditing:YES];
  [self spin:0.6];
  if (_root.presentedViewController != nil) {
    XCTestExpectation *gone = [self expectationWithDescription:@"dismissal"];
    [_root dismissViewControllerAnimated:NO completion:^{
      [gone fulfill];
    }];
    [self waitForExpectations:@[ gone ] timeout:5];
  }
  _window.hidden = YES;
  _window = nil;
  [super tearDown];
}

- (void)spin:(NSTimeInterval)seconds
{
  [NSRunLoop.mainRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:seconds]];
}

- (void)keyboardWillChange:(NSNotification *)notification
{
  // The keyboard's animation starts in this transaction: sample every display frame from here.
  if (_sampling || _child == nil) return;
  CGRect end = [notification.userInfo[UIKeyboardFrameEndUserInfoKey] CGRectValue];
  if (CGRectGetMinY(end) < CGRectGetHeight(UIScreen.mainScreen.bounds)) _keyboardHeight = CGRectGetHeight(end);
  _samples.clear();
  _sampling = YES;
  _link = [CADisplayLink displayLinkWithTarget:self selector:@selector(tick:)];
  // The platform's frame-rate policy, animating phase: every display frame of the keyboard's animation.
  AstryxDisplayLinkApplyPolicy(_link, AstryxDisplayLinkPhaseAnimating);
  [_link addToRunLoop:NSRunLoop.mainRunLoop forMode:NSRunLoopCommonModes];
}

- (void)keyboardDidChange:(NSNotification *)notification
{
  CGRect end = [notification.userInfo[UIKeyboardFrameEndUserInfoKey] CGRectValue];
  _keyboardDocked = AstryxKeyboardDockIsDocked(end, CGRectGetHeight(UIScreen.mainScreen.bounds));
}

- (void)tick:(CADisplayLink *)link
{
  if (!_sampling) return;
  if (_keyboardView == nil || _keyboardView.window == nil) _keyboardView = AstryxKeyboardHostView(_window, _keyboardHeight);
  if (_keyboardView == nil) return;
  AstryxRideSample sample{};
  sample.time = link.timestamp;
  sample.childBottom = CGRectGetMaxY(AstryxDrawnFrameInWindow(_child));
  // The keyboard window and the test's window both fill the screen at its origin: window points are screen points.
  sample.keyboardTop = MIN(CGRectGetMinY(AstryxDrawnFrameInWindow(_keyboardView)), CGRectGetHeight(UIScreen.mainScreen.bounds));
  sample.guideTop = CGRectGetMinY(AstryxDrawnFrameInWindow(_reference));
  _samples.push_back(sample);
  if (_onFrame) _onFrame(_samples.size());
}

- (void)stopSampling
{
  _sampling = NO;
  [_link invalidate];
  _link = nil;
}

/** A dock of one child (a composer, `kDockHeight` tall) pinned to `host`'s bottom, and a reference view on the guide. */
- (AstryxKeyboardDockView *)dockIn:(UIView *)host
{
  CGRect bounds = host.bounds;
  AstryxKeyboardDockView *dock = [[AstryxKeyboardDockView alloc] initWithFrame:CGRectMake(0, CGRectGetHeight(bounds) - kDockHeight, CGRectGetWidth(bounds), kDockHeight)];
  dock.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleTopMargin;
  RCTViewComponentView *child = [[RCTViewComponentView alloc] initWithFrame:CGRectMake(0, 0, CGRectGetWidth(bounds), kDockHeight)];
  child.autoresizingMask = UIViewAutoresizingFlexibleWidth;
  [dock mountChildComponentView:child index:0];
  [host addSubview:dock];
  _child = child;
  // The keyboard's drawn top: a zero-height view on the host's keyboard layout guide (the guide's default rest is the
  // view's bottom edge, as the dock's own tracker).
  UIView *reference = [[UIView alloc] initWithFrame:CGRectZero];
  reference.translatesAutoresizingMaskIntoConstraints = NO;
  reference.userInteractionEnabled = NO;
  [host addSubview:reference];
  [NSLayoutConstraint activateConstraints:@[
    [reference.topAnchor constraintEqualToAnchor:host.keyboardLayoutGuide.topAnchor],
    [reference.leadingAnchor constraintEqualToAnchor:host.leadingAnchor],
    [reference.widthAnchor constraintEqualToConstant:1],
    [reference.heightAnchor constraintEqualToConstant:0],
  ]];
  _reference = reference;
  [host layoutIfNeeded];
  return dock;
}

- (UITextField *)fieldIn:(UIView *)host
{
  UITextField *field = [[UITextField alloc] initWithFrame:CGRectMake(16, 60, 200, 40)];
  [host addSubview:field];
  return field;
}

/** Waits for the keyboard's change to finish (did-change-frame plus the ride's settle), then stops sampling. */
- (void)waitForKeyboardDocked:(BOOL)docked
{
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:5];
  while (_keyboardDocked != docked && deadline.timeIntervalSinceNow > 0) [self spin:0.05];
  if (docked && !_keyboardDocked) {
    [self stopSampling];
    XCTSkip(@"no software keyboard came up (hardware keyboard connected on this simulator)");
  }
  [self spin:0.3];
  [self stopSampling];
}

/**
 * Every sampled frame: the children's drawn bottom is where the keyboard's drawn top puts them — on it while it is above
 * their rest (`rest`), at their rest otherwise — within `tolerance` points, and never below the keyboard's top. The
 * first sample is t = +1 frame (the display link starts in the will-change-frame transaction): the frame the bug drew
 * the composer still at rest.
 */
- (void)assertRidesFromFrame:(NSUInteger)first rest:(CGFloat)rest tolerance:(CGFloat)tolerance context:(NSString *)context
{
  if (_keyboardView == nil) XCTSkip(@"%@: no keyboard host view found outside the test's window", context);
  XCTAssertGreaterThan(_samples.size(), (size_t)8, @"%@: too few frames sampled (%lu)", context, (unsigned long)_samples.size());
  NSUInteger moving = 0;
  CGFloat worst = 0;
  for (size_t index = first; index < _samples.size(); index++) {
    const AstryxRideSample &sample = _samples[index];
    CGFloat expected = MIN(sample.keyboardTop, rest);
    CGFloat error = sample.childBottom - expected;
    if (index > first && std::fabs(_samples[index].keyboardTop - _samples[index - 1].keyboardTop) > 0.5) moving++;
    if (std::fabs(error) > std::fabs(worst)) worst = error;
    XCTAssertEqualWithAccuracy(sample.childBottom, expected, tolerance, @"%@: frame %zu (t=+%.1f ms): children bottom %.1f, keyboard top %.1f (guide %.1f), rest %.1f", context, index, (sample.time - _samples[0].time) * 1000, sample.childBottom, sample.keyboardTop, sample.guideTop, rest);
    XCTAssertLessThanOrEqual(sample.childBottom, sample.keyboardTop + tolerance, @"%@: frame %zu: the keyboard covers the children (bottom %.1f below keyboard top %.1f)", context, index, sample.childBottom, sample.keyboardTop);
  }
  NSLog(@"[kbdock-ride] %@: %lu frames, %lu with the keyboard moving, worst error %.2f pt (keyboard view %@)", context, (unsigned long)_samples.size(), (unsigned long)moving, worst, NSStringFromClass(_keyboardView.class));
  for (const AstryxRideSample &sample : _samples) NSLog(@"[kbdock-ride] %@ t=+%.1f child=%.1f keyboard=%.1f guide=%.1f", context, (sample.time - _samples[0].time) * 1000, sample.childBottom, sample.keyboardTop, sample.guideTop);
  XCTAssertGreaterThan(moving, 4u, @"%@: the keyboard never moved in the sampled frames", context);
}

- (void)rideShowAndHideIn:(UIView *)host context:(NSString *)context
{
  AstryxKeyboardDockView *dock = [self dockIn:host];
  UITextField *field = [self fieldIn:host];
  [self spin:0.3];
  CGFloat rest = CGRectGetMaxY([_child convertRect:_child.bounds toView:nil]);
  __weak AstryxKeyboardDockView *weakDock = dock;
  __block CGFloat padded = 0;
  {
    // React Native's padding landing mid-show in one un-animated commit: the dock grows up by the keyboard's height
    // (its bottom padding), the child stays at the dock's top — so its laid-out bottom jumps up by that much.
    _onFrame = ^(NSUInteger frame) {
      AstryxKeyboardDockView *strongDock = weakDock;
      if (frame != 6 || strongDock == nil || padded > 0) return;
      CGFloat keyboard = CGRectGetMaxY(strongDock.frame) - CGRectGetMinY([self->_reference convertRect:self->_reference.bounds toView:strongDock.superview]);
      if (keyboard <= 0) return;
      padded = keyboard;
      CGRect frameNow = strongDock.frame;
      strongDock.frame = CGRectMake(frameNow.origin.x, frameNow.origin.y - keyboard, frameNow.size.width, frameNow.size.height + keyboard);
    };
  }
  [field becomeFirstResponder];
  [self waitForKeyboardDocked:YES];
  _onFrame = nil;
  [self assertRidesFromFrame:0 rest:rest tolerance:2 context:[context stringByAppendingString:@" show"]];
  XCTAssertGreaterThan(padded, 0, @"%@: the padding commit never ran", context);
  // Settled: on the keyboard, and once the padding is in the layout the carrier rests at offset 0.
  XCTAssertLessThanOrEqual(CGRectGetMaxY([_child convertRect:_child.bounds toView:nil]), CGRectGetMinY([_reference convertRect:_reference.bounds toView:nil]) + 1);
  XCTAssertEqualWithAccuracy(dock.carrierOffset, 0, 1, @"%@: the padding landed but the carrier did not come home", context);
  // The hide: the padding goes back at its start (one un-animated commit), the children ride the keyboard down to rest.
  {
    _onFrame = ^(NSUInteger frame) {
      AstryxKeyboardDockView *strongDock = weakDock;
      if (frame != 3 || strongDock == nil || padded <= 0) return;
      CGRect frameNow = strongDock.frame;
      strongDock.frame = CGRectMake(frameNow.origin.x, frameNow.origin.y + padded, frameNow.size.width, frameNow.size.height - padded);
      padded = 0;
    };
  }
  [field resignFirstResponder];
  [self waitForKeyboardDocked:NO];
  _onFrame = nil;
  [self assertRidesFromFrame:0 rest:rest tolerance:2 context:[context stringByAppendingString:@" hide"]];
  [self spin:0.5];
  if ([dock respondsToSelector:@selector(isRidingKeyboardForTesting)]) XCTAssertFalse([dock isRidingKeyboardForTesting], @"%@: the ride never ended", context);
  XCTAssertEqualWithAccuracy(CGRectGetMaxY([_child convertRect:_child.bounds toView:nil]), rest, 1, @"%@: the children did not come back to rest", context);
}

- (void)testTheChildrenRideTheKeyboardAtAScreensBottomThroughAPaddingCommit
{
  [self rideShowAndHideIn:_root.view context:@"screen"];
}

/**
 * A first show whose padding keeps space between the children and the keyboard (KeyboardAccessoryView's `keyboardGap`:
 * the padding is the keyboard's height plus the gap), on a dock that has never settled on a keyboard, so it has learned
 * no gap: the children arrive `gap` above the keyboard WITH it — on every frame once the keyboard has stopped they are
 * there — and are never covered on the way. Before: the ride went to the keyboard's top (gap 0) and the children stood
 * on it after the keyboard had settled, easing up by the gap a moment later (endRideAfter).
 */
- (void)testAFirstShowWithAKeyboardGapArrivesAtTheGapWithTheKeyboard
{
  static const CGFloat kExtraGap = 12;
  UIView *host = _root.view;
  AstryxKeyboardDockView *dock = [self dockIn:host];
  UITextField *field = [self fieldIn:host];
  [self spin:0.3];
  __weak AstryxKeyboardDockView *weakDock = dock;
  __block CGFloat padded = 0;
  _onFrame = ^(NSUInteger frame) {
    AstryxKeyboardDockView *strongDock = weakDock;
    if (frame != 4 || strongDock == nil || padded > 0) return;
    CGFloat keyboard = CGRectGetMaxY(strongDock.frame) - CGRectGetMinY([self->_reference convertRect:self->_reference.bounds toView:strongDock.superview]);
    if (keyboard <= 0) return;
    padded = keyboard + kExtraGap;
    CGRect frameNow = strongDock.frame;
    strongDock.frame = CGRectMake(frameNow.origin.x, frameNow.origin.y - padded, frameNow.size.width, frameNow.size.height + padded);
  };
  [field becomeFirstResponder];
  [self waitForKeyboardDocked:YES];
  _onFrame = nil;
  if (_keyboardView == nil) XCTSkip(@"no keyboard host view found outside the test's window");
  XCTAssertGreaterThan(padded, 0, @"the padding commit never ran");
  XCTAssertGreaterThan(_samples.size(), (size_t)8);
  if (_samples.size() < 8) return;
  CGFloat settledTop = _samples.back().keyboardTop;
  size_t stopped = _samples.size();
  for (size_t index = 0; index < _samples.size(); index++) {
    if (std::fabs(_samples[index].keyboardTop - settledTop) <= 0.5) {
      stopped = index;
      break;
    }
  }
  NSMutableString *trail = [NSMutableString string];
  for (size_t index = 0; index < _samples.size(); index++) [trail appendFormat:@"%s %.1f/%.1f", index == stopped ? " |" : "", _samples[index].childBottom, _samples[index].keyboardTop];
  NSLog(@"[kbdock-ride] first show with a %.0f pt gap: child/keyboard per frame%@ (| = the keyboard settled)", kExtraGap, trail);
  for (size_t index = 0; index < _samples.size(); index++) {
    XCTAssertLessThanOrEqual(_samples[index].childBottom, _samples[index].keyboardTop + 2, @"frame %zu: the keyboard covers the children (frames:%@)", index, trail);
  }
  XCTAssertLessThan(stopped, _samples.size(), @"the keyboard never settled in the sampled frames");
  // One frame of slack for the keyboard's last step; from then on the children are at the gap and stay there.
  for (size_t index = MIN(stopped + 1, _samples.size()); index < _samples.size(); index++) {
    XCTAssertEqualWithAccuracy(_samples[index].childBottom, settledTop - kExtraGap, 1.5, @"frame %zu, the keyboard settled: the children are %.1f pt above it, not the %.0f pt gap (frames:%@)", index, settledTop - _samples[index].childBottom, kExtraGap, trail);
  }
  [self spin:0.6];
  XCTAssertEqualWithAccuracy(CGRectGetMaxY([_child convertRect:_child.bounds toView:nil]), settledTop - kExtraGap, 1, @"settled: the children are not the gap above the keyboard");
  XCTAssertEqualWithAccuracy(dock.carrierOffset, 0, 1, @"settled: the carrier did not come home onto the layout");
}

- (void)testTheChildrenRideTheKeyboardInALargeDetentSheetThroughAPaddingCommit
{
  UIViewController *sheet = [UIViewController new];
  sheet.view.backgroundColor = UIColor.systemBackgroundColor;
  sheet.modalPresentationStyle = UIModalPresentationPageSheet;
  sheet.sheetPresentationController.detents = @[ UISheetPresentationControllerDetent.largeDetent ];
  XCTestExpectation *shown = [self expectationWithDescription:@"presentation"];
  [_root presentViewController:sheet animated:YES completion:^{
    [shown fulfill];
  }];
  [self waitForExpectations:@[ shown ] timeout:5];
  [self spin:0.4];
  [self rideShowAndHideIn:sheet.view context:@"large-detent sheet"];
}

@end
