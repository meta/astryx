// Copyright (c) Meta Platforms, Inc. and affiliates.

// The tab accessory's `isChromeHidden` (AstryxTabAccessory revision 4, iOS 26). UIKit's platter and press bloom around
// the accessory's content cannot be hidden alone through public API, so the host clears the tab bar controller's
// `bottomAccessory` and keeps the SAME content view on screen. A tabs host with two tabs and an accessory, mounted in a
// real window: with the prop set, the controller has no bottom accessory (so no platter or bloom), the same content view
// instance is still in the window at the frame it had, it never left the window on the way (a touch or a drag in it
// would end there), a hit test at its centre lands in it, a gesture recognizer on it stays attached, and the selected
// tab's bottom safe area does not move; cleared, the same content view is the new UITabAccessory's content again.
// Repeated toggles change nothing else. In a window a toggle is a short glass transition: the host's own system glass
// dematerializes (hidden) or materializes (shown) under the held content, which is never removed on the way; a toggle
// mid-transition turns it around; the glass is gone at the end and the accessory is in the right state.
// Hosted (the tab bar controller needs an app window). Simulator evidence only.
#import <XCTest/XCTest.h>

#import "../../AstryxTabAccessoryView.h"
#import "../../AstryxTabAccessorySurfaceView.h"
#import "../../AstryxTabScreenView.h"
#import "../../AstryxTabsHostView.h"
#import <React/RCTMountingTransactionObserving.h>

#include <react/renderer/components/AstryxPlatformSpec/Props.h>
#include <react/renderer/mounting/MountingTransaction.h>

using namespace facebook::react;

@interface AstryxTabAccessoryView (AccessoryChromeTesting)
- (NSUInteger)contentWindowDetachCount;
@end

@interface AstryxTabAccessoryChromeTests : XCTestCase
@end

@implementation AstryxTabAccessoryChromeTests {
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
  _window.rootViewController = _root;
  [_window makeKeyAndVisible];
}

- (void)tearDown
{
  _window.hidden = YES;
  _window = nil;
  [super tearDown];
}

- (void)spin:(NSTimeInterval)seconds
{
  [[NSRunLoop mainRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:seconds]];
}

- (void)willMount:(AstryxTabsHostView *)host
{
  MountingTransaction transaction{1, 1, {}, {}};
  [(id<RCTMountingTransactionObserving>)host mountingTransactionWillMount:transaction withSurfaceTelemetry:SurfaceTelemetry{}];
}

- (void)didMount:(AstryxTabsHostView *)host
{
  MountingTransaction transaction{1, 1, {}, {}};
  [(id<RCTMountingTransactionObserving>)host mountingTransactionDidMount:transaction withSurfaceTelemetry:SurfaceTelemetry{}];
}

- (AstryxTabScreenView *)screenWithKey:(NSString *)key title:(NSString *)title
{
  AstryxTabScreenView *screen = [[AstryxTabScreenView alloc] initWithFrame:_root.view.bounds];
  auto props = std::make_shared<AstryxTabScreenProps>();
  props->routeKey = std::string(key.UTF8String);
  props->title = std::string(title.UTF8String);
  [screen updateProps:props oldProps:std::make_shared<const AstryxTabScreenProps>()];
  return screen;
}

- (UITabBarController *)tabBar
{
  for (UIViewController *child in _root.childViewControllers) {
    if ([child isKindOfClass:UITabBarController.class]) return (UITabBarController *)child;
  }
  return nil;
}

- (void)setChromeHidden:(BOOL)hidden on:(AstryxTabAccessoryView *)accessory host:(AstryxTabsHostView *)host inTransaction:(BOOL)inTransaction
{
  auto old = std::make_shared<AstryxTabAccessoryProps>();
  old->isChromeHidden = !hidden;
  auto next = std::make_shared<AstryxTabAccessoryProps>();
  next->isChromeHidden = hidden;
  if (inTransaction) [self willMount:host];
  [accessory updateProps:next oldProps:old];
  if (inTransaction) [self didMount:host];
}

