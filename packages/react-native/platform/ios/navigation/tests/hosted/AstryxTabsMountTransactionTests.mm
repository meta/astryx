// Copyright (c) Meta Platforms, Inc. and affiliates.

// The tabs host never rebuilds UIKit's tabs inside a mount transaction (a SIGABRT in
// -[UITab viewController] ← setTabs:animated: ← -[AstryxTabsHostView syncTabs] ← tabScreenDidChange: ← -[AstryxTabScreenView
// adoptStack:] ← unmountChildComponentView: ← RCTPerformMountInstructions). A tabs host with two tab screens, each
// adopting a stack, mounted in a real window; then, inside one mount transaction (will-mount … did-mount, as React
// Native's mounting manager drives it), a tab screen's stack unmounts while the host stays — once, repeatedly, and
// right after a selection change. Between will- and did-mount the tab bar's tabs stay as they were (no setTabs); at the
// end of the transaction the tab is rebuilt with the screen's own container, and nothing asserts. Hosted (the tab bar
// controller needs an app window). Simulator evidence only.
#import <XCTest/XCTest.h>

#import "../../AstryxStackHostView.h"
#import "../../AstryxStackHostSurfaceView.h"
#import "../../AstryxStackScreenView.h"
#import "../../AstryxTabScreenView.h"
#import "../../AstryxTabsHostView.h"
#import "../../AstryxTabScreenSurfaceView.h"
#import "../../AstryxStackHostSurfaceView.h"
#import <React/RCTMountingTransactionObserving.h>

#include <react/renderer/components/AstryxPlatformSpec/Props.h>
#include <react/renderer/mounting/MountingTransaction.h>

using namespace facebook::react;


/** The stack host view (React Native's) of `screen`'s tab stack (adopted or held), if any. */
static AstryxStackHostView *AstryxTabStackView(AstryxTabScreenView *screen)
{
  AstryxStackHostSurfaceView *stack = screen.surface.tabStack;
  for (UIView *child in screen.subviews) {
    if ([child isKindOfClass:AstryxStackHostView.class] && ((AstryxStackHostView *)child).surface == stack) return (AstryxStackHostView *)child;
  }
  return nil;
}

@interface AstryxTabsMountTransactionTests : XCTestCase
@end

