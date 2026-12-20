// Copyright (c) Meta Platforms, Inc. and affiliates.

// The navigation chrome's launch warm-up (AstryxNavigationWarmUp.mm) and the tabs' single-switch first build. Hosted (the
// tab bar controller needs an app window). Simulator evidence only.
//
// - The launch record round-trips its flags and stack count.
// - After the warm-up, the first stack hosts take its navigation controllers (views loaded, large titles preferred, the
//   host as delegate, one controller per host) and a later host makes its own; the search controller is handed out once,
//   in its initial state (no results controller, no delegates); a drain leaves nothing pooled.
// - The launch steps' runner runs one step per main run loop idle pass, in order and never synchronously; main-queue
//   work queued before it or by a step (as JavaScript's initial-URL call or a content transaction would be) goes before
//   the next step; it ends once its stop condition holds.
// - A tabs host whose first build selects a tab other than the first (a deep link's launch tab) selects it without
//   ever putting the first tab's page in the window (UIKit switches once), and a later selection of the first tab still
//   works. A sentinel view inside each tab's page counts the times it entered a window.
// - That first build draws the selection pill on the launch tab from the first frame: nothing in the tab bar slides on
//   screen (drawn frames sampled every 20 ms), also when the tabs were built off window with the bar already laid out (a
//   cold deep link: the pill slid from where one tab sits to the launch tab) or
//   the host got its size after the first build.
#import <XCTest/XCTest.h>

#import "../../AstryxNavigationWarmUp.h"
#import "../../AstryxStackHostView.h"
#import "../../AstryxStackHostSurfaceView.h"
#import "../../AstryxStackScreenView.h"
#import "../../AstryxTabScreenView.h"
#import "../../AstryxTabsHostView.h"
#import "../../AstryxTabsHostSurfaceView.h"
#import <QuartzCore/QuartzCore.h>
#import <objc/runtime.h>
#import <React/RCTMountingTransactionObserving.h>

#include <react/renderer/components/AstryxPlatformSpec/Props.h>
#include <react/renderer/mounting/MountingTransaction.h>

using namespace facebook::react;

/** Counts the times it entered a window (placed inside a tab's page: the page was shown). */
@interface AstryxWarmUpWindowSentinel : UIView
@property (nonatomic) NSInteger windowEntries;
@end

@implementation AstryxWarmUpWindowSentinel
- (void)didMoveToWindow
{
  [super didMoveToWindow];
  if (self.window != nil) self.windowEntries++;
}
@end

@interface AstryxNavigationWarmUpTests : XCTestCase
@end

@implementation AstryxNavigationWarmUpTests {
  UIWindow *_window;
  UIViewController *_root;
  BOOL _noSpinAfterMount;
  BOOL _mountOffWindow;
  BOOL _barLaidOutOffWindow;
  BOOL _startsUnsized;
}

- (void)setUp
{
  [super setUp];
  AstryxNavigationWarmUpDrain();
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
  AstryxNavigationWarmUpDrain();
  _window.hidden = YES;
  _window = nil;
  [super tearDown];
}

- (void)spin:(NSTimeInterval)seconds
{
  [[NSRunLoop mainRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:seconds]];
}

- (void)testTheLaunchRecordRoundTrips
{
  AstryxNavigationLaunchChrome chrome = AstryxNavigationLaunchChromeTabs | AstryxNavigationLaunchChromeSearch | AstryxNavigationLaunchChromeLargeTitle;
  NSUInteger record = AstryxNavigationLaunchRecordEncode(chrome, 2);
  XCTAssertEqual(AstryxNavigationLaunchRecordChrome(record), chrome);
  XCTAssertEqual(AstryxNavigationLaunchRecordStacks(record), 2u);
  XCTAssertEqual(AstryxNavigationLaunchRecordEncode(0, 0), 0u, @"nothing used: no record");
  XCTAssertEqual(AstryxNavigationLaunchRecordStacks(AstryxNavigationLaunchRecordEncode(AstryxNavigationLaunchChromeStack, 900)), 255u, @"the count saturates");
}