- (AstryxTabsHostView *)mountedHostWithAccessory:(AstryxTabAccessoryView *__autoreleasing *)accessoryOut
{
  AstryxTabsHostView *host = [[AstryxTabsHostView alloc] initWithFrame:_root.view.bounds];
  auto props = std::make_shared<AstryxTabsHostProps>();
  props->selectedRouteKey = "a";
  [host updateProps:props oldProps:std::make_shared<const AstryxTabsHostProps>()];
  AstryxTabAccessoryView *accessory = [[AstryxTabAccessoryView alloc] initWithFrame:CGRectZero];
  [self willMount:host];
  [host mountChildComponentView:[self screenWithKey:@"a" title:@"A"] index:0];
  [host mountChildComponentView:[self screenWithKey:@"b" title:@"B"] index:1];
  [host mountChildComponentView:accessory index:2];
  [_root.view addSubview:host];
  [self didMount:host];
  [self spin:0.5];
  *accessoryOut = accessory;
  return host;
}

- (CGFloat)selectedBottomInset:(UITabBarController *)tabBar
{
  [tabBar.view layoutIfNeeded];
  return tabBar.selectedViewController.view.safeAreaInsets.bottom;
}

- (void)testHiddenChromeRemovesTheAccessoryAndKeepsTheSameContentViewOnScreen
{
  if (@available(iOS 26.0, *)) {
    AstryxTabAccessoryView *accessory = nil;
    AstryxTabsHostView *host = [self mountedHostWithAccessory:&accessory];
    UITabBarController *tabBar = [self tabBar];
    XCTAssertNotNil(tabBar);
    UIView *content = accessory.accessoryContentView;
    XCTAssertNotNil(content);
    XCTAssertEqual(tabBar.bottomAccessory.contentView, content, @"shown: the content view is the UITabAccessory's");
    XCTAssertNotNil(content.window);
    CGRect frameBefore = [content convertRect:content.bounds toView:nil];
    XCTAssertGreaterThan(CGRectGetWidth(frameBefore), 0);
    CGFloat insetBefore = [self selectedBottomInset:tabBar];
    UIPanGestureRecognizer *pan = [[UIPanGestureRecognizer alloc] initWithTarget:nil action:nil];
    [content addGestureRecognizer:pan];
    NSUInteger detaches = accessory.contentWindowDetachCount;

    [self setChromeHidden:YES on:accessory host:host inTransaction:YES];
    [self spin:0.3];
    XCTAssertTrue(accessory.surface.isChromeHidden);
    XCTAssertNil(tabBar.bottomAccessory, @"hidden: no UITabAccessory, so no platter or press bloom");
    XCTAssertEqual(accessory.accessoryContentView, content, @"the same content view instance");
    XCTAssertEqual(accessory.superview, content, @"the accessory's subtree stays mounted in it");
    XCTAssertNotNil(content.window, @"still on screen");
    XCTAssertEqual(accessory.contentWindowDetachCount, detaches, @"it never left the window on the way (a touch in it continues)");
    CGRect frameHidden = [content convertRect:content.bounds toView:nil];
    XCTAssertEqualWithAccuracy(CGRectGetMinX(frameHidden), CGRectGetMinX(frameBefore), 0.5);
    XCTAssertEqualWithAccuracy(CGRectGetMinY(frameHidden), CGRectGetMinY(frameBefore), 0.5);
    XCTAssertEqualWithAccuracy(CGRectGetWidth(frameHidden), CGRectGetWidth(frameBefore), 0.5);
    XCTAssertEqualWithAccuracy(CGRectGetHeight(frameHidden), CGRectGetHeight(frameBefore), 0.5);
    XCTAssertFalse(content.hidden, @"visible while held");
    XCTAssertEqualWithAccuracy(content.alpha, 1, 0.01, @"opaque while held");
    UIView *hit = [_window hitTest:CGPointMake(CGRectGetMidX(frameHidden), CGRectGetMidY(frameHidden)) withEvent:nil];
    XCTAssertTrue([hit isDescendantOfView:content], @"touches at its centre land in the content (got %@)", hit);
    XCTAssertTrue([content.gestureRecognizers containsObject:pan] && pan.enabled, @"its gestures stay attached");
    XCTAssertEqualWithAccuracy([self selectedBottomInset:tabBar], insetBefore, 0.5, @"the tabs keep their bottom safe area");

    [self setChromeHidden:NO on:accessory host:host inTransaction:YES];
    [self spin:0.3];
    XCTAssertFalse(accessory.surface.isChromeHidden);
    XCTAssertEqual(tabBar.bottomAccessory.contentView, content, @"cleared: the same content view is the accessory's again");
    XCTAssertNotNil(content.window);
    // Restoring hands the view to UIKit's own accessory container, which takes it out of the window for a moment (UIKit's
    // re-parenting; the drag has ended by then). Hiding never does (asserted above).
    XCTAssertLessThanOrEqual(accessory.contentWindowDetachCount, detaches + 1);
    XCTAssertEqualWithAccuracy(content.alpha, 1, 0.01, @"restored opaque");
    XCTAssertEqualWithAccuracy([self selectedBottomInset:tabBar], insetBefore, 0.5);
    UIView *back = [_window hitTest:CGPointMake(CGRectGetMidX(frameBefore), CGRectGetMidY(frameBefore)) withEvent:nil];
    XCTAssertTrue([back isDescendantOfView:content], @"restored: touches land in the content (got %@)", back);
  }
}

