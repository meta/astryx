// Copyright (c) Meta Platforms, Inc. and affiliates.

// A tap on the page lands as soon as a closed sheet's window is gone for the person: the modal host's
// window, closed by its owner (unmounted, or set not visible) while UIKit cannot dismiss it yet, or an orphan left below
// a live window, must never swallow a tap on the page — and must still go (no leftover), never presented twice.
//
// Reference (UIKit, and a SwiftUI `.sheet(item:)` over UIKit's presentation): once the dismissal has finished, the
// presenting page takes the next tap. Before, a window whose close waited for a transition on or above it (AstryxModalCloseWindow) kept
// taking every tap until the chain settled, and an inert window (hidden, its view non-interactive) still took them: UIKit's
// presentation container (UITransitionView) hit-tests itself when nothing inside it does.
//
// "Takes the tap" = the window's hit test at the row is the row and the app is not ignoring interaction events. Hosted
// (presenting needs an app window). Simulator evidence only.
#import <XCTest/XCTest.h>
#import <QuartzCore/QuartzCore.h>

#import <AstryxPlatform/AstryxModalHandDown.h>
#import <AstryxPlatform/AstryxModalHostView.h>
#import <AstryxPlatform/AstryxModalOwnerGone.h>
#import <React/RCTComponentViewProtocol.h>
#import <React/RCTModalHostViewComponentView.h>
#import <React/RCTViewComponentView.h>

#include <react/renderer/components/FBReactNativeSpec/Props.h>

using namespace facebook::react;

static Props::Shared AstryxTouchTestProps(bool visible, ModalHostViewAnimationType animation)
{
  auto props = std::make_shared<ModalHostViewProps>();
  props->visible = visible;
  props->transparent = true;
  props->animationType = animation;
  props->presentationStyle = ModalHostViewPresentationStyle::OverFullScreen;
  return props;
}

/** Where the test taps: the newest Library row in an app's evidence (402 × 874 pt screen). */
static const CGPoint kRowPoint = {102, 471};

@interface AstryxModalTouchReleaseTests : XCTestCase
@end

@implementation AstryxModalTouchReleaseTests {
  UIWindow *_window;
  UIViewController *_root;
  UIView *_owner;
  UIButton *_row;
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
  // The page's row, and the owner view that holds the hosts (non-interactive: never in the way of the row itself).
  _row = [UIButton buttonWithType:UIButtonTypeSystem];
  _row.frame = CGRectMake(12, 380, 180, 180);
  [_root.view addSubview:_row];
  _owner = [[UIView alloc] initWithFrame:_root.view.bounds];
  _owner.userInteractionEnabled = NO;
  [_root.view addSubview:_owner];
}

- (void)tearDown
{
  if (_root.presentedViewController != nil) {
    XCTestExpectation *gone = [self expectationWithDescription:@"teardown dismissal"];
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

- (BOOL)rowTakesTap
{
  BOOL ignoring = [[UIApplication.sharedApplication valueForKey:@"isIgnoringInteractionEvents"] boolValue];
  return !ignoring && [_window hitTest:kRowPoint withEvent:nil] == _row;
}

- (NSString *)hitAtRow
{
  UIView *hit = [_window hitTest:kRowPoint withEvent:nil];
  NSMutableString *path = [NSMutableString stringWithString:NSStringFromClass(hit.class)];
  for (UIView *view = hit.superview; view != nil; view = view.superview) [path appendFormat:@" < %@", NSStringFromClass(view.class)];
  return path;
}

- (BOOL)pageUncoveredWithin:(NSTimeInterval)timeout
{
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:timeout];
  while (_root.presentedViewController != nil && deadline.timeIntervalSinceNow > 0) [self spin:0.01];
  return _root.presentedViewController == nil;
}

/** The platform's modal host mounted in the owner and shown (React content inside); its window is up on return. */
- (RCTModalHostViewComponentView *)shownHost:(Class)cls
{
  RCTModalHostViewComponentView *host = [[cls alloc] initWithFrame:CGRectZero];
  [_owner addSubview:host];
  Props::Shared props = AstryxTouchTestProps(true, ModalHostViewAnimationType::None);
  [host updateProps:props oldProps:props];
  UIViewController *controller = AstryxModalHostController(host);
  [controller.view addSubview:[[RCTViewComponentView alloc] initWithFrame:CGRectMake(0, 300, 402, 574)]];
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:3];
  while ((controller.presentingViewController == nil || controller.isBeingPresented) && deadline.timeIntervalSinceNow > 0) [self spin:0.01];
  XCTAssertNotNil(controller.presentingViewController, @"precondition: the window is up");
  return host;
}

