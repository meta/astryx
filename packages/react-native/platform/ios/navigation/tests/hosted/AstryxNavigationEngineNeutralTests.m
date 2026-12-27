// Copyright (c) Meta Platforms, Inc. and affiliates.

// The stack's engine-neutral halves compile and run with no React Native types: this file is plain Objective-C (no C++,
// so a React Native header reached from a neutral header would not compile here), imports only those headers and UIKit,
// and drives a stack the way another engine would — creating the views itself, handing the host its screens and
// setting props through the seam.
#import <UIKit/UIKit.h>
#import <XCTest/XCTest.h>

#import <AstryxPlatform/AstryxHeaderSlotSurfaceView.h>
#import <AstryxPlatform/AstryxStackHostSurfaceView.h>
#import <AstryxPlatform/AstryxStackScreenSurfaceView.h>
#import <AstryxPlatform/AstryxTabAccessorySurfaceView.h>
#import <AstryxPlatform/AstryxTabScreenSurfaceView.h>
#import <AstryxPlatform/AstryxTabsHostSurfaceView.h>
#import <AstryxPlatform/AstryxPresentationHostSurfaceView.h>

/** An engine's side of the stack and the tabs: records events and the layout it was given. */
@interface AstryxNeutralStackEngine : NSObject <AstryxStackHostEvents, AstryxStackScreenEvents, AstryxStackScreenLayoutHandler,
                                                AstryxTabsHostEvents, AstryxTabScreenEvents, AstryxTabScreenLayoutHandler>
@property (nonatomic) NSMutableArray<NSString *> *events;
@property (nonatomic) CGSize laidOutSize;
@end

@implementation AstryxNeutralStackEngine

- (instancetype)init
{
  if ((self = [super init])) _events = [NSMutableArray array];
  return self;
}

- (void)onWillShow:(NSString *)navigatorKey routeKey:(NSString *)routeKey animated:(BOOL)animated
{
  [_events addObject:[NSString stringWithFormat:@"willShow %@", routeKey]];
}

- (void)onDidShow:(NSString *)navigatorKey routeKey:(NSString *)routeKey animated:(BOOL)animated
{
  [_events addObject:[NSString stringWithFormat:@"didShow %@", routeKey]];
}

- (void)onGestureCancel:(NSString *)navigatorKey routeKey:(NSString *)routeKey {}
- (void)onPopStart:(NSString *)navigatorKey routeKey:(NSString *)routeKey source:(AstryxStackHostSeamStackPopStartEventSource)source {}
- (void)onNativePop:(NSString *)navigatorKey keys:(NSArray<NSString *> *)keys {}
- (void)onScreenDismissed:(NSString *)navigatorKey routeKey:(NSString *)routeKey {}
- (void)onBackPrevented:(NSString *)navigatorKey routeKey:(NSString *)routeKey source:(AstryxStackHostSeamStackBackPreventedEventSource)source {}
- (void)onBarItemPress:(NSString *)routeKey idValue:(NSString *)idValue {}
- (void)onMenuSelect:(NSString *)routeKey barItemId:(NSString *)barItemId menuItemId:(NSString *)menuItemId {}
- (void)onScreenInsetsChange:(NSString *)routeKey
                       width:(double)width
                      height:(double)height
                      insets:(AstryxStackScreenSeamInsetsEventInsets *)insets
                topBarBottom:(double)topBarBottom
             verticalBarEdge:(NSString *)verticalBarEdge
{
}
- (void)onBarEdge:(NSString *)routeKey barBottom:(double)barBottom {}
- (void)onSearchChange:(NSString *)routeKey text:(NSString *)text {}
- (void)onSearchFocus:(NSString *)routeKey {}
- (void)onSearchBlur:(NSString *)routeKey {}
- (void)onSearchCancel:(NSString *)routeKey {}
- (void)onSearchButtonPress:(NSString *)routeKey text:(NSString *)text {}
- (void)onScopeChange:(NSString *)routeKey index:(int32_t)index {}

- (BOOL)stackScreen:(AstryxStackScreenSurfaceView *)screen
       layoutAtSize:(CGSize)size
             insets:(UIEdgeInsets)insets
       windowOrigin:(CGPoint)windowOrigin
        originKnown:(BOOL)originKnown
{
  _laidOutSize = size;
  screen.subviews.firstObject.frame = CGRectMake(0, 0, size.width, size.height);
  return YES;
}

- (void)stackScreen:(AstryxStackScreenSurfaceView *)screen seedSize:(CGSize)size {}
- (void)stackScreen:(AstryxStackScreenSurfaceView *)screen predictedWindowOrigin:(CGPoint)windowOrigin {}
- (void)stackScreen:(AstryxStackScreenSurfaceView *)screen barEdgeRestsAt:(double)barBottom {}