/** Held across layout: a resize keeps the side insets and the gap above the bar; the bar hiding moves it to the safe-area
 *  bottom; a content view taken out later comes back at the next layout; unhidden, the accessory has it again. */
- (void)testHeldContentFollowsLayout
{
  if (@available(iOS 26.0, *)) {
    AstryxTabAccessoryView *accessory = nil;
    AstryxTabsHostView *host = [self mountedHostWithAccessory:&accessory];
    UITabBarController *tabBar = [self tabBar];
    UIView *content = accessory.accessoryContentView;
    [self setChromeHidden:YES on:accessory host:host inTransaction:YES];
    [self spin:0.2];
    UIView *holder = tabBar.view;
    XCTAssertEqual(content.superview, holder);
    CGRect held = content.frame;
    CGFloat left = CGRectGetMinX(held), right = CGRectGetMaxX(holder.bounds) - CGRectGetMaxX(held);
    CGFloat gap = CGRectGetMinY(tabBar.tabBar.frame) - CGRectGetMaxY(held);

    // A resize (split view / rotation stand-in): narrower host.
    CGRect bounds = _root.view.bounds;
    host.frame = CGRectMake(0, 0, CGRectGetWidth(bounds) * 0.6, CGRectGetHeight(bounds));
    [host setNeedsLayout];
    [host layoutIfNeeded];
    [holder setNeedsLayout];
    [holder layoutIfNeeded];
    [self spin:0.2];
    XCTAssertEqualWithAccuracy(CGRectGetMinX(content.frame), left, 0.5);
    XCTAssertEqualWithAccuracy(CGRectGetMaxX(holder.bounds) - CGRectGetMaxX(content.frame), right, 0.5, @"same side insets after the resize");
    XCTAssertEqualWithAccuracy(CGRectGetMinY(tabBar.tabBar.frame) - CGRectGetMaxY(content.frame), gap, 0.5, @"same gap above the bar");
    XCTAssertEqualWithAccuracy(CGRectGetHeight(content.frame), CGRectGetHeight(held), 0.5);

    // UIKit (or anything) takes the content out later: the next layout puts it back.
    [content removeFromSuperview];
    [holder setNeedsLayout];
    [holder layoutIfNeeded];
    XCTAssertEqual(content.superview, holder, @"re-added at the next layout");

    // The bar hides: the content sits the same gap above the safe-area bottom.
    auto props = std::make_shared<AstryxTabsHostProps>();
    props->selectedRouteKey = "a";
    props->tabBarHidden = true;
    auto old = std::make_shared<AstryxTabsHostProps>();
    old->selectedRouteKey = "a";
    [host updateProps:props oldProps:old];
    [self spin:0.6];
    [holder setNeedsLayout];
    [holder layoutIfNeeded];
    XCTAssertEqual(content.superview, holder);
    XCTAssertEqualWithAccuracy(CGRectGetMaxY(holder.bounds) - holder.safeAreaInsets.bottom - CGRectGetMaxY(content.frame), gap, 0.5);

    // Unhidden: the accessory has the same content view again.
    [self setChromeHidden:NO on:accessory host:host inTransaction:YES];
    [self spin:0.3];
    XCTAssertEqual(tabBar.bottomAccessory.contentView, content);
    XCTAssertNotNil(content.window);
  }
}