@implementation AstryxTabsMountTransactionTests {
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

/** One empty mount transaction's bracket, as React Native's mounting manager calls it on every observer. */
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

/** A stack with one screen (a navigation controller with a root). */
- (AstryxStackHostView *)stack
{
  AstryxStackHostView *stack = [[AstryxStackHostView alloc] initWithFrame:_root.view.bounds];
  AstryxStackScreenView *page = [[AstryxStackScreenView alloc] initWithFrame:_root.view.bounds];
  [stack mountChildComponentView:page index:0];
  return stack;
}

/** The tab bar controller the host installed under the window's root controller. */
- (UITabBarController *)tabBar
{
  for (UIViewController *child in _root.childViewControllers) {
    if ([child isKindOfClass:UITabBarController.class]) return (UITabBarController *)child;
  }
  return nil;
}

/** A host with two tabs, each adopting a stack, mounted as one transaction. */
- (AstryxTabsHostView *)mountedHostWithScreens:(NSArray<AstryxTabScreenView *> *__autoreleasing *)screensOut stacks:(NSArray<AstryxStackHostView *> *__autoreleasing *)stacksOut
{
  AstryxTabsHostView *host = [[AstryxTabsHostView alloc] initWithFrame:_root.view.bounds];
  auto props = std::make_shared<AstryxTabsHostProps>();
  props->selectedRouteKey = "a";
  [host updateProps:props oldProps:std::make_shared<const AstryxTabsHostProps>()];
  AstryxTabScreenView *a = [self screenWithKey:@"a" title:@"A"];
  AstryxTabScreenView *b = [self screenWithKey:@"b" title:@"B"];
  AstryxStackHostView *stackA = [self stack];
  AstryxStackHostView *stackB = [self stack];
  [self willMount:host];
  [a mountChildComponentView:stackA index:0];
  [b mountChildComponentView:stackB index:0];
  [host mountChildComponentView:a index:0];
  [host mountChildComponentView:b index:1];
  [_root.view addSubview:host];
  [self didMount:host];
  [self spin:0.3];
  *screensOut = @[ a, b ];
  *stacksOut = @[ stackA, stackB ];
  return host;
}

- (void)testAStackUnmountingInsideAMountedTabScreenRebuildsTheTabOnlyAfterTheTransaction
{
  if (@available(iOS 18.0, *)) {
    NSArray<AstryxTabScreenView *> *screens = nil;
    NSArray<AstryxStackHostView *> *stacks = nil;
    AstryxTabsHostView *host = [self mountedHostWithScreens:&screens stacks:&stacks];
    UITabBarController *tabBar = [self tabBar];
    XCTAssertNotNil(tabBar);
    XCTAssertEqual(tabBar.tabs.count, 2u);
    XCTAssertEqual(screens[1].surface.tabViewController, stacks[1].surface.stackNavigationController, @"tab b adopted its stack");
    NSArray<UITab *> *before = tabBar.tabs;

    [self willMount:host];
    [screens[1] unmountChildComponentView:stacks[1] index:0];
    // Inside the transaction: UIKit's tabs are not touched (the crash rebuilt them here).
    XCTAssertTrue(tabBar.tabs == before || [tabBar.tabs isEqualToArray:before], @"no setTabs inside the mount transaction");
    [self didMount:host];
    [self spin:0.3];

    XCTAssertEqual(tabBar.tabs.count, 2u);
    XCTAssertNotEqual(screens[1].surface.tabViewController, stacks[1].surface.stackNavigationController, @"tab b is its own container again");
    // Selecting the rebuilt tab resolves its controller without an assert.
    tabBar.selectedTab = tabBar.tabs[1];
    [self spin:0.3];
    XCTAssertEqual(tabBar.selectedViewController, screens[1].surface.tabViewController);
  }
}

/**
 * The build-66 crash as the integrator reproduced it (closing a Showcase app with system tabs): each tab first shows its
 * own container (the tab bar installed before the stacks arrived) and UIKit resolves it; the stacks are adopted in a
 * later transaction; then the stacks unmount while the host stays. The rebuilt tab must be the one that already holds
 * the container — UIKit refuses to hand one controller to two UITabs ("UIViewController cannot be shared between
 * multiple UITab").
 */
- (void)testAContainerResolvedBeforeTheStackComesBackToItsOwnTab
{
  if (@available(iOS 18.0, *)) {
    AstryxTabsHostView *host = [[AstryxTabsHostView alloc] initWithFrame:_root.view.bounds];
    auto props = std::make_shared<AstryxTabsHostProps>();
    props->selectedRouteKey = "a";
    [host updateProps:props oldProps:std::make_shared<const AstryxTabsHostProps>()];
    AstryxTabScreenView *a = [self screenWithKey:@"a" title:@"A"];
    AstryxTabScreenView *b = [self screenWithKey:@"b" title:@"B"];
    [self willMount:host];
    [host mountChildComponentView:a index:0];
    [host mountChildComponentView:b index:1];
    [_root.view addSubview:host];
    [self didMount:host];
    [self spin:0.3];
    UITabBarController *tabBar = [self tabBar];
    XCTAssertEqual(tabBar.tabs.count, 2u);
    // Both containers resolved (each tab shown once).
    tabBar.selectedTab = tabBar.tabs[1];
    [self spin:0.2];
    tabBar.selectedTab = tabBar.tabs[0];
    [self spin:0.2];
    UIViewController *containerB = b.surface.tabViewController;
    UITab *firstTabB = tabBar.tabs[1];

    // The stacks arrive in a later transaction and are adopted.
    AstryxStackHostView *stackA = [self stack];
    AstryxStackHostView *stackB = [self stack];
    [self willMount:host];
    [a mountChildComponentView:stackA index:0];
    [b mountChildComponentView:stackB index:0];
    [self didMount:host];
    [self spin:0.3];
    // UIKit holds both containers: the stacks live in them and every tab keeps its UITab.
    XCTAssertEqual(b.surface.tabViewController, containerB);
    XCTAssertEqual(b.surface.tabStack, stackB.surface);
    XCTAssertTrue(tabBar.tabs[1] == firstTabB, @"a late stack keeps the tab's UITab");

    // The app closes: both stacks unmount while the host still holds the screens.
    [self willMount:host];
    [a unmountChildComponentView:AstryxTabStackView(a) ?: stackA index:0];
    [b unmountChildComponentView:AstryxTabStackView(b) ?: stackB index:0];
    [self didMount:host];
    [self spin:0.3];
    XCTAssertEqual(b.surface.tabViewController, containerB);
    XCTAssertTrue(tabBar.tabs[1] == firstTabB, @"the container's own tab comes back, not a second tab for it");
    tabBar.selectedTab = tabBar.tabs[1];
    [self spin:0.2];
    XCTAssertEqual(tabBar.selectedViewController, containerB);
  }
}

/**
 * On a cold launch the tabs went in before the lazy tabs' stacks,
 * iOS 26.2's setTabs: resolved every tab's provider (each handed out its container), and ~96 ms later the stacks of the
 * tabs not selected mounted. Adopting them replaced those UITabs (setTabs: with new tabs), and UIKit animated the new
 * bar items in from zero size ("Ap"/"Them" clipped for ~0.8 s). A late stack in a tab not selected must keep the very same
 * UITab objects (no setTabs: with a changed tab) and the selection; the stack lives in the container and shows when
 * the tab is selected.
 */
- (void)testALateStackInATabNotSelectedKeepsItsUITab
{
  if (@available(iOS 18.0, *)) {
    AstryxTabsHostView *host = [[AstryxTabsHostView alloc] initWithFrame:_root.view.bounds];
    auto props = std::make_shared<AstryxTabsHostProps>();
    props->selectedRouteKey = "a";
    [host updateProps:props oldProps:std::make_shared<const AstryxTabsHostProps>()];
    AstryxTabScreenView *a = [self screenWithKey:@"a" title:@"A"];
    AstryxTabScreenView *b = [self screenWithKey:@"b" title:@"B"];
    AstryxTabScreenView *c = [self screenWithKey:@"c" title:@"C"];
    AstryxStackHostView *stackA = [self stack];
    [self willMount:host];
    [a mountChildComponentView:stackA index:0];
    [host mountChildComponentView:a index:0];
    [host mountChildComponentView:b index:1];
    [host mountChildComponentView:c index:2];
    [_root.view addSubview:host];
    [self didMount:host];
    [self spin:0.3];
    UITabBarController *tabBar = [self tabBar];
    XCTAssertEqual(tabBar.tabs.count, 3u);
    // iOS 26.2 resolves every provider at setTabs:; earlier versions resolve lazily — ask each tab for its controller so
    // the test models the eager case everywhere.
    for (UITab *tab in tabBar.tabs) (void)tab.viewController;
    NSArray<UITab *> *before = [tabBar.tabs copy];
    UIViewController *containerB = b.surface.tabViewController;
    UIViewController *containerC = c.surface.tabViewController;
    XCTAssertEqual(tabBar.tabs[1].viewController, containerB);

    // The lazy tabs' stacks arrive in a later transaction.
    AstryxStackHostView *stackB = [self stack];
    AstryxStackHostView *stackC = [self stack];
    [self willMount:host];
    [b mountChildComponentView:stackB index:0];
    [c mountChildComponentView:stackC index:0];
    [self didMount:host];
    [self spin:0.3];

    XCTAssertEqual(tabBar.tabs.count, 3u);
    for (NSUInteger i = 0; i < 3; i++) {
      XCTAssertTrue(tabBar.tabs[i] == before[i], @"tab %lu is the identical UITab (no setTabs: with a new tab)", (unsigned long)i);
    }
    XCTAssertTrue(tabBar.selectedTab == before[0], @"the selection stays");
    XCTAssertEqual(b.surface.tabViewController, containerB);
    XCTAssertEqual(c.surface.tabViewController, containerC);
    XCTAssertEqual(b.surface.tabStack, stackB.surface);

    // Selecting the tab shows its stack inside the container (same UITab, its navigation controller a child there; a
    // held stack reconciles its screens once it is in a window, as a stack beside other content does).
    tabBar.selectedTab = tabBar.tabs[1];
    [self spin:0.3];
    XCTAssertEqual(tabBar.selectedViewController, containerB);
    XCTAssertEqual(stackB.surface.stackNavigationController.parentViewController, containerB);
    XCTAssertNotNil(stackB.surface.stackNavigationController.view.window, @"the held stack is on screen");
    XCTAssertEqual(b.surface.stackDepth, 1u);
    // Leaving it again never swaps it in (UIKit still holds the container).
    tabBar.selectedTab = tabBar.tabs[0];
    [self spin:0.3];
    for (NSUInteger i = 0; i < 3; i++) XCTAssertTrue(tabBar.tabs[i] == before[i], @"tab %lu after leaving", (unsigned long)i);
  }
}

/** The deep-link launch path (a non-first launch tab goes in alone first): the first tab's late stack keeps its UITab
 *  and the launch tab stays selected. */
- (void)testALateStackBesideADeepLinkLaunchTabKeepsItsUITab
{
  if (@available(iOS 18.0, *)) {
    AstryxTabsHostView *host = [[AstryxTabsHostView alloc] initWithFrame:_root.view.bounds];
    auto props = std::make_shared<AstryxTabsHostProps>();
    props->selectedRouteKey = "b";
    [host updateProps:props oldProps:std::make_shared<const AstryxTabsHostProps>()];
    AstryxTabScreenView *a = [self screenWithKey:@"a" title:@"A"];
    AstryxTabScreenView *b = [self screenWithKey:@"b" title:@"B"];
    AstryxStackHostView *stackB = [self stack];
    [self willMount:host];
    [b mountChildComponentView:stackB index:0];
    [host mountChildComponentView:a index:0];
    [host mountChildComponentView:b index:1];
    [_root.view addSubview:host];
    [self didMount:host];
    [self spin:0.3];
    UITabBarController *tabBar = [self tabBar];
    XCTAssertEqual(tabBar.tabs.count, 2u);
    XCTAssertTrue(tabBar.selectedTab == tabBar.tabs[1], @"the launch tab is selected");
    XCTAssertEqual(b.surface.tabViewController, stackB.surface.stackNavigationController, @"the launch tab adopted its stack");
    for (UITab *tab in tabBar.tabs) (void)tab.viewController;
    NSArray<UITab *> *before = [tabBar.tabs copy];

    AstryxStackHostView *stackA = [self stack];
    [self willMount:host];
    [a mountChildComponentView:stackA index:0];
    [self didMount:host];
    [self spin:0.3];
    XCTAssertTrue(tabBar.tabs[0] == before[0] && tabBar.tabs[1] == before[1], @"no tab replaced");
    XCTAssertTrue(tabBar.selectedTab == before[1], @"the launch tab stays selected");
    XCTAssertEqual(a.surface.tabStack, stackA.surface);
  }
}

- (void)testRepeatedAndAfterASelectionChange
{
  if (@available(iOS 18.0, *)) {
    NSArray<AstryxTabScreenView *> *screens = nil;
    NSArray<AstryxStackHostView *> *stacks = nil;
    AstryxTabsHostView *host = [self mountedHostWithScreens:&screens stacks:&stacks];
    UITabBarController *tabBar = [self tabBar];
    for (int round = 0; round < 20; round++) {
      // Select the other tab, then remove and re-add tab a's stack in two transactions (a content swap).
      tabBar.selectedTab = tabBar.tabs[round % 2];
      AstryxStackHostView *fresh = [self stack];
      AstryxStackHostView *current = AstryxTabStackView(screens[0]);
      [self willMount:host];
      if (current != nil) [screens[0] unmountChildComponentView:current index:0];
      [self didMount:host];
      [self willMount:host];
      [screens[0] mountChildComponentView:fresh index:0];
      [self didMount:host];
      [self spin:0.05];
      XCTAssertEqual(tabBar.tabs.count, 2u, @"round %d", round);
    }
    // Both screens unmount their stacks in one transaction (a navigator torn down while the host still holds them).
    [self willMount:host];
    for (AstryxTabScreenView *screen in screens) {
      AstryxStackHostView *stack = AstryxTabStackView(screen);
      if (stack != nil) [screen unmountChildComponentView:stack index:0];
    }
    [self didMount:host];
    [self spin:0.3];
    XCTAssertEqual(tabBar.tabs.count, 2u);
    tabBar.selectedTab = tabBar.tabs[0];
    [self spin:0.1];
    tabBar.selectedTab = tabBar.tabs[1];
    [self spin:0.1];
  }
}

@end
