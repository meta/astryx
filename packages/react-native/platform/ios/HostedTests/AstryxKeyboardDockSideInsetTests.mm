// Copyright (c) Meta Platforms, Inc. and affiliates.

// The keyboard dock's side-inset animation (AstryxKeyboardDock revision 4, `animatesSideInsets`; ChatLayout's
// restingDockInset): the commit that switches the composer's side inset (16 ↔ 28 pt in the App) lands in one frame in
// React's layout; the dock animates what that commit changed on the render server, with iOS 26.2 Messages' timing
// (captured: the width moves on the keyboard's own curve during a show, and on a critically damped
// ~0.3 s spring at an interactive dismissal's touch-up). Before: the width switched in ONE frame, after a drag-dismiss
// 2 frames after the composer had come to rest.
//
// Covered here: the pure rules (which padding change animates, the spring against Messages' measured curve, the timing
// evaluation); every changed layer animates additively from the old geometry to the new model, nothing jumps at the
// commit, and nothing is ever left offset — after a second commit mid-animation, a view unmounted (and reused) mid-
// animation, a relayout mid-animation (rotation), the dock leaving its window, or the prop turning off; Reduce Motion
// animates nothing; a commit inside a keyboard ride takes the ride's timeline, one after a release the touch-up spring.
//
// Hosted (a real window; a real software keyboard for the ride case, skipped when a hardware keyboard is connected).
// Simulator evidence only.
#import <XCTest/XCTest.h>

#include <cmath>

#import <AstryxPlatform/AstryxDockSideAnimator.h>
#import <AstryxPlatform/AstryxKeyboardDockView.h>
#import <React/RCTViewComponentView.h>

/** The dock's testing hooks (implemented beside the view, declared here rather than in its shipped header). */
@interface AstryxKeyboardDockView (AstryxSideTesting)
- (BOOL)isRidingKeyboardForTesting;
- (void)setReduceMotionForTesting:(nullable NSNumber *)reduceMotion;
- (void)setAnimatesSideInsetsForTesting:(BOOL)animates;
- (void)captureSideInsetsForTesting;
- (void)mountSideInsetsForTesting;
- (NSUInteger)sideAnimatedLayerCountForTesting;
- (void)beginReleaseTimelineForTesting;
- (nullable NSString *)lastSideTimingForTesting;
- (void)setTranscriptTouchDownForTesting:(nullable NSNumber *)down;
- (void)endTranscriptTouchForTesting;
- (BOOL)isHoldingSideInsetsForTesting;
- (void)setTranscriptNativeIDForTesting:(nullable NSString *)transcriptNativeID;
- (nullable UIScrollView *)adoptTranscriptForTesting;
@end

static NSString *const kSidePrefix = @"astryx.dockSide.";

/** A view's frame as drawn: every layer on the way to the window through its presentation layer. */
static CGRect AstryxSideDrawnFrame(UIView *view)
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

static CGRect AstryxSideModelFrame(UIView *view)
{
  return [view convertRect:view.bounds toView:nil];
}

static NSUInteger AstryxSideKeys(CALayer *layer)
{
  NSUInteger count = 0;
  for (NSString *key in layer.animationKeys) {
    if ([key hasPrefix:kSidePrefix]) count += 1;
  }
  return count;
}

static CGPathRef AstryxSideRoundedPath(CGSize size)
{
  CGFloat radius = MIN(size.width, size.height) / 2;
  return CGPathCreateWithRoundedRect(CGRectMake(0, 0, size.width, size.height), radius, radius, NULL);
}

@interface AstryxKeyboardDockSideInsetTests : XCTestCase
@end

@implementation AstryxKeyboardDockSideInsetTests {
  UIWindow *_window;
  UIViewController *_root;
  // The composer model: a column (the dock's child, padded by the side inset), a + button and a capsule with a
  // React Native-like box-shadow sublayer (shadow path + an even-odd shape mask) rebuilt on every commit.
  UIView *_column;
  UIView *_plus;
  UIView *_capsule;
  CALayer *_shadow;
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
  [self spin:0.2];
}

