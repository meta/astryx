// Copyright (c) Meta Platforms, Inc. and affiliates.

// The keyboard dock when an interactive drag is released: the children go where UIKit puts the keyboard layout guide, on
// its timing — at once when the guide lands at once — never on the will-change-frame notification's duration.
//
// The bug (iOS 26.2, per-frame captures): a release rode the notification's 0.38 s curve. UIKit's
// release motion is its own: a composer laid out on the keyboard layout guide (UIKit reference app, same gesture) lands
// in the release's first frame both ways, the keyboard settles back in ~0.14 s or leaves within ~0.06 s. So on a
// return the keyboard covered the composer for 5–12 frames (up to 53 pt), and after a dismissal the composer floated
// over an empty band for 4–13 frames.
//
// A real software keyboard comes up and settles (React Native's padding in); then the carrier is placed where a drag leaves
// it and the release's will-change-frame and did-change-frame are posted by the test with UIKit's 0.38 s, the keyboard
// layout guide moving with no animation of its own — the iOS 26.2 case. On a return the first display frame after the
// release is where the children must already be.
//
// A dismissal: UIKit keeps the keyboard on the screen after the release until it has resigned the text input (~30 ms of
// main-thread work, traced) and takes it away only with the hide's own notifications (a second will-change-frame,
// then did-change-frame). Landing the children at the release put the composer under a keyboard still drawn for 2–3
// frames (the composer vanished, then reappeared at its rest). They stay on the keyboard's drawn top until
// those notifications and land in one frame after them — never in between, never before.
//
// Hosted (a real window and display link). Simulator evidence only.
#import <XCTest/XCTest.h>

#include <cmath>
#include <vector>

#import <AstryxPlatform/AstryxDisplayLinkPolicy.h>
#import <AstryxPlatform/AstryxKeyboardDockView.h>
#import <React/RCTViewComponentView.h>

/** The dock's testing hooks (implemented beside the view, declared here rather than in its shipped header). */
@interface AstryxKeyboardDockView (AstryxTesting)
- (BOOL)isRidingKeyboardForTesting;
- (void)setDragOffsetForTesting:(CGFloat)offset;
@end

static const CGFloat kDockHeight = 72;
static const CGFloat kKeyboardHeight = 336; // the posted frames' height (only the top matters to the dock)
static const CGFloat kGap = 8;
static const CGFloat kDragged = 111;

/** A frame of a layer tree as drawn: every layer on the way to the window through its presentation layer. */
static CGRect AstryxReleaseDrawnFrameInWindow(UIView *view)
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

@interface AstryxKeyboardDockReleaseTests : XCTestCase
@end

@implementation AstryxKeyboardDockReleaseTests {
  UIWindow *_window;
  UIViewController *_root;
  CADisplayLink *_link;
  std::vector<CGFloat> _samples;
  UIView *_child;
  BOOL _realKeyboardDocked;
  CGFloat _realKeyboardTop;
  BOOL _posting;
  size_t _samplesAtDeparture;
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
  [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(keyboardDidChange:) name:UIKeyboardDidChangeFrameNotification object:nil];
  [self spin:0.2];
}

- (void)keyboardDidChange:(NSNotification *)notification
{
  if (_posting) return;
  CGRect end = [notification.userInfo[UIKeyboardFrameEndUserInfoKey] CGRectValue];
  _realKeyboardDocked = AstryxKeyboardDockIsDocked(end, CGRectGetHeight(UIScreen.mainScreen.bounds));
  _realKeyboardTop = CGRectGetMinY([_window convertRect:end fromWindow:nil]);
}

- (void)tearDown
{
  [_link invalidate];
  _link = nil;
  [NSNotificationCenter.defaultCenter removeObserver:self];
  [_window endEditing:YES];
  [self spin:0.6];
  _window.hidden = YES;
  _window = nil;
  [super tearDown];
}

- (void)spin:(NSTimeInterval)seconds
{
  [NSRunLoop.mainRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:seconds]];
}

- (void)tick:(CADisplayLink *)link
{
  _samples.push_back(CGRectGetMaxY(AstryxReleaseDrawnFrameInWindow(_child)));
}

/** A keyboard notification as UIKit posts it: the end frame in screen points, the keyboard's duration and curve. */
- (void)post:(NSNotificationName)name keyboardTop:(CGFloat)top duration:(NSTimeInterval)duration
{
  CGRect screen = UIScreen.mainScreen.bounds;
  CGRect end = [_window convertRect:CGRectMake(0, top, CGRectGetWidth(screen), kKeyboardHeight) toWindow:nil];
  _posting = YES;
  [NSNotificationCenter.defaultCenter postNotificationName:name
                                                    object:nil
                                                  userInfo:@{
                                                    UIKeyboardFrameEndUserInfoKey : [NSValue valueWithCGRect:end],
                                                    UIKeyboardAnimationDurationUserInfoKey : @(duration),
                                                    UIKeyboardAnimationCurveUserInfoKey : @7,
                                                  }];
  _posting = NO;
}

