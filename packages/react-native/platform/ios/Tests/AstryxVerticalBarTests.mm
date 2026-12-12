// Copyright (c) Meta Platforms, Inc. and affiliates.

// XCTest of the navigation hosts' vertical-bar helpers (navigation/AstryxVerticalBar.mm): the edge the hosts report with
// a screen's insets (`none` | `leading` | `trailing`), read from a trait collection (iOS 27.1: iPhone Duo and other
// windows that resize while the app runs; `none` below it, for no traits, and where the system places no bar), and the
// geometry rule that says when one bar is vertical (taller than wide, never an orientation).
#import <XCTest/XCTest.h>
#import <UIKit/UIKit.h>

#import "AstryxVerticalBar.h"
#import "AstryxStatusBarForwarding.h"

@interface AstryxVerticalBarTests : XCTestCase
@end

@implementation AstryxVerticalBarTests

- (void)testEdgeNamesAreTheEventValues
{
  XCTAssertEqualObjects(AstryxVerticalBarEdgeName(AstryxVerticalBarEdgeNone), @"none");
  XCTAssertEqualObjects(AstryxVerticalBarEdgeName(AstryxVerticalBarEdgeLeading), @"leading");
  XCTAssertEqualObjects(AstryxVerticalBarEdgeName(AstryxVerticalBarEdgeTrailing), @"trailing");
  XCTAssertEqualObjects(AstryxVerticalBarEdgeName((AstryxVerticalBarEdge)99), @"none", @"an unknown value reads as none");
}

- (void)testNoTraitsIsNone
{
  XCTAssertEqual(AstryxVerticalBarEdgeOf(nil), AstryxVerticalBarEdgeNone);
}

- (void)testAViewOutsideAnyWindowReportsNoVerticalBar
{
  // A view that is in no window has no scene geometry: the system places no vertical bar for it on any OS.
  UIView *view = [[UIView alloc] initWithFrame:CGRectMake(0, 0, 320, 480)];
  XCTAssertEqual(AstryxVerticalBarEdgeOf(view.traitCollection), AstryxVerticalBarEdgeNone);
}

// A leading or trailing edge cannot be produced here: iOS 27.1 exposes `verticalBarEdge` as a derived, read-only trait
// (no mutable trait sets it), so those branches of AstryxVerticalBarEdgeOf are exercised by the iPhone Duo simulator
// smoke, not by this suite.
- (void)testABarIsVerticalOnlyWhenTallerThanWide
{
  XCTAssertFalse(AstryxBarIsVertical(393, 83), @"a bottom tab bar");
  XCTAssertTrue(AstryxBarIsVertical(72, 640), @"a side bar");
  XCTAssertFalse(AstryxBarIsVertical(80, 80), @"square counts as horizontal");
  XCTAssertFalse(AstryxBarIsVertical(0, 0), @"not laid out yet");
  XCTAssertFalse(AstryxBarIsVertical(0, 10), @"no width: not laid out yet");
}

- (void)testConfigurationChangeToleratesNoController
{
  XCTAssertNoThrow(AstryxVerticalBarConfigurationDidChange(nil));
  XCTAssertNoThrow(AstryxVerticalBarConfigurationDidChange([UIViewController new]));
}

#if defined(__IPHONE_27_1) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_27_1
// The root forwards the vertical bar decision to the frontmost registered host (as it forwards the status bar): without
// it a screen's `verticalBarBehavior` never reaches UIKit, which asks the window's root controller.
- (void)testTheRootForwardsThePreferredVerticalBarBehaviorToTheRegisteredHost
{
  if (@available(iOS 27.1, *)) {
    AstryxRootViewController *root = [AstryxRootViewController new];
    UIWindow *window = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 320, 480)];
    window.rootViewController = root;
    window.hidden = NO;
    XCTAssertNil(root.childViewControllerForPreferredVerticalBarBehavior, @"no host registered: the root decides (UIKit's default)");
    UIViewController *host = [UIViewController new];
    [root addChildViewController:host];
    [root.view addSubview:host.view];
    [host didMoveToParentViewController:root];
    AstryxStatusBarRegisterController(host);
    XCTAssertEqual(root.childViewControllerForPreferredVerticalBarBehavior, host);
    host.view.hidden = YES;
    XCTAssertNil(root.childViewControllerForPreferredVerticalBarBehavior, @"a hidden host does not decide");
    host.view.hidden = NO;
    AstryxStatusBarUnregisterController(host);
    XCTAssertNil(root.childViewControllerForPreferredVerticalBarBehavior);
    window.hidden = YES;
  }
}
#endif

- (void)testEdgeObservationToleratesNoControllerAndAnUnloadedView
{
  XCTAssertNoThrow(AstryxVerticalBarObserveEdge(nil));
  UIViewController *controller = [UIViewController new];
  XCTAssertNoThrow(AstryxVerticalBarObserveEdge(controller));
  XCTAssertFalse(controller.isViewLoaded, @"observing must not load the view");
}

@end