- (void)tearDown
{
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

/** One display frame after the current transaction is committed (presentation layers reflect the animations). */
- (void)nextFrame
{
  [CATransaction flush];
  [self spin:1.0 / 60];
}

/** Lays the composer out at side inset `side` (+ 40 pt wide, 12 pt to the capsule, capsule to the column's end). */
- (void)layOutComposerAtSide:(CGFloat)side width:(CGFloat)width
{
  // As a Fabric mount: no implicit animation of its own (React Native disables the layers' actions).
  [CATransaction begin];
  [CATransaction setDisableActions:YES];
  [UIView performWithoutAnimation:^{
    self->_column.frame = CGRectMake(side, 0, width - 2 * side, 56);
    self->_plus.frame = CGRectMake(0, 8, 40, 40);
    CGSize capsuleSize = CGSizeMake(width - 2 * side - 52, 40);
    self->_capsule.frame = CGRectMake(52, 8, capsuleSize.width, capsuleSize.height);
    self->_capsule.layer.cornerRadius = 20;
    // React Native rebuilds its box-shadow layers on every invalidation: a new layer at the new size.
    [self->_shadow removeFromSuperlayer];
    CALayer *shadow = [CALayer layer];
    shadow.frame = CGRectMake(0, 0, capsuleSize.width, capsuleSize.height);
    CGPathRef path = AstryxSideRoundedPath(capsuleSize);
    shadow.shadowPath = path;
    shadow.shadowOpacity = 0.2;
    CAShapeLayer *mask = [CAShapeLayer layer];
    mask.path = path;
    shadow.mask = mask;
    CGPathRelease(path);
    [self->_capsule.layer insertSublayer:shadow atIndex:0];
    self->_shadow = shadow;
  }];
  [CATransaction commit];
}

/** A dock across the window's bottom with the composer column as its child, at side inset 16. */
- (AstryxKeyboardDockView *)makeDock
{
  CGRect bounds = _root.view.bounds;
  CGFloat width = CGRectGetWidth(bounds);
  AstryxKeyboardDockView *dock = [[AstryxKeyboardDockView alloc] initWithFrame:CGRectMake(0, CGRectGetHeight(bounds) - 90, width, 90)];
  RCTViewComponentView *column = [[RCTViewComponentView alloc] initWithFrame:CGRectZero];
  _column = column;
  _plus = [[UIView alloc] initWithFrame:CGRectZero];
  _plus.backgroundColor = UIColor.systemGrayColor;
  _capsule = [[UIView alloc] initWithFrame:CGRectZero];
  _capsule.backgroundColor = UIColor.systemBackgroundColor;
  [_column addSubview:_plus];
  [_column addSubview:_capsule];
  [dock mountChildComponentView:column index:0];
  [_root.view addSubview:dock];
  [self layOutComposerAtSide:16 width:width];
  [dock layoutIfNeeded];
  [self spin:0.05];
  return dock;
}

/** A side-inset commit on the dock: capture (will-mount), relayout at `side`, mount (did-mount). */
- (void)commitSide:(CGFloat)side onDock:(AstryxKeyboardDockView *)dock
{
  [dock captureSideInsetsForTesting];
  [self layOutComposerAtSide:side width:CGRectGetWidth(_root.view.bounds)];
  [dock mountSideInsetsForTesting];
}

#pragma mark - Pure rules

- (void)testOnlyALeftOrRightInsetChangeAnimates
{
  XCTAssertTrue(AstryxDockSideInsetsChanged(16, 16, 28, 28));
  XCTAssertTrue(AstryxDockSideInsetsChanged(0, 0, 12, 0));
  XCTAssertFalse(AstryxDockSideInsetsChanged(16, 16, 16, 16));
  XCTAssertFalse(AstryxDockSideInsetsChanged(16, 16, 16.005, 16));
  XCTAssertFalse(AstryxDockSideInsetsChanged(NAN, 16, 28, 28));
  XCTAssertFalse(AstryxDockSideInsetsChanged(16, 16, INFINITY, 28));
}

/** The spring against Messages' 16 → 28 at touch-up (dark, fraction of the 12 pt per side by ms). */
- (void)testSpringFollowsMessagesTouchUpCurve
{
  CASpringAnimation *spring = AstryxDockSideSpring();
  XCTAssertEqualWithAccuracy(spring.damping, 2 * std::sqrt(spring.stiffness * spring.mass), 0.01, @"critically damped");
  const double measured[][2] = {{0.020, 0.058}, {0.042, 0.25}, {0.058, 0.39}, {0.075, 0.525}, {0.093, 0.64}, {0.143, 0.83}, {0.158, 0.89}, {0.193, 0.94}, {0.227, 0.975}};
  for (const auto &point : measured) {
    CGFloat progress = AstryxDockSideProgress(spring, point[0]);
    XCTAssertEqualWithAccuracy(progress, point[1], 0.06, @"at %.0f ms", point[0] * 1000);
  }
  XCTAssertGreaterThan(AstryxDockSideProgress(spring, spring.duration), 0.995);
  XCTAssertLessThan(spring.duration, 0.6);
}

- (void)testProgressOfACurveIsItsTimingFunction
{
  CABasicAnimation *basic = [CABasicAnimation animation];
  basic.duration = 0.4;
  basic.timingFunction = [CAMediaTimingFunction functionWithName:kCAMediaTimingFunctionEaseOut];
  XCTAssertEqualWithAccuracy(AstryxDockSideProgress(basic, 0), 0, 1e-9);
  XCTAssertEqualWithAccuracy(AstryxDockSideProgress(basic, -1), 0, 1e-9);
  XCTAssertEqualWithAccuracy(AstryxDockSideProgress(basic, 0.4), 1, 0.001);
  XCTAssertEqualWithAccuracy(AstryxDockSideProgress(basic, 9), 1, 0.001);
  CGFloat previous = 0;
  for (int i = 1; i <= 20; i++) {
    CGFloat progress = AstryxDockSideProgress(basic, 0.02 * i);
    XCTAssertGreaterThanOrEqual(progress, previous - 1e-6, @"monotonic");
    previous = progress;
  }
  XCTAssertGreaterThan(AstryxDockSideProgress(basic, 0.2), 0.5, @"ease-out is past half at half time");
  basic.timingFunction = nil;
  XCTAssertEqualWithAccuracy(AstryxDockSideProgress(basic, 0.1), 0.25, 0.001, @"linear without a timing function");
}

#pragma mark - The animation

/** The 16 → 28 switch: the model is the new layout at once, the drawn frames start at the old one and end at the new. */
- (void)testWidthSwitchAnimatesFromOldGeometryToTheModel
{
  AstryxKeyboardDockView *dock = [self makeDock];
  [dock setAnimatesSideInsetsForTesting:YES];
  [dock setReduceMotionForTesting:@NO];
  CGRect plusBefore = AstryxSideModelFrame(_plus);
  CGRect capsuleBefore = AstryxSideModelFrame(_capsule);
  [self commitSide:28 onDock:dock];
  CGRect plusAfter = AstryxSideModelFrame(_plus);
  CGRect capsuleAfter = AstryxSideModelFrame(_capsule);
  XCTAssertEqualWithAccuracy(CGRectGetMinX(plusAfter) - CGRectGetMinX(plusBefore), 12, 0.01, @"model moved at once");
  XCTAssertEqualWithAccuracy(CGRectGetWidth(capsuleBefore) - CGRectGetWidth(capsuleAfter), 24, 0.01);
  XCTAssertGreaterThanOrEqual([dock sideAnimatedLayerCountForTesting], (NSUInteger)3, @"column, capsule, shadow layer at least");
  XCTAssertGreaterThan(AstryxSideKeys(_shadow), (NSUInteger)0, @"the rebuilt box-shadow layer animates from the one it replaced");
  XCTAssertGreaterThan(AstryxSideKeys(_shadow.mask), (NSUInteger)0, @"its mask path too");
  for (NSString *key in _capsule.layer.animationKeys) {
    CAAnimation *animation = [_capsule.layer animationForKey:key];
    if ([key hasPrefix:kSidePrefix] && [((CAPropertyAnimation *)animation).keyPath isEqualToString:@"position"]) XCTAssertTrue(((CABasicAnimation *)animation).additive, @"positions are additive");
  }
  [self nextFrame];
  CGRect plusDrawn = AstryxSideDrawnFrame(_plus);
  XCTAssertLessThan(CGRectGetMinX(plusDrawn) - CGRectGetMinX(plusBefore), 6, @"no snap: the first frame is near the old place");
  NSMutableArray<NSNumber *> *xs = [NSMutableArray new];
  for (int i = 0; i < 40; i++) {
    [self spin:1.0 / 60];
    [xs addObject:@(CGRectGetMinX(AstryxSideDrawnFrame(_plus)))];
  }
  for (NSUInteger i = 1; i < xs.count; i++) XCTAssertGreaterThanOrEqual(xs[i].doubleValue, xs[i - 1].doubleValue - 0.05, @"monotonic (critically damped)");
  [self spin:0.3];
  XCTAssertEqual([dock sideAnimatedLayerCountForTesting], (NSUInteger)0, @"all done");
  XCTAssertEqualWithAccuracy(CGRectGetMinX(AstryxSideDrawnFrame(_plus)), CGRectGetMinX(plusAfter), 0.01, @"nothing left offset");
  XCTAssertEqualWithAccuracy(CGRectGetWidth(AstryxSideDrawnFrame(_capsule)), CGRectGetWidth(capsuleAfter), 0.01);
}

- (void)testReduceMotionAnimatesNothing
{
  AstryxKeyboardDockView *dock = [self makeDock];
  [dock setAnimatesSideInsetsForTesting:YES];
  [dock setReduceMotionForTesting:@YES];
  [self commitSide:28 onDock:dock];
  XCTAssertEqual([dock sideAnimatedLayerCountForTesting], (NSUInteger)0);
  XCTAssertEqual(AstryxSideKeys(_capsule.layer), (NSUInteger)0);
  [self nextFrame];
  XCTAssertEqualWithAccuracy(CGRectGetMinX(AstryxSideDrawnFrame(_plus)), CGRectGetMinX(AstryxSideModelFrame(_plus)), 0.01, @"the commit's one frame, as without the prop");
}

- (void)testWithoutThePropNothingIsCapturedOrAnimated
{
  AstryxKeyboardDockView *dock = [self makeDock];
  [dock setReduceMotionForTesting:@NO];
  [self commitSide:28 onDock:dock];
  XCTAssertEqual([dock sideAnimatedLayerCountForTesting], (NSUInteger)0);
  XCTAssertEqual(AstryxSideKeys(_capsule.layer), (NSUInteger)0);
}

/** A second commit mid-animation (back to 16) composes: no jump at it, and the end is the latest model. */
- (void)testCommitMidAnimationComposesAndSettlesOnTheModel
{
  AstryxKeyboardDockView *dock = [self makeDock];
  [dock setAnimatesSideInsetsForTesting:YES];
  [dock setReduceMotionForTesting:@NO];
  [self commitSide:28 onDock:dock];
  [self nextFrame];
  [self spin:0.06];
  CGFloat drawnBefore = CGRectGetMinX(AstryxSideDrawnFrame(_plus));
  [self commitSide:16 onDock:dock];
  [self nextFrame];
  CGFloat drawnAfter = CGRectGetMinX(AstryxSideDrawnFrame(_plus));
  XCTAssertLessThan(std::fabs(drawnAfter - drawnBefore), 3, @"no jump at the second commit");
  [self spin:0.8];
  XCTAssertEqual([dock sideAnimatedLayerCountForTesting], (NSUInteger)0);
  XCTAssertEqualWithAccuracy(CGRectGetMinX(AstryxSideDrawnFrame(_plus)), CGRectGetMinX(AstryxSideModelFrame(_plus)), 0.01);
  XCTAssertEqualWithAccuracy(CGRectGetWidth(AstryxSideDrawnFrame(_capsule)), CGRectGetWidth(AstryxSideModelFrame(_capsule)), 0.01);
}

/** A view unmounted while it animates (React Native may recycle it elsewhere) keeps no animation of ours. */
- (void)testViewUnmountedMidAnimationIsSwept
{
  AstryxKeyboardDockView *dock = [self makeDock];
  [dock setAnimatesSideInsetsForTesting:YES];
  [dock setReduceMotionForTesting:@NO];
  [self commitSide:28 onDock:dock];
  XCTAssertGreaterThan(AstryxSideKeys(_capsule.layer), (NSUInteger)0);
  UIView *capsule = _capsule;
  [capsule removeFromSuperview];
  [dock mountSideInsetsForTesting];  // the unmount's own commit: did-mount sweeps
  XCTAssertEqual(AstryxSideKeys(capsule.layer), (NSUInteger)0, @"swept");
  XCTAssertEqual(AstryxSideKeys(capsule.layer.sublayers.firstObject), (NSUInteger)0, @"its sublayers too");
  // Reused elsewhere: drawn exactly at its model.
  [_root.view addSubview:capsule];
  capsule.frame = CGRectMake(10, 100, 200, 40);
  [self nextFrame];
  XCTAssertTrue(CGRectEqualToRect(AstryxSideDrawnFrame(capsule), AstryxSideModelFrame(capsule)));
}

/** A relayout mid-animation with no capture (a rotation, a window resize): the animations end on the new model. */
- (void)testRelayoutMidAnimationSettlesOnTheModel
{
  AstryxKeyboardDockView *dock = [self makeDock];
  [dock setAnimatesSideInsetsForTesting:YES];
  [dock setReduceMotionForTesting:@NO];
  [self commitSide:28 onDock:dock];
  [self nextFrame];
  [self spin:0.05];
  [self layOutComposerAtSide:28 width:CGRectGetWidth(_root.view.bounds) - 60];
  [dock mountSideInsetsForTesting];
  [self spin:0.8];
  XCTAssertEqual([dock sideAnimatedLayerCountForTesting], (NSUInteger)0);
  XCTAssertEqualWithAccuracy(CGRectGetMinX(AstryxSideDrawnFrame(_capsule)), CGRectGetMinX(AstryxSideModelFrame(_capsule)), 0.01);
  XCTAssertEqualWithAccuracy(CGRectGetWidth(AstryxSideDrawnFrame(_capsule)), CGRectGetWidth(AstryxSideModelFrame(_capsule)), 0.01);
}

- (void)testLeavingTheWindowOrTurningThePropOffLandsEverything
{
  AstryxKeyboardDockView *dock = [self makeDock];
  [dock setAnimatesSideInsetsForTesting:YES];
  [dock setReduceMotionForTesting:@NO];
  [self commitSide:28 onDock:dock];
  XCTAssertGreaterThan([dock sideAnimatedLayerCountForTesting], (NSUInteger)0);
  [dock setAnimatesSideInsetsForTesting:NO];
  XCTAssertEqual([dock sideAnimatedLayerCountForTesting], (NSUInteger)0, @"prop off: landed");
  XCTAssertEqual(AstryxSideKeys(_capsule.layer), (NSUInteger)0);
  [dock setAnimatesSideInsetsForTesting:YES];
  [self commitSide:16 onDock:dock];
  XCTAssertGreaterThan(AstryxSideKeys(_capsule.layer), (NSUInteger)0);
  [dock removeFromSuperview];
  XCTAssertEqual(AstryxSideKeys(_capsule.layer), (NSUInteger)0, @"off-window: landed");
}

/** A commit right after a release runs Messages' touch-up spring from the commit (its curve, frame for frame). */
- (void)testCommitAfterAReleaseRunsTheSpringFromTheCommit
{
  AstryxKeyboardDockView *dock = [self makeDock];
  [dock setAnimatesSideInsetsForTesting:YES];
  [dock setReduceMotionForTesting:@NO];
  CGFloat before = CGRectGetMinX(AstryxSideModelFrame(_plus));
  [dock beginReleaseTimelineForTesting];
  [self spin:0.04];  // the padding commit lands ~2 frames after the touch-up
  [self commitSide:28 onDock:dock];
  XCTAssertEqualObjects([dock lastSideTimingForTesting], @"release");
  [self nextFrame];
  XCTAssertLessThan(CGRectGetMinX(AstryxSideDrawnFrame(_plus)) - before, 4, @"the spring starts at the commit");
  [self spin:0.6];
  XCTAssertEqual([dock sideAnimatedLayerCountForTesting], (NSUInteger)0);
  XCTAssertEqualWithAccuracy(CGRectGetMinX(AstryxSideDrawnFrame(_plus)), before + 12, 0.01);
}

/**
 * The keyboard leaves during an interactive dismissal while the finger still holds the transcript (captured: the
 * width changed ~45 ms after the composer came to rest, 220–400 ms before the touch-up; Messages keeps 16 until the
 * touch-up): the commit's old geometry stays drawn until the touch-up, then the spring runs from it.
 */
- (void)testCommitWhileTheTranscriptIsHeldWaitsForTheTouchUp
{
  AstryxKeyboardDockView *dock = [self makeDock];
  [dock setAnimatesSideInsetsForTesting:YES];
  [dock setReduceMotionForTesting:@NO];
  [dock setTranscriptTouchDownForTesting:@YES];
  CGFloat before = CGRectGetMinX(AstryxSideModelFrame(_plus));
  CGFloat capsuleBefore = CGRectGetWidth(AstryxSideModelFrame(_capsule));
  [self commitSide:28 onDock:dock];
  XCTAssertEqualObjects([dock lastSideTimingForTesting], @"held");
  XCTAssertTrue([dock isHoldingSideInsetsForTesting]);
  XCTAssertEqualWithAccuracy(CGRectGetMinX(AstryxSideModelFrame(_plus)), before + 12, 0.01, @"the model is the new layout at once");
  [self nextFrame];
  [self spin:0.4];
  XCTAssertEqualWithAccuracy(CGRectGetMinX(AstryxSideDrawnFrame(_plus)), before, 0.05, @"held at the keyboard-up place while the finger is down");
  XCTAssertEqualWithAccuracy(CGRectGetWidth(AstryxSideDrawnFrame(_capsule)), capsuleBefore, 0.05);
  [dock endTranscriptTouchForTesting];
  XCTAssertEqualObjects([dock lastSideTimingForTesting], @"touch-up");
  XCTAssertFalse([dock isHoldingSideInsetsForTesting]);
  [self nextFrame];
  CGFloat first = CGRectGetMinX(AstryxSideDrawnFrame(_plus));
  XCTAssertLessThan(first - before, 6, @"the spring starts at the touch-up, no jump");
  [self spin:0.8];
  XCTAssertEqual([dock sideAnimatedLayerCountForTesting], (NSUInteger)0);
  XCTAssertEqualWithAccuracy(CGRectGetMinX(AstryxSideDrawnFrame(_plus)), before + 12, 0.01, @"nothing left offset");
  XCTAssertEqualWithAccuracy(CGRectGetWidth(AstryxSideDrawnFrame(_capsule)), capsuleBefore - 24, 0.01);
}

/**
 * The finger counter sits on the transcript only while side insets animate, and takes nothing from anyone: it never
 * cancels or delays touches and never prevents another recognizer (the list's pan, React Native's touch handler).
 */
- (void)testFingerCounterIsPassiveAndOnlyOnTheTranscriptWhileAnimating
{
  RCTViewComponentView *named = [[RCTViewComponentView alloc] initWithFrame:CGRectMake(0, 0, 390, 600)];
  named.nativeId = @"transcript";
  UIScrollView *list = [[UIScrollView alloc] initWithFrame:named.bounds];
  [named addSubview:list];
  [_root.view addSubview:named];
  AstryxKeyboardDockView *dock = [self makeDock];
  [dock setTranscriptNativeIDForTesting:@"transcript"];
  XCTAssertEqual([dock adoptTranscriptForTesting], list);
  Class watcherClass = NSClassFromString(@"AstryxDockTouchWatcher");
  XCTAssertNotNil(watcherClass);
  UIGestureRecognizer * (^watcher)(void) = ^UIGestureRecognizer * {
    for (UIGestureRecognizer *recognizer in list.gestureRecognizers) {
      if ([recognizer isKindOfClass:watcherClass]) return recognizer;
    }
    return nil;
  };
  [dock setNeedsLayout];
  [dock layoutIfNeeded];
  XCTAssertNil(watcher(), @"no counter without the prop");
  [dock setAnimatesSideInsetsForTesting:YES];
  UIGestureRecognizer *counter = watcher();
  XCTAssertNotNil(counter);
  XCTAssertFalse(counter.cancelsTouchesInView);
  XCTAssertFalse(counter.delaysTouchesBegan);
  XCTAssertFalse(counter.delaysTouchesEnded);
  XCTAssertFalse([counter canPreventGestureRecognizer:list.panGestureRecognizer]);
  XCTAssertFalse([counter canBePreventedByGestureRecognizer:list.panGestureRecognizer]);
  [dock setNeedsLayout];
  [dock layoutIfNeeded];
  NSUInteger counters = 0;
  for (UIGestureRecognizer *recognizer in list.gestureRecognizers) counters += [recognizer isKindOfClass:watcherClass] ? 1 : 0;
  XCTAssertEqual(counters, (NSUInteger)1, @"added once");
  [dock setAnimatesSideInsetsForTesting:NO];
  XCTAssertNil(watcher(), @"prop off: taken off the transcript");
}

/** A hold whose layer is unmounted meanwhile is swept; the touch-up releases nothing onto it. */
- (void)testHeldViewUnmountedIsSweptAndNotReleased
{
  AstryxKeyboardDockView *dock = [self makeDock];
  [dock setAnimatesSideInsetsForTesting:YES];
  [dock setReduceMotionForTesting:@NO];
  [dock setTranscriptTouchDownForTesting:@YES];
  [self commitSide:28 onDock:dock];
  UIView *capsule = _capsule;
  [capsule removeFromSuperview];
  [dock mountSideInsetsForTesting];
  XCTAssertEqual(AstryxSideKeys(capsule.layer), (NSUInteger)0, @"swept");
  [dock endTranscriptTouchForTesting];
  XCTAssertEqual(AstryxSideKeys(capsule.layer), (NSUInteger)0, @"the release adds nothing to it");
  [self spin:0.8];
  XCTAssertEqual([dock sideAnimatedLayerCountForTesting], (NSUInteger)0);
}

/** A stale release (the commit long after it) is a plain spring from the commit. */
- (void)testCommitLongAfterAReleaseIsASpringFromTheCommit
{
  AstryxKeyboardDockView *dock = [self makeDock];
  [dock setAnimatesSideInsetsForTesting:YES];
  [dock setReduceMotionForTesting:@NO];
  [dock beginReleaseTimelineForTesting];
  [self spin:0.3];
  [self commitSide:28 onDock:dock];
  XCTAssertEqualObjects([dock lastSideTimingForTesting], @"spring");
}

/** A commit during a keyboard show the dock rides takes the ride's own timeline (UIKit's curve, from the ride's start). */
- (void)testCommitDuringAKeyboardRideTakesTheKeyboardTimeline
{
  AstryxKeyboardDockView *dock = [self makeDock];
  [dock setAnimatesSideInsetsForTesting:YES];
  [dock setReduceMotionForTesting:@NO];
  UITextField *field = [[UITextField alloc] initWithFrame:CGRectMake(16, 60, 200, 40)];
  [_root.view addSubview:field];
  [field becomeFirstResponder];
  // The ride starts in the keyboard's will-change-frame; the padding commit lands a frame or two later.
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:1.0];
  while (![dock isRidingKeyboardForTesting] && deadline.timeIntervalSinceNow > 0) [self spin:0.005];
  if (![dock isRidingKeyboardForTesting]) XCTSkip(@"no software keyboard came up (hardware keyboard connected on this simulator)");
  [self spin:0.03];
  CGFloat before = CGRectGetMinX(AstryxSideModelFrame(_plus));
  [self commitSide:28 onDock:dock];
  XCTAssertEqualObjects([dock lastSideTimingForTesting], @"keyboard");
  [self nextFrame];
  CGFloat first = CGRectGetMinX(AstryxSideDrawnFrame(_plus));
  XCTAssertLessThan(first - before, 6, @"no jump at the commit");
  [self spin:0.8];
  XCTAssertEqual([dock sideAnimatedLayerCountForTesting], (NSUInteger)0);
  XCTAssertEqualWithAccuracy(CGRectGetMinX(AstryxSideDrawnFrame(_plus)), before + 12, 0.01, @"nothing left offset after the ride");
}