- (void)testTheFirstStackHostsTakeTheWarmControllers
{
  AstryxNavigationWarmUpRun(AstryxNavigationLaunchChromeStack | AstryxNavigationLaunchChromeLargeTitle, 2);
  AstryxStackHostView *first = [[AstryxStackHostView alloc] initWithFrame:_root.view.bounds];
  AstryxStackHostView *second = [[AstryxStackHostView alloc] initWithFrame:_root.view.bounds];
  AstryxStackHostView *third = [[AstryxStackHostView alloc] initWithFrame:_root.view.bounds];
  XCTAssertTrue(first.surface.stackNavigationController.isViewLoaded, @"a warm controller (view loaded)");
  XCTAssertTrue(second.surface.stackNavigationController.isViewLoaded, @"a warm controller (view loaded)");
  XCTAssertFalse(third.surface.stackNavigationController.isViewLoaded, @"the pool is empty: a new controller");
  XCTAssertNotEqual(first.surface.stackNavigationController, second.surface.stackNavigationController, @"one controller per host");
  for (AstryxStackHostView *host in @[ first, second, third ]) {
    XCTAssertTrue(host.surface.stackNavigationController.navigationBar.prefersLargeTitles);
    XCTAssertEqual(host.surface.stackNavigationController.delegate, (id)host.surface);
    XCTAssertEqual(host.surface.stackNavigationController.viewControllers.count, 0u);
  }
  // A warm stack still works as any other: a page in a window.
  AstryxStackScreenView *page = [[AstryxStackScreenView alloc] initWithFrame:_root.view.bounds];
  [first mountChildComponentView:page index:0];
  [_root.view addSubview:first];
  MountingTransaction transaction{1, 1, {}, {}};
  [(id<RCTMountingTransactionObserving>)first mountingTransactionDidMount:transaction withSurfaceTelemetry:SurfaceTelemetry{}];
  [self spin:0.3];
  XCTAssertEqual(first.surface.stackNavigationController.parentViewController, _root);
  XCTAssertEqual(first.surface.stackNavigationController.viewControllers.count, 1u);
}

- (void)testTheWarmSearchControllerIsHandedOutOnceInItsInitialState
{
  AstryxNavigationWarmUpRun(AstryxNavigationLaunchChromeStack | AstryxNavigationLaunchChromeSearch, 1);
  UISearchController *search = AstryxNavigationTakeWarmSearchController();
  XCTAssertNotNil(search);
  XCTAssertNil(search.searchResultsController);
  XCTAssertNil(search.delegate);
  XCTAssertNil(search.searchResultsUpdater);
  XCTAssertNil(search.searchBar.delegate);
  XCTAssertFalse(search.isActive);
  XCTAssertEqual(search.searchBar.text.length, 0u);
  XCTAssertNil(AstryxNavigationTakeWarmSearchController(), @"taken once");
}

- (void)testADrainLeavesNothingPooled
{
  AstryxNavigationWarmUpRun(AstryxNavigationLaunchChromeTabs | AstryxNavigationLaunchChromeStack | AstryxNavigationLaunchChromeSearch, 2);
  AstryxNavigationWarmUpDrain();
  XCTAssertNil(AstryxNavigationTakeWarmSearchController());
  AstryxStackHostView *host = [[AstryxStackHostView alloc] initWithFrame:_root.view.bounds];
  XCTAssertFalse(host.surface.stackNavigationController.isViewLoaded, @"no warm controller left");
}

- (void)testNothingIsWarmedWithoutARecord
{
  AstryxNavigationWarmUpRun(0, 0);
  XCTAssertNil(AstryxNavigationTakeWarmSearchController());
  AstryxStackHostView *host = [[AstryxStackHostView alloc] initWithFrame:_root.view.bounds];
  XCTAssertFalse(host.surface.stackNavigationController.isViewLoaded);
}

#pragma mark The idle-pass runner

- (void)spinUntil:(BOOL (^)(void))done timeout:(NSTimeInterval)timeout
{
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:timeout];
  while (!done() && deadline.timeIntervalSinceNow > 0) {
    [[NSRunLoop mainRunLoop] runMode:NSDefaultRunLoopMode beforeDate:[NSDate dateWithTimeIntervalSinceNow:0.05]];
  }
}

