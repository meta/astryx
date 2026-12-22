// Copyright (c) Meta Platforms, Inc. and affiliates.

// The keyboard dock in a sheet (the Social comments composer's form sheet) while the sheet itself is dragged down with
// the keyboard up — the start of a drag-close: the children stay on the keyboard's top whether the
// keyboard stays or follows the finger down, and come back to the sheet's layout when the sheet comes back.
//
// What UIKit does (iOS 26.2, ASTRYX_KEYBOARD_DOCK_TRACE of 24 Social comments drag-closes): the sheet's
// drag carries the dock down while UIKit keeps the keyboard layout guide solved in window space — its window top stays on
// the keyboard (539) as the dock drifts up to ~215 pt, then follows the keyboard once the finger reaches it and drags it
// along (the keyboard 271 pt down at a 470 pt drift). The bugs: one build read the guide's moves as a drag on top of the
// drift (the composer under the keyboard at twice the sheet's speed); a later one subtracted the drift from the guide's window
// top as well, so once the keyboard followed the finger the composer stayed at the keyboard's settled top, rose over the
// sheet's content and was clipped by the sheet's top edge with the keyboard still up (7–12 frames at the lift).
//
// The keyboard layout guide is stood in for by a view in the window's root (the dock's tracker pinned to its top through
// the dock's testing hook), moved in window space as UIKit moves the guide; the sheet by a container moved down by its
// frame, as UIKit moves a sheet's container; one layout pass per step, as UIKit lays the dock out each frame of the
// drag. The children's bottom is read from the model right after that pass — what the step's commit draws.
//
// Hosted (a real window). Simulator evidence only.
#import <XCTest/XCTest.h>

#include <cmath>

#import <AstryxPlatform/AstryxKeyboardDockView.h>
#import <React/RCTViewComponentView.h>

/** The dock's testing hooks (implemented beside the view, declared here rather than in its shipped header). */
@interface AstryxKeyboardDockView (AstryxTesting)
- (void)markSettledTopFromGuideForTesting:(CGFloat)top;
- (void)pinTrackerToAnchorForTesting:(NSLayoutYAxisAnchor *)anchor;
@end

static const CGFloat kDockHeight = 72;
static const CGFloat kKeyboardHeight = 336;

@interface AstryxKeyboardDockSheetDragTests : XCTestCase
@end

@implementation AstryxKeyboardDockSheetDragTests {
  UIWindow *_window;
  UIViewController *_root;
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
  _window.hidden = YES;
  _window = nil;
  [super tearDown];
}

- (void)spin:(NSTimeInterval)seconds
{
  [NSRunLoop.mainRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:seconds]];
}

static CGFloat AstryxSheetDragBottomInWindow(UIView *view)
{
  return CGRectGetMaxY([view convertRect:view.bounds toView:nil]);
}

/**
 * The scene: a sheet stand-in (a container at the root view's bounds, moved by its frame as UIKit moves a sheet's
 * container) holding a keyboard dock at its bottom with one child; the keyboard layout guide's stand-in (a hidden view in
 * the root view, its top constraint where UIKit puts the guide, window space) pinned to the dock's tracker; the keyboard
 * settled at `settledTop` with React Native's padding in. Returns the dock; the out-parameters name the rest.
 */
- (AstryxKeyboardDockView *)makeSceneWithSettledTop:(CGFloat)settledTop container:(UIView **)containerOut child:(UIView **)childOut keyboardTop:(NSLayoutConstraint **)keyboardTopOut
{
  UIView *root = _root.view;
  UIView *keyboard = [[UIView alloc] initWithFrame:CGRectZero];
  keyboard.translatesAutoresizingMaskIntoConstraints = NO;
  keyboard.userInteractionEnabled = NO;
  keyboard.hidden = YES;
  [root addSubview:keyboard];
  NSLayoutConstraint *keyboardTop = [keyboard.topAnchor constraintEqualToAnchor:root.topAnchor constant:settledTop];
  [NSLayoutConstraint activateConstraints:@[
    keyboardTop,
    [keyboard.leadingAnchor constraintEqualToAnchor:root.leadingAnchor],
    [keyboard.trailingAnchor constraintEqualToAnchor:root.trailingAnchor],
    [keyboard.heightAnchor constraintEqualToConstant:kKeyboardHeight],
  ]];
  UIView *container = [[UIView alloc] initWithFrame:root.bounds];
  container.backgroundColor = UIColor.systemBackgroundColor;
  [root addSubview:container];
  CGRect bounds = container.bounds;
  AstryxKeyboardDockView *dock = [[AstryxKeyboardDockView alloc] initWithFrame:CGRectMake(0, CGRectGetHeight(bounds) - kDockHeight, CGRectGetWidth(bounds), kDockHeight)];
  RCTViewComponentView *child = [[RCTViewComponentView alloc] initWithFrame:CGRectMake(0, 0, CGRectGetWidth(bounds), kDockHeight)];
  [dock mountChildComponentView:child index:0];
  [container addSubview:dock];
  [root layoutIfNeeded];
  [self spin:0.1];
  [dock pinTrackerToAnchorForTesting:keyboard.topAnchor];
  // React Native's padding: the dock grows up by the keyboard's overlap with it, the child stays at its top — on the
  // keyboard's top.
  CGFloat overlap = AstryxSheetDragBottomInWindow(dock) - settledTop;
  XCTAssertGreaterThan(overlap, 0);
  CGRect padded = dock.frame;
  dock.frame = CGRectMake(padded.origin.x, padded.origin.y - overlap, padded.size.width, padded.size.height + overlap);
  [dock markSettledTopFromGuideForTesting:settledTop];
  [dock setNeedsLayout];
  [root layoutIfNeeded];
  [self spin:0.3];
  XCTAssertEqualWithAccuracy(AstryxSheetDragBottomInWindow(child), settledTop, 1, @"settled: the child sits on the keyboard's top");
  XCTAssertEqualWithAccuracy(dock.carrierOffset, 0, 1);
  *containerOut = container;
  *childOut = child;
  *keyboardTopOut = keyboardTop;
  return dock;
}