/**
 * A dock resting at the window's bottom, then a real docked keyboard settled with React Native's padding in (the child
 * `kGap` above it): the state an interactive drag starts from.
 */
- (AstryxKeyboardDockView *)settledDockWithKeyboardTop:(CGFloat *)keyboardTopOut
{
  CGRect bounds = _root.view.bounds;
  CGFloat height = CGRectGetHeight(bounds);
  AstryxKeyboardDockView *dock = [[AstryxKeyboardDockView alloc] initWithFrame:CGRectMake(0, height - kDockHeight, CGRectGetWidth(bounds), kDockHeight)];
  RCTViewComponentView *child = [[RCTViewComponentView alloc] initWithFrame:CGRectMake(0, 0, CGRectGetWidth(bounds), kDockHeight)];
  [dock mountChildComponentView:child index:0];
  [_root.view addSubview:dock];
  _child = child;
  UITextField *field = [[UITextField alloc] initWithFrame:CGRectMake(16, 60, 200, 40)];
  [_root.view addSubview:field];
  [_root.view layoutIfNeeded];
  [self spin:0.2];
  [field becomeFirstResponder];
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:5];
  while (!_realKeyboardDocked && deadline.timeIntervalSinceNow > 0) [self spin:0.05];
  if (!_realKeyboardDocked) XCTSkip(@"no software keyboard came up (hardware keyboard connected on this simulator)");
  CGFloat keyboardTop = _realKeyboardTop;
  // React Native's padding: the dock grows up so the child sits kGap above the keyboard.
  CGFloat top = [_root.view convertPoint:CGPointMake(0, keyboardTop - kGap - kDockHeight) fromView:nil].y;
  dock.frame = CGRectMake(0, top, CGRectGetWidth(bounds), height - top);
  [self spin:0.8];
  CGFloat settled = CGRectGetMaxY([child convertRect:child.bounds toView:nil]);
  XCTAssertEqualWithAccuracy(settled, keyboardTop - kGap, 1, @"settled: the child sits kGap above the keyboard");
  XCTAssertEqualWithAccuracy(dock.carrierOffset, 0, 1);
  *keyboardTopOut = keyboardTop;
  return dock;
}

- (void)releaseDock:(AstryxKeyboardDockView *)dock toKeyboardTop:(CGFloat)top
{
  [self releaseDock:dock toKeyboardTop:top secondWill:NO];
}

/**
 * The release as UIKit posts it: will-change-frame at the release, then — 50 ms later, after a dismissal's text input
 * resign — the hide's own will-change-frame (`secondWill`) and did-change-frame. `_samplesAtDeparture` is the count of
 * frames sampled before those.
 */
- (void)releaseDock:(AstryxKeyboardDockView *)dock toKeyboardTop:(CGFloat)top secondWill:(BOOL)secondWill
{
  [dock setDragOffsetForTesting:kDragged];
  _samples.clear();
  _link = [CADisplayLink displayLinkWithTarget:self selector:@selector(tick:)];
  AstryxDisplayLinkApplyPolicy(_link, AstryxDisplayLinkPhaseAnimating);
  [_link addToRunLoop:NSRunLoop.mainRunLoop forMode:NSRunLoopCommonModes];
  // The release's will-change-frame: UIKit's notification says 0.38 s (iOS 26.2), whatever the release really does.
  [self post:UIKeyboardWillChangeFrameNotification keyboardTop:top duration:0.3833];
  [self spin:0.05];
  _samplesAtDeparture = _samples.size();
  if (secondWill) [self post:UIKeyboardWillChangeFrameNotification keyboardTop:top duration:0.3833];
  [self post:UIKeyboardDidChangeFrameNotification keyboardTop:top duration:0.3833];
  [self spin:0.5];
  [_link invalidate];
  _link = nil;
}