- (void)testIdlePassStepsRunInOrderNeverSynchronously
{
  NSMutableArray<NSString *> *log = [NSMutableArray array];
  AstryxNavigationWarmUpRunOnIdlePasses(@[ ^{ [log addObject:@"1"]; }, ^{ [log addObject:@"2"]; }, ^{ [log addObject:@"3"]; } ], nil);
  XCTAssertEqual(log.count, 0u, @"never synchronously");
  [self spinUntil:^BOOL { return log.count == 3; } timeout:3];
  XCTAssertEqualObjects(log, (@[ @"1", @"2", @"3" ]));
}

- (void)testMainQueueWorkGoesBeforeTheNextStep
{
  NSMutableArray<NSString *> *log = [NSMutableArray array];
  // Queued before the runner starts (as JavaScript's initial-URL call), and by a step (as a content transaction would be).
  dispatch_async(dispatch_get_main_queue(), ^{
    [log addObject:@"queued"];
  });
  AstryxNavigationWarmUpRunOnIdlePasses(@[
    ^{
      [log addObject:@"step 1"];
      dispatch_async(dispatch_get_main_queue(), ^{
        [log addObject:@"queued by step 1"];
      });
    },
    ^{ [log addObject:@"step 2"]; }
  ], nil);
  [self spinUntil:^BOOL { return log.count == 4; } timeout:3];
  XCTAssertEqualObjects(log, (@[ @"queued", @"step 1", @"queued by step 1", @"step 2" ]));
}

- (void)testTheStopConditionEndsTheSteps
{
  NSMutableArray<NSString *> *log = [NSMutableArray array];
  __block BOOL hostStarted = NO;
  AstryxNavigationWarmUpRunOnIdlePasses(@[ ^{ [log addObject:@"1"]; hostStarted = YES; }, ^{ [log addObject:@"2"]; } ], ^BOOL {
    return hostStarted;
  });
  [self spin:0.2];
  XCTAssertEqualObjects(log, (@[ @"1" ]));
}

#pragma mark The tabs' first build

- (AstryxTabScreenView *)screenWithKey:(NSString *)key title:(NSString *)title
{
  AstryxTabScreenView *screen = [[AstryxTabScreenView alloc] initWithFrame:_root.view.bounds];
  auto props = std::make_shared<AstryxTabScreenProps>();
  props->routeKey = std::string(key.UTF8String);
  props->title = std::string(title.UTF8String);
  [screen updateProps:props oldProps:std::make_shared<const AstryxTabScreenProps>()];
  return screen;
}

- (AstryxStackHostView *)stackWithSentinel:(AstryxWarmUpWindowSentinel *)sentinel
{
  AstryxStackHostView *stack = [[AstryxStackHostView alloc] initWithFrame:_root.view.bounds];
  AstryxStackScreenView *page = [[AstryxStackScreenView alloc] initWithFrame:_root.view.bounds];
  [page addSubview:sentinel];
  [stack mountChildComponentView:page index:0];
  return stack;
}

- (UITabBarController *)tabBar
{
  for (UIViewController *child in _root.childViewControllers) {
    if ([child isKindOfClass:UITabBarController.class]) return (UITabBarController *)child;
  }
  return nil;
}