/** A page sheet presented over `presenter` (as a picker or a second sheet), then sent away with its animation. */
- (UIViewController *)leavingSheetOver:(UIViewController *)presenter
{
  UIViewController *sheet = [UIViewController new];
  sheet.modalPresentationStyle = UIModalPresentationPageSheet;
  XCTestExpectation *shown = [self expectationWithDescription:@"sheet shown"];
  [presenter presentViewController:sheet animated:NO completion:^{
    [shown fulfill];
  }];
  [self waitForExpectations:@[ shown ] timeout:3];
  [presenter dismissViewControllerAnimated:YES completion:nil];
  XCTAssertTrue(sheet.isBeingDismissed, @"precondition: the sheet above is still leaving");
  return sheet;
}

- (void)assertNoLeftoverAfter:(UIViewController *)window
{
  XCTAssertTrue([self pageUncoveredWithin:2.0], @"the closed window still goes once the chain settles (no leftover)");
  XCTAssertNil(window.presentingViewController);
  [self spin:1.0];
  XCTAssertNil(_root.presentedViewController, @"and nothing comes back afterwards (never presented twice)");
  XCTAssertTrue(self.rowTakesTap, @"the page takes taps (hit: %@)", self.hitAtRow);
}

#pragma mark - The window closes while UIKit cannot dismiss it yet

- (void)testATapLandsAtOnceWhenTheOwnerUnmountsWhileASheetAboveLeaves
{
  // The save sheet's owner unmounts (the app closes it by unmounting) while a transition still runs above its window:
  // the close waits for the chain to settle (UIKit would refuse the dismissal), but the person's next tap is the page's.
  RCTModalHostViewComponentView *host = [self shownHost:AstryxModalHostView.class];
  UIViewController *window = AstryxModalHostController(host);
  [self leavingSheetOver:window];
  [host removeFromSuperview];
  [host prepareForRecycle];
  [self spin:0.05];
  XCTAssertNotNil(window.presentingViewController, @"precondition: the window still waits for the chain");
  XCTAssertTrue(self.rowTakesTap, @"a tap 50 ms after the close lands on the page (hit: %@)", self.hitAtRow);
  [self assertNoLeftoverAfter:window];
}

- (void)testATapLandsAtOnceWhenTheWindowIsClosedWhileASheetAboveLeaves
{
  // The same with the owner still mounted (JavaScript sets it not visible).
  RCTModalHostViewComponentView *host = [self shownHost:AstryxModalHostView.class];
  UIViewController *window = AstryxModalHostController(host);
  [self leavingSheetOver:window];
  Props::Shared hidden = AstryxTouchTestProps(false, ModalHostViewAnimationType::None);
  [host updateProps:hidden oldProps:hidden];
  [self spin:0.05];
  XCTAssertNotNil(window.presentingViewController, @"precondition: the window still waits for the chain");
  XCTAssertTrue(self.rowTakesTap, @"a tap 50 ms after the close lands on the page (hit: %@)", self.hitAtRow);
  [self assertNoLeftoverAfter:window];
}

- (void)testAWindowStillEnteringWhenItsOwnerUnmountsLetsTheTapThrough
{
  // Closed while its own entrance (slide) still runs: it leaves when the entrance ends; the page takes the tap meanwhile.
  RCTModalHostViewComponentView *host = [[AstryxModalHostView alloc] initWithFrame:CGRectZero];
  [_owner addSubview:host];
  Props::Shared shown = AstryxTouchTestProps(true, ModalHostViewAnimationType::Slide);
  [host updateProps:shown oldProps:shown];
  UIViewController *window = AstryxModalHostController(host);
  [self spin:0.05];
  XCTAssertTrue(window.isBeingPresented, @"precondition: the window is entering");
  [host removeFromSuperview];
  [host prepareForRecycle];
  [self spin:0.05];
  XCTAssertTrue(self.rowTakesTap, @"a tap 50 ms after the close lands on the page (hit: %@)", self.hitAtRow);
  [self assertNoLeftoverAfter:window];
}

#pragma mark - Right after the dismissal completes

- (void)testATapLandsRightAfterAClosedWindowsDismissalCompletes
{
  // The plain case (nothing moving): at the dismissal's completion + 50 ms the page takes the tap, as UIKit's does.
  RCTModalHostViewComponentView *host = [self shownHost:AstryxModalHostView.class];
  UIViewController *window = AstryxModalHostController(host);
  [host removeFromSuperview];
  [host prepareForRecycle];
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:2];
  while (window.presentingViewController != nil && deadline.timeIntervalSinceNow > 0) [self spin:0.005];
  XCTAssertNil(window.presentingViewController, @"precondition: the dismissal completed");
  [self spin:0.05];
  XCTAssertTrue(self.rowTakesTap, @"dismissal completion + 50 ms (hit: %@)", self.hitAtRow);
  [self assertNoLeftoverAfter:window];
}