- (void)testAReleaseThatBringsTheKeyboardBackPutsTheChildrenOnItInTheFirstFrame
{
  CGFloat keyboardTop = 0;
  AstryxKeyboardDockView *dock = [self settledDockWithKeyboardTop:&keyboardTop];
  [self releaseDock:dock toKeyboardTop:keyboardTop];
  XCTAssertGreaterThan(_samples.size(), (size_t)5);
  if (_samples.empty()) return;
  NSMutableString *trail = [NSMutableString string];
  for (size_t index = 0; index < MIN(_samples.size(), (size_t)12); index++) [trail appendFormat:@" %.1f", _samples[index]];
  NSLog(@"[kbdock-release] return: child bottom per frame%@ (keyboard place %.1f)", trail, keyboardTop - kGap);
  XCTAssertEqualWithAccuracy(_samples.front(), keyboardTop - kGap, 1, @"return: first frame after the release, the child is %.1f pt from its keyboard place (frames:%@)", _samples.front() - (keyboardTop - kGap), trail);
  for (CGFloat bottom : _samples) XCTAssertEqualWithAccuracy(bottom, keyboardTop - kGap, 1, @"return: the child left its keyboard place (frames:%@)", trail);
  XCTAssertFalse([dock isRidingKeyboardForTesting], @"return: the release never ended");
}

/**
 * A dismissing release, the keyboard leaving with the hide's notifications 50 ms later (`secondWill`: the hide's own
 * will-change-frame before did-change-frame, as iOS 26.2 posts them; else did-change-frame alone): the child stays where
 * the drag left it (on the keyboard's drawn top) on every frame before them, and is at its rest from the first or second
 * frame after them (the frame they are committed in), with nothing in between; the padding's commit a moment later moves
 * nothing.
 */
- (void)assertDismissingReleaseLandsWithTheKeyboard:(BOOL)secondWill
{
  CGFloat keyboardTop = 0;
  AstryxKeyboardDockView *dock = [self settledDockWithKeyboardTop:&keyboardTop];
  CGFloat rest = CGRectGetHeight(_window.bounds);
  CGFloat held = keyboardTop - kGap + kDragged;
  // The padding goes in one commit a few frames after the release (React Native's settled report): the child stays put.
  __block BOOL padded = YES;
  __weak AstryxKeyboardDockView *weakDock = dock;
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(0.12 * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
    AstryxKeyboardDockView *strongDock = weakDock;
    if (strongDock == nil) return;
    CGFloat height = CGRectGetHeight(strongDock.superview.bounds);
    strongDock.frame = CGRectMake(0, height - kDockHeight, CGRectGetWidth(strongDock.frame), kDockHeight);
    padded = NO;
  });
  [self releaseDock:dock toKeyboardTop:CGRectGetHeight(UIScreen.mainScreen.bounds) secondWill:secondWill];
  XCTAssertFalse(padded, @"the padding commit never ran");
  XCTAssertGreaterThan(_samples.size(), (size_t)8);
  XCTAssertGreaterThan(_samplesAtDeparture, (size_t)1, @"no frame was sampled between the release and the keyboard's departure");
  if (_samples.size() <= _samplesAtDeparture + 2) return;
  NSMutableString *trail = [NSMutableString string];
  for (size_t index = 0; index < MIN(_samples.size(), (size_t)14); index++) [trail appendFormat:@"%s %.1f", index == _samplesAtDeparture ? " |" : "", _samples[index]];
  NSLog(@"[kbdock-release] dismiss%@: child bottom per frame%@ (held %.1f, rest %.1f; | = the keyboard leaves)", secondWill ? @" (second will)" : @"", trail, held, rest);
  for (size_t index = 0; index < _samplesAtDeparture; index++) {
    XCTAssertEqualWithAccuracy(_samples[index], held, 1, @"dismiss: frame %zu, before the keyboard left, the child is %.1f pt off the keyboard's drawn top (frames:%@)", index, _samples[index] - held, trail);
  }
  // The frame sampled right after the notifications may still be the one before their commit.
  size_t landed = std::fabs(_samples[_samplesAtDeparture] - rest) <= 1 ? _samplesAtDeparture : _samplesAtDeparture + 1;
  if (landed != _samplesAtDeparture) XCTAssertEqualWithAccuracy(_samples[_samplesAtDeparture], held, 1, @"dismiss: the child moved part of the way (frames:%@)", trail);
  for (size_t index = landed; index < _samples.size(); index++) {
    XCTAssertEqualWithAccuracy(_samples[index], rest, 1, @"dismiss: frame %zu, after the keyboard left, the child is %.1f pt from its rest (frames:%@)", index, rest - _samples[index], trail);
  }
  [self spin:0.5];
  XCTAssertFalse([dock isRidingKeyboardForTesting], @"dismiss: the release never ended");
  XCTAssertEqualWithAccuracy(dock.carrierOffset, 0, 1, @"dismiss: the padding went but the carrier did not come home");
}

- (void)testADismissingReleaseHoldsTheChildrenOnTheKeyboardUntilItLeaves
{
  [self assertDismissingReleaseLandsWithTheKeyboard:NO];
}

- (void)testADismissingReleaseLandsOnTheHidesOwnWillChangeFrame
{
  [self assertDismissingReleaseLandsWithTheKeyboard:YES];
}

@end