/** Three tabs with stacks (a sentinel in each page), the launch selection on `key`, mounted in one transaction. */
- (AstryxTabsHostView *)hostSelecting:(const char *)key
                                 warm:(BOOL)warm
                               stacks:(NSArray<AstryxStackHostView *> *__autoreleasing *)stacksOut
                            sentinels:(NSArray<AstryxWarmUpWindowSentinel *> *__autoreleasing *)sentinelsOut
{
  if (warm) AstryxNavigationWarmUpRun(AstryxNavigationLaunchChromeTabs | AstryxNavigationLaunchChromeStack | AstryxNavigationLaunchChromeLargeTitle, 2);
  AstryxTabsHostView *host = [[AstryxTabsHostView alloc] initWithFrame:_startsUnsized ? CGRectZero : _root.view.bounds];
  auto props = std::make_shared<AstryxTabsHostProps>();
  props->selectedRouteKey = key;
  [host updateProps:props oldProps:std::make_shared<const AstryxTabsHostProps>()];
  // As in the app on a cold launch (Release, iPhone 17 Pro iOS 26.2, traced with the tab bar's layout logged): the tab
  // bar controller's view is loaded at the host's size before the host joins the window, and UIKit lays the bar out for
  // the first tab set it is given — the launch tab alone — placing the lens where one tab sits (x 154, 94 pt wide); the
  // full set that follows lays nothing out off window. Emulated: the first setTabs: lays the bar out.
  IMP originalSetTabs = NULL;
  Method setTabs = class_getInstanceMethod(UITabBarController.class, @selector(setTabs:animated:));
  if (_barLaidOutOffWindow) {
    UITabBarController *controller = [host.surface valueForKey:@"tabBar"];
    controller.view.frame = _root.view.bounds;
    [controller.view layoutIfNeeded];
    originalSetTabs = method_getImplementation(setTabs);
    IMP original = originalSetTabs;
    __block BOOL first = YES;
    method_setImplementation(setTabs, imp_implementationWithBlock(^(UITabBarController *bar, NSArray *tabs, BOOL animated) {
      ((void (*)(id, SEL, NSArray *, BOOL))original)(bar, @selector(setTabs:animated:), tabs, animated);
      if (first && bar == controller) {
        first = NO;
        [bar.view layoutIfNeeded];
      }
    }));
  }
  NSArray<NSString *> *keys = @[ @"a", @"b", @"c" ];
  NSMutableArray<AstryxStackHostView *> *stacks = [NSMutableArray array];
  NSMutableArray<AstryxWarmUpWindowSentinel *> *sentinels = [NSMutableArray array];
  MountingTransaction transaction{1, 1, {}, {}};
  [(id<RCTMountingTransactionObserving>)host mountingTransactionWillMount:transaction withSurfaceTelemetry:SurfaceTelemetry{}];
  for (NSUInteger i = 0; i < keys.count; i++) {
    AstryxTabScreenView *screen = [self screenWithKey:keys[i] title:keys[i].uppercaseString];
    AstryxWarmUpWindowSentinel *sentinel = [[AstryxWarmUpWindowSentinel alloc] initWithFrame:CGRectMake(0, 0, 1, 1)];
    AstryxStackHostView *stack = [self stackWithSentinel:sentinel];
    [screen mountChildComponentView:stack index:0];
    [sentinels addObject:sentinel];
    [host mountChildComponentView:screen index:(NSInteger)i];
    [stacks addObject:stack];
  }
  // Off window: React Native's surface view joins the window only after its first mount (the cold launch path).
  if (!_mountOffWindow) [_root.view addSubview:host];
  [(id<RCTMountingTransactionObserving>)host mountingTransactionDidMount:transaction withSurfaceTelemetry:SurfaceTelemetry{}];
  if (originalSetTabs != NULL) method_setImplementation(setTabs, originalSetTabs);
  if (_mountOffWindow) [_root.view addSubview:host];
  // Its size arrives after the first build (a later layout pass of the surface), before anything is drawn.
  if (_startsUnsized) host.frame = _root.view.bounds;
  if (!_noSpinAfterMount) [self spin:0.3];
  *stacksOut = stacks;
  *sentinelsOut = sentinels;
  return host;
}