- (void)testRepeatedTogglesOutsideATransactionAndUnmountWhileHidden
{
  if (@available(iOS 26.0, *)) {
    AstryxTabAccessoryView *accessory = nil;
    AstryxTabsHostView *host = [self mountedHostWithAccessory:&accessory];
    UITabBarController *tabBar = [self tabBar];
    UIView *content = accessory.accessoryContentView;
    CGFloat insetBefore = [self selectedBottomInset:tabBar];
    NSUInteger detaches = accessory.contentWindowDetachCount;
    for (int round = 0; round < 10; round++) {
      NSUInteger beforeHide = accessory.contentWindowDetachCount;
      [self setChromeHidden:YES on:accessory host:host inTransaction:NO];
      XCTAssertEqual(accessory.contentWindowDetachCount, beforeHide, @"round %d: hiding never leaves the window", round);
      XCTAssertNil(tabBar.bottomAccessory, @"round %d", round);
      XCTAssertNotNil(content.window, @"round %d", round);
      XCTAssertEqualWithAccuracy(content.alpha, 1, 0.01, @"round %d: visible while held", round);
      [self setChromeHidden:NO on:accessory host:host inTransaction:NO];
      XCTAssertEqual(tabBar.bottomAccessory.contentView, content, @"round %d", round);
      [self spin:0.02];
    }
    XCTAssertLessThanOrEqual(accessory.contentWindowDetachCount, detaches + 10, @"at most one window detach per restore, none per hide");
    XCTAssertEqualWithAccuracy([self selectedBottomInset:tabBar], insetBefore, 0.5);

    // A tab switch while hidden keeps the hold (the other tab gets the same bottom inset).
    [self setChromeHidden:YES on:accessory host:host inTransaction:YES];
    tabBar.selectedTab = tabBar.tabs[1];
    [self spin:0.2];
    XCTAssertNil(tabBar.bottomAccessory);
    XCTAssertEqualWithAccuracy([self selectedBottomInset:tabBar], insetBefore, 0.5);

    // Unmounted while hidden: the held content view goes with it.
    [self willMount:host];
    [host unmountChildComponentView:accessory index:2];
    [self didMount:host];
    [self spin:0.2];
    XCTAssertNil(tabBar.bottomAccessory);
    XCTAssertNil(content.superview, @"the held content view left with the accessory");
    XCTAssertEqualWithAccuracy(tabBar.selectedViewController.additionalSafeAreaInsets.bottom, 0, 0.01, @"and the held inset with it");
  }
}

/** The host's chrome transition glass, if one is up. */
- (UIVisualEffectView *)chromeGlass:(UITabBarController *)tabBar
{
  for (UIView *view in tabBar.view.subviews) {
    if ([view.accessibilityIdentifier isEqualToString:@"AstryxTabAccessoryChromeGlass"]) return (UIVisualEffectView *)view;
  }
  return nil;
}