/** One frame of a drag: UIKit moves the guide (and the sheet) and lays the dock out; the commit comes after. */
- (void)layOutStepOf:(AstryxKeyboardDockView *)dock
{
  [dock setNeedsLayout];
  [_root.view layoutIfNeeded];
}

- (void)testTheChildrenRideTheKeyboardTopWhileTheSheetIsDraggedDown
{
  CGFloat settledTop = CGRectGetHeight(_window.bounds) - kKeyboardHeight;
  UIView *container = nil;
  UIView *child = nil;
  NSLayoutConstraint *keyboardTop = nil;
  AstryxKeyboardDockView *dock = [self makeSceneWithSettledTop:settledTop container:&container child:&child keyboardTop:&keyboardTop];
  CGFloat dockBottom = AstryxSheetDragBottomInWindow(dock);
  CGRect start = container.frame;

  // The drag: the sheet moves down 16 pt per step; the keyboard stays until the finger (120 pt below where it started, as
  // in the traced drag-closes: the finger met the keyboard's top at a ~215 pt drift) reaches it, then follows the finger
  // down. One layout pass per step; the child is read before the commit.
  CGFloat finger = 120;
  for (NSUInteger step = 1; step <= 24; step++) {
    CGFloat sheetDown = 16.0 * step;
    CGFloat keyboardDown = MAX(0, sheetDown - finger);
    container.frame = CGRectOffset(start, 0, sheetDown);
    keyboardTop.constant = settledTop + keyboardDown;
    [self layOutStepOf:dock];
    CGFloat sheetMoved = AstryxSheetDragBottomInWindow(dock) - dockBottom;
    CGFloat childBottom = AstryxSheetDragBottomInWindow(child);
    CGFloat drawnKeyboardTop = settledTop + keyboardDown;
    NSLog(@"[kbdock-sheet-drag] step %lu sheet +%.1f keyboard +%.1f child bottom %.1f keyboard top %.1f offset %.1f", (unsigned long)step, sheetMoved, keyboardDown, childBottom, drawnKeyboardTop, dock.carrierOffset);
    XCTAssertEqualWithAccuracy(sheetMoved, sheetDown, 1, @"step %lu: the stand-in drag did not move the dock", (unsigned long)step);
    XCTAssertEqualWithAccuracy(childBottom, drawnKeyboardTop, 1, @"step %lu: sheet +%.1f, keyboard +%.1f: the child (bottom %.1f) left the keyboard's top (%.1f)", (unsigned long)step, sheetDown, keyboardDown, childBottom, drawnKeyboardTop);
    [self spin:0.02];
  }

  // The sheet and the keyboard come back: the child is the layout's again, on the keyboard's top, offset 0.
  container.frame = start;
  keyboardTop.constant = settledTop;
  [self layOutStepOf:dock];
  XCTAssertEqualWithAccuracy(dock.carrierOffset, 0, 1, @"the sheet came back but the carrier did not");
  XCTAssertEqualWithAccuracy(AstryxSheetDragBottomInWindow(child), settledTop, 1);
}

- (void)testEveryDragStepLandsInItsOwnLayoutPass
{
  // A screen's dock (the sheet stand-in never moves): an interactive drag with a jittered hold and a return to the
  // settled top while the finger is still down — the cancel case. Each step's child bottom must be the step's keyboard
  // top right after the pass UIKit lays the dock out in, before any commit (the bug followed the presentation, one step
  // behind: the composer 4–20 pt off the keyboard during the hold, and the return's last step applied only at the
  // release).
  CGFloat settledTop = CGRectGetHeight(_window.bounds) - kKeyboardHeight;
  UIView *container = nil;
  UIView *child = nil;
  NSLayoutConstraint *keyboardTop = nil;
  AstryxKeyboardDockView *dock = [self makeSceneWithSettledTop:settledTop container:&container child:&child keyboardTop:&keyboardTop];
  // Down 16 into the keyboard, the hold's jitter, then back to the settled top with the finger still down.
  const CGFloat steps[] = {6, 12, 16, 19, 14, 17, 13, 18, 16, 8, 0};
  for (CGFloat down : steps) {
    keyboardTop.constant = settledTop + down;
    [self layOutStepOf:dock];
    CGFloat childBottom = AstryxSheetDragBottomInWindow(child);
    NSLog(@"[kbdock-drag-step] keyboard +%.1f child bottom %.1f keyboard top %.1f offset %.1f", down, childBottom, settledTop + down, dock.carrierOffset);
    XCTAssertEqualWithAccuracy(childBottom, settledTop + down, 0.5, @"keyboard +%.1f: the child (bottom %.1f) is not on this step's keyboard top (%.1f)", down, childBottom, settledTop + down);
    [self spin:0.02];
  }
  XCTAssertEqualWithAccuracy(dock.carrierOffset, 0, 0.5, @"the keyboard is back at its settled top but the carrier is not");
}

@end