- (void)testATapLandsRightAfterTheLiveWindowAboveAnOrphanCloses
{
  // An orphan (its owner gone) waits, inert, under a live window; the live window closes. At that dismissal's completion
  // + 50 ms the page takes the tap, although the orphan may still be attached until its watch dismisses it.
  RCTModalHostViewComponentView *lower = [self shownHost:RCTModalHostViewComponentView.class];
  UIViewController *orphan = AstryxModalHostController(lower);
  UIViewController *live = [UIViewController new];
  live.modalPresentationStyle = UIModalPresentationOverFullScreen;
  UIButton *liveButton = [UIButton buttonWithType:UIButtonTypeSystem];
  liveButton.frame = CGRectMake(0, 300, 402, 400);
  [live.view addSubview:liveButton];
  XCTestExpectation *shown = [self expectationWithDescription:@"live window shown"];
  [orphan presentViewController:live animated:NO completion:^{
    [shown fulfill];
  }];
  [self waitForExpectations:@[ shown ] timeout:3];
  [lower setValue:@NO forKey:@"isPresented"];
  // The guard as the library's hosts run it, on React Native's own class (which runs nothing of it by itself).
  AstryxModalHostOwnerGone(lower);
  [lower prepareForRecycle];
  [self spin:0.3];
  XCTAssertEqual([_window hitTest:kRowPoint withEvent:nil], liveButton, @"the live window above keeps its touches");
  XCTestExpectation *closed = [self expectationWithDescription:@"live window closed"];
  [orphan dismissViewControllerAnimated:NO completion:^{
    [closed fulfill];
  }];
  [self waitForExpectations:@[ closed ] timeout:3];
  [self spin:0.05];
  XCTAssertTrue(self.rowTakesTap, @"live window's dismissal completion + 50 ms (orphan attached: %d; hit: %@)", orphan.presentingViewController != nil, self.hitAtRow);
  [self assertNoLeftoverAfter:orphan];
}

#pragma mark - What must keep its touches

- (void)testAReopenedWindowTakesItsTouchesAgain
{
  // A window that let its touches through while it closed, then is shown again: its new presentation is interactive.
  RCTModalHostViewComponentView *host = [self shownHost:AstryxModalHostView.class];
  UIViewController *window = AstryxModalHostController(host);
  [self leavingSheetOver:window];
  Props::Shared hidden = AstryxTouchTestProps(false, ModalHostViewAnimationType::None);
  [host updateProps:hidden oldProps:hidden];
  XCTAssertTrue([self pageUncoveredWithin:2.0], @"precondition: the closed window went");
  Props::Shared shown = AstryxTouchTestProps(true, ModalHostViewAnimationType::None);
  [host updateProps:shown oldProps:shown];
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:3];
  while ((window.presentingViewController == nil || window.isBeingPresented) && deadline.timeIntervalSinceNow > 0) [self spin:0.01];
  XCTAssertEqual(_root.presentedViewController, window, @"shown again");
  UIView *hit = [_window hitTest:kRowPoint withEvent:nil];
  XCTAssertTrue(hit != nil && [hit isDescendantOfView:window.view], @"the reopened window takes the tap, not the page (hit: %@)", self.hitAtRow);
}

- (void)testAWindowReopenedBeforeItsWaitingCloseRanTakesItsTouches
{
  // Review dc2682a0: closed while a sheet above leaves (its touches let through), shown again before the chain settles.
  // Whatever UIKit then does with the waiting close, the window that ends up on screen takes the tap, never the page
  // under a visible sheet, and nothing is left over.
  RCTModalHostViewComponentView *host = [self shownHost:AstryxModalHostView.class];
  UIViewController *window = AstryxModalHostController(host);
  [self leavingSheetOver:window];
  Props::Shared hidden = AstryxTouchTestProps(false, ModalHostViewAnimationType::None);
  [host updateProps:hidden oldProps:hidden];
  [self spin:0.05];
  XCTAssertTrue(self.rowTakesTap, @"precondition: closed, its touches go to the page (hit: %@)", self.hitAtRow);
  Props::Shared shown = AstryxTouchTestProps(true, ModalHostViewAnimationType::None);
  [host updateProps:shown oldProps:shown];
  [self spin:0.05];
  if (window.presentingViewController != nil) {
    UIView *hit = [_window hitTest:kRowPoint withEvent:nil];
    XCTAssertTrue(hit != nil && [hit isDescendantOfView:window.view], @"reopened while still presented: its content takes the tap (hit: %@)", self.hitAtRow);
  }
  [self spin:2.0];
  if (_root.presentedViewController == window) {
    UIView *hit = [_window hitTest:kRowPoint withEvent:nil];
    XCTAssertTrue(hit != nil && [hit isDescendantOfView:window.view], @"on screen after the chain settled: it takes the tap (hit: %@)", self.hitAtRow);
  } else {
    XCTAssertNil(_root.presentedViewController, @"or nothing is left over");
    XCTAssertTrue(self.rowTakesTap, @"and the page takes the tap (hit: %@)", self.hitAtRow);
  }
}

@end