/** Mid-transition: the content is held over the glass, opaque, in the window, where it was; touches land in it. */
- (void)assertHeld:(UIView *)content over:(UIVisualEffectView *)glass tabBar:(UITabBarController *)tabBar frame:(CGRect)frame label:(NSString *)label
{
  XCTAssertNotNil(glass, @"%@: the glass is up", label);
  XCTAssertEqual(content.superview, tabBar.view, @"%@: held", label);
  XCTAssertNotNil(content.window, @"%@: never removed mid-transition", label);
  XCTAssertEqualWithAccuracy(content.alpha, 1, 0.01, @"%@: the content itself never fades", label);
  XCTAssertFalse(content.hidden, @"%@", label);
  CGRect now = [content convertRect:content.bounds toView:nil];
  XCTAssertEqualWithAccuracy(CGRectGetMinY(now), CGRectGetMinY(frame), 0.5, @"%@: it does not move", label);
  XCTAssertEqualWithAccuracy(CGRectGetMinX(now), CGRectGetMinX(frame), 0.5, @"%@", label);
  if (glass != nil) {
    XCTAssertTrue(CGRectEqualToRect(glass.frame, content.frame), @"%@: the glass is exactly under the content", label);
    NSArray<UIView *> *order = tabBar.view.subviews;
    XCTAssertLessThan([order indexOfObject:glass], [order indexOfObject:content], @"%@: under it", label);
    XCTAssertFalse(glass.userInteractionEnabled, @"%@: the glass takes no touches", label);
    XCTAssertTrue(glass.accessibilityElementsHidden, @"%@: nor accessibility", label);
  }
  UIView *hit = [_window hitTest:CGPointMake(CGRectGetMidX(now), CGRectGetMidY(now)) withEvent:nil];
  XCTAssertTrue([hit isDescendantOfView:content], @"%@: touches land in the content (got %@)", label, hit);
}