- (void)onTabSelect:(NSString *)navigatorKey routeKey:(NSString *)routeKey reselected:(BOOL)reselected
{
  [_events addObject:[NSString stringWithFormat:@"tabSelect %@", routeKey]];
}
- (void)onTabLongPress:(NSString *)navigatorKey routeKey:(NSString *)routeKey {}
- (void)onScreenInsetsChange:(NSString *)routeKey width:(double)width height:(double)height insets:(AstryxTabScreenSeamInsetsEventInsets *)insets verticalBarEdge:(NSString *)verticalBarEdge {}
- (void)tabScreen:(AstryxTabScreenSurfaceView *)screen layoutAtSize:(CGSize)size
{
  screen.subviews.firstObject.frame = CGRectMake(0, 0, size.width, size.height);
}
- (void)tabScreen:(AstryxTabScreenSurfaceView *)screen seedSize:(CGSize)size {}
- (void)tabScreen:(AstryxTabScreenSurfaceView *)screen
    contentStacks:(NSUInteger *)stacks
            stack:(AstryxStackHostSurfaceView *__autoreleasing *)stack
    presentations:(NSUInteger *)presentations
           others:(NSUInteger *)others
{
  *others = screen.subviews.count;
}

@end

@interface AstryxNavigationEngineNeutralTests : XCTestCase
@end

@implementation AstryxNavigationEngineNeutralTests {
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
  _root = nil;
  [super tearDown];
}

- (BOOL)spinUntil:(BOOL (^)(void))condition timeout:(NSTimeInterval)timeout
{
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:timeout];
  while (!condition() && deadline.timeIntervalSinceNow > 0) {
    [NSRunLoop.mainRunLoop runMode:NSDefaultRunLoopMode beforeDate:[NSDate dateWithTimeIntervalSinceNow:0.02]];
  }
  return condition();
}

- (AstryxStackScreenSurfaceView *)screenWithKey:(NSString *)key engine:(AstryxNeutralStackEngine *)engine
{
  AstryxStackScreenSurfaceView *screen = [[AstryxStackScreenSurfaceView alloc] initWithFrame:CGRectZero];
  screen.eventSink = engine;
  screen.layoutHandler = engine;
  [screen addSubview:[UIView new]]; // the engine's content
  AstryxStackScreenHostSetRouteKey(screen, key);
  AstryxStackScreenHostSetTitle(screen, key);
  [screen didUpdateProps];
  return screen;
}

- (void)testTheSeamIsAdoptedByPlainViews
{
  XCTAssertTrue([AstryxStackHostSurfaceView conformsToProtocol:@protocol(AstryxStackHostHost)]);
  XCTAssertTrue([AstryxStackScreenSurfaceView conformsToProtocol:@protocol(AstryxStackScreenHost)]);
  XCTAssertTrue([AstryxHeaderSlotSurfaceView conformsToProtocol:@protocol(AstryxHeaderSlotHost)]);
  XCTAssertEqual([AstryxStackHostSurfaceView superclass], UIView.class);
  XCTAssertEqual([AstryxStackScreenSurfaceView superclass], UIView.class);
  XCTAssertEqual([AstryxHeaderSlotSurfaceView superclass], UIView.class);
  XCTAssertTrue([AstryxTabsHostSurfaceView conformsToProtocol:@protocol(AstryxTabsHostHost)]);
  XCTAssertTrue([AstryxTabScreenSurfaceView conformsToProtocol:@protocol(AstryxTabScreenHost)]);
  XCTAssertTrue([AstryxTabAccessorySurfaceView conformsToProtocol:@protocol(AstryxTabAccessoryHost)]);
  XCTAssertEqual([AstryxTabsHostSurfaceView superclass], UIView.class);
  XCTAssertEqual([AstryxTabScreenSurfaceView superclass], UIView.class);
  XCTAssertEqual([AstryxTabAccessorySurfaceView superclass], UIView.class);
  XCTAssertTrue([AstryxPresentationHostSurfaceView conformsToProtocol:@protocol(AstryxPresentationHostHost)]);
  XCTAssertEqual([AstryxPresentationHostSurfaceView superclass], UIView.class);
  AstryxPresentationHostSurfaceView *presentation = [AstryxPresentationHostSurfaceView new];
  XCTAssertTrue(presentation.isModal, @"the spec's defaults");
  XCTAssertTrue(presentation.canDismiss);
  XCTAssertFalse(presentation.isPresented);
  XCTAssertFalse(presentation.isPlaced, @"not in a page until the engine places it");
  XCTAssertNotNil(presentation.contentView);
  XCTAssertNil([presentation hitTest:CGPointZero withEvent:nil], @"never a touch target");
}