- (void)testADeepLinkLaunchTabIsSelectedWithoutShowingTheFirstTab
{
  if (@available(iOS 18.0, *)) {
    for (NSNumber *warm in @[ @NO, @YES ]) {
      NSArray<AstryxStackHostView *> *stacks = nil;
      NSArray<AstryxWarmUpWindowSentinel *> *sentinels = nil;
      AstryxTabsHostView *host = [self hostSelecting:"b" warm:warm.boolValue stacks:&stacks sentinels:&sentinels];
      UITabBarController *tabBar = [self tabBar];
      XCTAssertEqual(tabBar.tabs.count, 3u, @"warm %@", warm);
      XCTAssertTrue(tabBar.selectedTab == tabBar.tabs[1], @"the launch tab is selected (warm %@)", warm);
      XCTAssertEqual(tabBar.selectedViewController, stacks[1].surface.stackNavigationController, @"warm %@", warm);
      XCTAssertGreaterThan(sentinels[1].windowEntries, 0, @"the launch tab's page is on screen (warm %@)", warm);
      // UIKit switched once: the first tab's page never entered the window (before the fix, setTabs: showed it first).
      XCTAssertEqual(sentinels[0].windowEntries, 0, @"the first tab was not shown (warm %@)", warm);
      XCTAssertEqual(sentinels[2].windowEntries, 0, @"warm %@", warm);
      // The first tab still opens (as any unvisited tab).
      tabBar.selectedTab = tabBar.tabs[0];
      [self spin:0.3];
      XCTAssertEqual(tabBar.selectedViewController, stacks[0].surface.stackNavigationController, @"warm %@", warm);
      XCTAssertGreaterThan(sentinels[0].windowEntries, 0, @"warm %@", warm);
      [host removeFromSuperview];
      [self spin:0.1];
    }
  }
}

/** Every view under the bar with its on-screen (presentation layer) frame in the bar's coordinates: what is drawn while
 *  an animation runs. */
static NSMapTable<UIView *, NSValue *> *AstryxBarPresentedFrames(UIView *bar)
{
  NSMapTable<UIView *, NSValue *> *frames = [NSMapTable strongToStrongObjectsMapTable];
  CALayer *barLayer = bar.layer.presentationLayer ?: bar.layer;
  NSMutableArray<UIView *> *pending = [NSMutableArray arrayWithObject:bar];
  while (pending.count > 0) {
    UIView *view = pending.lastObject;
    [pending removeLastObject];
    CALayer *layer = view.layer.presentationLayer ?: view.layer;
    [frames setObject:[NSValue valueWithCGRect:[layer convertRect:layer.bounds toLayer:barLayer]] forKey:view];
    [pending addObjectsFromArray:view.subviews];
  }
  return frames;
}

/** The geometry animations (position, bounds, frame, transform) anywhere under `layer`. */
static void AstryxGeometryAnimations(CALayer *layer, NSMutableArray<NSString *> *out)
{
  for (NSString *key in layer.animationKeys ?: @[]) {
    CAAnimation *animation = [layer animationForKey:key];
    NSString *path = [animation isKindOfClass:CAPropertyAnimation.class] ? ((CAPropertyAnimation *)animation).keyPath : key;
    if ([path hasPrefix:@"position"] || [path hasPrefix:@"bounds"] || [path hasPrefix:@"frame"] || [path hasPrefix:@"transform"]) {
      [out addObject:[NSString stringWithFormat:@"%@.%@", NSStringFromClass([layer.delegate class] ?: layer.class), path]];
    }
  }
  for (CALayer *sublayer in layer.sublayers) AstryxGeometryAnimations(sublayer, out);
}