- (void)testChromeToggleTransitionsTheGlassAndTurnsAround
{
  if (@available(iOS 26.0, *)) {
    AstryxTabAccessoryView *accessory = nil;
    AstryxTabsHostView *host = [self mountedHostWithAccessory:&accessory];
    UITabBarController *tabBar = [self tabBar];
    UIView *content = accessory.accessoryContentView;
    CGRect frame = [content convertRect:content.bounds toView:nil];
    CGFloat inset = [self selectedBottomInset:tabBar];
    NSUInteger detaches = accessory.contentWindowDetachCount;
    XCTAssertNil([self chromeGlass:tabBar], @"shown at rest: UIKit's platter only");

    // Hide: the accessory goes at once; the host's glass dematerializes under the held content.
    [self setChromeHidden:YES on:accessory host:host inTransaction:YES];
    XCTAssertNil(tabBar.bottomAccessory);
    UIVisualEffectView *glass = [self chromeGlass:tabBar];
    [self spin:0.08];
    XCTAssertEqual([self chromeGlass:tabBar], glass, @"mid-transition: the same glass");
    XCTAssertNil(glass.effect, @"dematerializing (model value)");
    [self assertHeld:content over:glass tabBar:tabBar frame:frame label:@"mid-dematerialize"];
    XCTAssertEqualWithAccuracy([self selectedBottomInset:tabBar], inset, 0.5);
    [self spin:0.4];
    XCTAssertNil([self chromeGlass:tabBar], @"dematerialized: the glass is gone");
    XCTAssertNil(tabBar.bottomAccessory, @"hidden: no platter");
    XCTAssertEqual(content.superview, tabBar.view);
    XCTAssertEqual(accessory.contentWindowDetachCount, detaches, @"hiding never leaves the window");
    XCTAssertEqualWithAccuracy([self selectedBottomInset:tabBar], inset, 0.5);

    // Show: the content stays held while the glass materializes, then is the accessory's again.
    [self setChromeHidden:NO on:accessory host:host inTransaction:YES];
    glass = [self chromeGlass:tabBar];
    [self spin:0.08];
    XCTAssertNil(tabBar.bottomAccessory, @"mid-materialize: UIKit's platter not yet");
    XCTAssertTrue([glass.effect isKindOfClass:UIGlassEffect.class], @"materializing to system glass");
    [self assertHeld:content over:glass tabBar:tabBar frame:frame label:@"mid-materialize"];
    XCTAssertEqualWithAccuracy([self selectedBottomInset:tabBar], inset, 0.5, @"pages do not move");
    [self spin:0.4];
    XCTAssertNil([self chromeGlass:tabBar]);
    XCTAssertEqual(tabBar.bottomAccessory.contentView, content, @"materialized: the content is the accessory's again");
    XCTAssertEqualWithAccuracy(content.alpha, 1, 0.01);
    XCTAssertEqualWithAccuracy([self selectedBottomInset:tabBar], inset, 0.5);

    // Turned around mid-dematerialize: the same glass goes back to shown, and the accessory returns.
    [self setChromeHidden:YES on:accessory host:host inTransaction:YES];
    glass = [self chromeGlass:tabBar];
    [self spin:0.1];
    [self setChromeHidden:NO on:accessory host:host inTransaction:YES];
    XCTAssertEqual([self chromeGlass:tabBar], glass, @"turned around: the same glass, never removed");
    XCTAssertTrue([glass.effect isKindOfClass:UIGlassEffect.class]);
    [self spin:0.04];
    [self assertHeld:content over:glass tabBar:tabBar frame:frame label:@"turned around"];
    [self spin:0.4];
    XCTAssertNil([self chromeGlass:tabBar]);
    XCTAssertEqual(tabBar.bottomAccessory.contentView, content, @"turned around: ends shown");

    // Turned around mid-materialize: ends hidden.
    NSUInteger beforeHide = accessory.contentWindowDetachCount;
    [self setChromeHidden:YES on:accessory host:host inTransaction:YES];
    [self spin:0.4];
    XCTAssertEqual(accessory.contentWindowDetachCount, beforeHide, @"a hide never leaves the window");
    [self setChromeHidden:NO on:accessory host:host inTransaction:YES];
    glass = [self chromeGlass:tabBar];
    [self spin:0.1];
    [self setChromeHidden:YES on:accessory host:host inTransaction:YES];
    XCTAssertEqual([self chromeGlass:tabBar], glass);
    XCTAssertNil(glass.effect);
    [self spin:0.04];
    [self assertHeld:content over:glass tabBar:tabBar frame:frame label:@"turned around in"];
    [self spin:0.4];
    XCTAssertNil([self chromeGlass:tabBar]);
    XCTAssertNil(tabBar.bottomAccessory, @"turned around: ends hidden");
    XCTAssertEqual(content.superview, tabBar.view);
    // Each restore hands the view to UIKit's container (one detach, as without a transition); hides never do.
    XCTAssertLessThanOrEqual(accessory.contentWindowDetachCount, detaches + 2, @"only the two completed restores left the window");
    XCTAssertEqualWithAccuracy([self selectedBottomInset:tabBar], inset, 0.5);

    // Unmounted mid-materialize: the glass, the content and the inset go.
    [self setChromeHidden:NO on:accessory host:host inTransaction:YES];
    [self spin:0.05];
    [self willMount:host];
    [host unmountChildComponentView:accessory index:2];
    [self didMount:host];
    [self spin:0.4];
    XCTAssertNil([self chromeGlass:tabBar]);
    XCTAssertNil(tabBar.bottomAccessory);
    XCTAssertNil(content.superview);
    XCTAssertEqualWithAccuracy(tabBar.selectedViewController.additionalSafeAreaInsets.bottom, 0, 0.01);
  }
}

@end