/** A layer with drawn contents (a text run's bitmap) is never stretched: its size lands, its origin slides. */
- (void)testDrawnContentsAreNotStretched
{
  CALayer *root = [CALayer layer];
  root.frame = CGRectMake(0, 0, 400, 100);
  CALayer *text = [CALayer layer];
  text.frame = CGRectMake(60, 10, 200, 20);
  UIGraphicsImageRenderer *renderer = [[UIGraphicsImageRenderer alloc] initWithSize:CGSizeMake(4, 4)];
  text.contents = (__bridge id)[renderer imageWithActions:^(UIGraphicsImageRendererContext *context) { [UIColor.blackColor setFill]; UIRectFill(CGRectMake(0, 0, 4, 4)); }].CGImage;
  [root addSublayer:text];
  AstryxDockSideAnimator *animator = [AstryxDockSideAnimator new];
  [animator captureLayersUnder:root];
  [CATransaction begin];
  [CATransaction setDisableActions:YES];
  text.frame = CGRectMake(72, 10, 176, 20);
  [CATransaction commit];
  NSUInteger count = [animator animateLayersUnder:root timing:AstryxDockSideSpring() reduceMotion:NO];
  XCTAssertEqual(count, (NSUInteger)1);
  BOOL sawBounds = NO, sawPosition = NO;
  for (NSString *key in text.animationKeys) {
    NSString *keyPath = ((CAPropertyAnimation *)[text animationForKey:key]).keyPath;
    if ([keyPath isEqualToString:@"bounds"]) sawBounds = YES;
    if ([keyPath isEqualToString:@"position"]) {
      sawPosition = YES;
      CGPoint from = [((CABasicAnimation *)[text animationForKey:key]).fromValue CGPointValue];
      XCTAssertEqualWithAccuracy(from.x, -12, 0.01, @"the old left edge slides to the new one");
    }
  }
  XCTAssertFalse(sawBounds);
  XCTAssertTrue(sawPosition);
  [animator removeAllAnimations];
  XCTAssertEqual(animator.animatedLayerCount, (NSUInteger)0);
}

@end