/** Another engine's tabs: two tabs handed over in one batch become the tab bar controller's two tabs, the router's
 *  selection applies, and tear-down releases them. */
- (void)testAnEngineDrivesTabsWithoutReactNative
{
  AstryxNeutralStackEngine *engine = [AstryxNeutralStackEngine new];
  AstryxTabsHostSurfaceView *host = [[AstryxTabsHostSurfaceView alloc] initWithFrame:_root.view.bounds];
  host.eventSink = engine;
  AstryxTabsHostHostSetNavigatorKey(host, @"tabs");
  AstryxTabsHostHostSetSelectedRouteKey(host, @"b");
  [host didUpdateProps];
  NSMutableArray<AstryxTabScreenSurfaceView *> *screens = [NSMutableArray array];
  [host beginContentChanges];
  for (NSString *key in @[ @"a", @"b" ]) {
    AstryxTabScreenSurfaceView *screen = [[AstryxTabScreenSurfaceView alloc] initWithFrame:CGRectZero];
    screen.eventSink = engine;
    screen.layoutHandler = engine;
    [screen addSubview:[UIView new]]; // the engine's content
    AstryxTabScreenHostSetRouteKey(screen, key);
    AstryxTabScreenHostSetTitle(screen, key.uppercaseString);
    [screen didUpdateProps];
    [host insertScreen:screen atChildIndex:(NSInteger)screens.count];
    [screens addObject:screen];
  }
  [_root.view addSubview:host];
  [host endContentChanges];
  UITabBarController *tabBar = nil;
  for (UIViewController *child in _root.childViewControllers) {
    if ([child isKindOfClass:UITabBarController.class]) tabBar = (UITabBarController *)child;
  }
  XCTAssertNotNil(tabBar, @"the host joins the controller above it");
  XCTAssertTrue([self spinUntil:^BOOL { return tabBar.selectedViewController == screens[1].tabViewController; } timeout:3],
                @"the router's selection applies");
  XCTAssertEqualObjects(screens[0].buttonTitle, @"A");
  [host tearDown];
  for (AstryxTabScreenSurfaceView *screen in screens) [screen releaseController];
  XCTAssertNil(screens[0].tabViewController, @"released");
}

/** Another engine's stack: two screens handed over, the push runs, the events and the layout reach the engine. */
- (void)testAnEngineDrivesAStackWithoutReactNative
{
  AstryxNeutralStackEngine *engine = [AstryxNeutralStackEngine new];
  AstryxStackHostSurfaceView *host = [[AstryxStackHostSurfaceView alloc] initWithFrame:_root.view.bounds];
  host.eventSink = engine;
  AstryxStackHostHostSetNavigatorKey(host, @"neutral");
  AstryxStackHostHostSetSwipeEnabled(host, YES);
  AstryxStackHostHostSetCanPop(host, YES);
  [host didUpdateProps];
  [_root.view addSubview:host];

  AstryxStackScreenSurfaceView *home = [self screenWithKey:@"home" engine:engine];
  [host insertScreen:home atIndex:0];
  [host contentDidChange];
  UINavigationController *navigation = host.stackNavigationController;
  XCTAssertEqual(navigation.parentViewController, _root, @"the host joins the controller above it");
  XCTAssertEqualObjects(navigation.viewControllers, @[ home.controller ]);
  XCTAssertTrue([self spinUntil:^BOOL { return engine.laidOutSize.width > 0; } timeout:3], @"the screen's layout reaches the engine");
  XCTAssertEqualWithAccuracy(engine.laidOutSize.width, _root.view.bounds.size.width, 0.5);

  AstryxStackScreenSurfaceView *detail = [self screenWithKey:@"detail" engine:engine];
  [host insertScreen:detail atIndex:1];
  [host contentDidChange];
  XCTAssertTrue([self spinUntil:^BOOL { return navigation.topViewController == detail.controller && navigation.transitionCoordinator == nil; } timeout:3]);
  XCTAssertTrue([engine.events containsObject:@"didShow detail"], @"%@", engine.events);
  XCTAssertTrue(host.hasScreenBelowTop);

  [host removeScreen:detail];
  [detail engineDidDeleteScreen];
  AstryxStackScreenHostSetActive(home, YES);
  [host contentDidChange];
  XCTAssertTrue([self spinUntil:^BOOL { return navigation.topViewController == home.controller && navigation.transitionCoordinator == nil; } timeout:3]);
  [host tearDown];
  XCTAssertNil(home.controller, @"tear-down releases every screen's controller");
}

@end