- (void)testADeepLinkLaunchTabsBarItemIsSelectedInTheFirstFrame
{
  if (@available(iOS 18.0, *)) {
    // How the first build meets the window: plain; mounted off window (React Native's surface joins the window after its
    // first mount); mounted off window with the tab bar already laid out (the app's cold launch: the launch tab, put in
    // alone first, leaves UIKit's lens where one tab sits, and the first layout in the window slid it to the launch tab);
    // the host sized only after its first build.
    NSArray<NSString *> *variants = @[ @"plain", @"offWindow", @"offWindowLaidOut", @"offWindowLaidOut+warm", @"startsUnsized" ];
    NSArray<NSString *> *keys = @[ @"b", @"c" ];
    for (NSUInteger k = 0; k < keys.count; k++) {
      for (NSString *variant in variants) {
        _mountOffWindow = [variant hasPrefix:@"offWindow"];
        _barLaidOutOffWindow = [variant hasPrefix:@"offWindowLaidOut"];
        _startsUnsized = [variant isEqualToString:@"startsUnsized"];
        BOOL warm = [variant hasSuffix:@"+warm"];
        NSArray<AstryxStackHostView *> *stacks = nil;
        NSArray<AstryxWarmUpWindowSentinel *> *sentinels = nil;
        _noSpinAfterMount = YES;
        AstryxTabsHostView *host = [self hostSelecting:keys[k].UTF8String warm:warm stacks:&stacks sentinels:&sentinels];
        _noSpinAfterMount = NO;
        _mountOffWindow = NO;
        _barLaidOutOffWindow = NO;
        _startsUnsized = NO;
        UITabBarController *tabBar = [self tabBar];
        UITab *launch = tabBar.tabs[k + 1];
        // Before any run loop turn (no Core Animation commit yet): the launch tab is selected.
        XCTAssertTrue(tabBar.selectedTab == launch, @"%@ %@", keys[k], variant);
        [_window layoutIfNeeded];
        NSMutableArray<NSString *> *animations = [NSMutableArray array];
        AstryxGeometryAnimations(tabBar.tabBar.layer, animations);
        XCTAssertEqual(animations.count, 0u, @"nothing in the bar animates on the first build (%@ %@): %@", keys[k], variant, animations);
        // What is drawn from the first frame on (an animated pill moves on screen, not in its model frame), sampled every
        // 20 ms for 0.6 s, against what is drawn once settled.
        NSMutableArray<NSMapTable<UIView *, NSValue *> *> *samples = [NSMutableArray array];
        for (int sample = 0; sample < 30; sample++) {
          [self spin:0.02];
          [samples addObject:AstryxBarPresentedFrames(tabBar.tabBar)];
        }
        [self spin:0.3];
        NSMapTable<UIView *, NSValue *> *settled = AstryxBarPresentedFrames(tabBar.tabBar);
        NSMutableArray<NSString *> *moved = [NSMutableArray array];
        for (NSUInteger sample = 0; sample < samples.count && moved.count == 0; sample++) {
          for (UIView *view in samples[sample]) {
            NSValue *after = [settled objectForKey:view];
            if (after == nil) continue;
            CGRect a = [samples[sample] objectForKey:view].CGRectValue, b = after.CGRectValue;
            if (fabs(CGRectGetMidX(a) - CGRectGetMidX(b)) > 1 || fabs(CGRectGetWidth(a) - CGRectGetWidth(b)) > 1) {
              [moved addObject:[NSString stringWithFormat:@"%@ %@ settles at %@ (at %lu ms)", NSStringFromClass(view.class), NSStringFromCGRect(a), NSStringFromCGRect(b), (unsigned long)(sample + 1) * 20]];
            }
          }
        }
        // The selection pill is drawn on the launch tab from the first frame: nothing in the bar slides.
        XCTAssertEqual(moved.count, 0u, @"no tab bar view moves on screen after the first frame (%@ %@): %@", keys[k], variant, moved);
        XCTAssertTrue(tabBar.selectedTab == launch, @"%@ %@", keys[k], variant);
        XCTAssertEqual(sentinels[0].windowEntries, 0, @"the first tab was not shown (%@ %@)", keys[k], variant);
        [host removeFromSuperview];
        [self spin:0.1];
      }
    }
  }
}

- (void)testTheFirstTabAsTheLaunchTabIsUnchanged
{
  if (@available(iOS 18.0, *)) {
    NSArray<AstryxStackHostView *> *stacks = nil;
    NSArray<AstryxWarmUpWindowSentinel *> *sentinels = nil;
    AstryxTabsHostView *host = [self hostSelecting:"a" warm:YES stacks:&stacks sentinels:&sentinels];
    UITabBarController *tabBar = [self tabBar];
    XCTAssertEqual(tabBar.tabs.count, 3u);
    XCTAssertTrue(tabBar.selectedTab == tabBar.tabs[0]);
    XCTAssertEqual(tabBar.selectedViewController, stacks[0].surface.stackNavigationController);
    XCTAssertGreaterThan(sentinels[0].windowEntries, 0);
    XCTAssertEqual(sentinels[1].windowEntries, 0, @"the other tabs are not shown");
    XCTAssertEqual(sentinels[2].windowEntries, 0);
    [host removeFromSuperview];
  }
}

@end
