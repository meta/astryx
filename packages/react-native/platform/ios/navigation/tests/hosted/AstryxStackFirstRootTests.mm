// Copyright (c) Meta Platforms, Inc. and affiliates.

// A nested stack inside a full-screen modal route shows its root while the route is still being presented (App visual
// QA, iOS 26.2: every Showcase app opened from the Apps grid drew only its page colour for ~400 ms). The stack's
// navigation controller joins the route's controller during the presentation, and UIKit hands that child the
// presentation's transition coordinator; the host used to read it as its own push or pop and put the root in only after
// the slide-up. Now only the navigation controller's OWN transition defers a change, and an ancestor's defers only an
// animated one:
// - the root is in the stack, and its view in the window, the moment the host reaches the window mid-presentation, and
//   before the presentation's completion runs;
// - a push routed while the route is still being presented waits for the presentation, then goes in;
// - a change routed during the stack's own animated push waits for that push (no concurrent push), then goes in.
// Hosted (presentation needs an app window). Simulator evidence only.
#import <XCTest/XCTest.h>

#import "../../AstryxStackHostView.h"
#import "../../AstryxStackHostSurfaceView.h"
#import "../../AstryxStackScreenView.h"
#import "../../AstryxStackScreenSurfaceView.h"
#import <React/RCTMountingTransactionObserving.h>

#include <react/renderer/components/AstryxPlatformSpec/Props.h>
#include <react/renderer/mounting/MountingTransaction.h>

using namespace facebook::react;

@interface AstryxStackFirstRootTests : XCTestCase
@end

@implementation AstryxStackFirstRootTests {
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
  if (_root.presentedViewController != nil) [_root dismissViewControllerAnimated:NO completion:nil];
  _window.hidden = YES;
  _window = nil;
  [super tearDown];
}

- (void)spin:(NSTimeInterval)seconds
{
  [[NSRunLoop mainRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:seconds]];
}

/** Runs the main run loop in short steps until `condition` holds or `timeout` passes; returns whether it held. */
- (BOOL)spinUntil:(BOOL (^)(void))condition timeout:(NSTimeInterval)timeout
{
  NSDate *end = [NSDate dateWithTimeIntervalSinceNow:timeout];
  while (!condition()) {
    if ([end timeIntervalSinceNow] <= 0) return NO;
    [[NSRunLoop mainRunLoop] runMode:NSDefaultRunLoopMode beforeDate:[NSDate dateWithTimeIntervalSinceNow:0.002]];
  }
  return YES;
}

/** The end of one mount transaction, as React Native's mounting manager calls it on every observer. */
- (void)didMount:(AstryxStackHostView *)host
{
  MountingTransaction transaction{1, 1, {}, {}};
  [(id<RCTMountingTransactionObserving>)host mountingTransactionDidMount:transaction withSurfaceTelemetry:SurfaceTelemetry{}];
}

- (AstryxStackScreenView *)screenWithKey:(NSString *)key frame:(CGRect)frame
{
  AstryxStackScreenView *screen = [[AstryxStackScreenView alloc] initWithFrame:frame];
  auto props = std::make_shared<AstryxStackScreenProps>();
  props->routeKey = std::string(key.UTF8String);
  props->active = true;
  [screen updateProps:props oldProps:std::make_shared<const AstryxStackScreenProps>()];
  return screen;
}

/** A full-screen modal route holding a stack host with one screen (the router's root), not yet presented. */
- (UIViewController *)routeWithStack:(AstryxStackHostView *__autoreleasing *)stackOut root:(AstryxStackScreenView *__autoreleasing *)rootOut
{
  UIViewController *route = [UIViewController new];
  route.modalPresentationStyle = UIModalPresentationFullScreen;
  route.view.frame = _window.bounds;
  AstryxStackHostView *stack = [[AstryxStackHostView alloc] initWithFrame:route.view.bounds];
  stack.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
  AstryxStackScreenView *root = [self screenWithKey:@"root" frame:route.view.bounds];
  [stack mountChildComponentView:root index:0];
  [route.view addSubview:stack];
  *stackOut = stack;
  *rootOut = root;
  return route;
}

- (void)testRootIsInTheStackWhileTheModalRouteIsPresented
{
  AstryxStackHostView *stack = nil;
  AstryxStackScreenView *root = nil;
  UIViewController *route = [self routeWithStack:&stack root:&root];
  UINavigationController *navigation = stack.surface.stackNavigationController;
  __block BOOL completed = NO;
  __block BOOL rootInStackAtCompletion = NO;
  __block BOOL rootInWindowAtCompletion = NO;
  [_root presentViewController:route animated:YES completion:^{
    rootInStackAtCompletion = [navigation.viewControllers containsObject:root.surface.controller];
    rootInWindowAtCompletion = root.surface.controller.view.window != nil;
    completed = YES;
  }];
  // The first moment the host is in the window: the presentation is still running.
  XCTAssertTrue([self spinUntil:^BOOL { return stack.window != nil || completed; } timeout:3]);
  XCTAssertFalse(completed, @"the host reached the window only after the presentation completed: the test proves nothing");
  XCTAssertNotNil(navigation.transitionCoordinator, @"the stack's navigation controller reads the presentation's coordinator");
  XCTAssertEqual(navigation.viewControllers.count, 1u);
  XCTAssertEqualObjects(navigation.viewControllers.firstObject, root.surface.controller,
                        @"the root goes into the stack as the host joins the presented route, not after the slide-up");
  // Its view is in the window by the next layout of the presentation (UIKit adds the top controller's view on layout).
  XCTAssertTrue([self spinUntil:^BOOL { return root.surface.controller.view.window != nil || completed; } timeout:3]);
  XCTAssertNotNil(root.surface.controller.view.window, @"the root's view is in the window during the presentation");
  XCTAssertTrue([self spinUntil:^BOOL { return completed; } timeout:3]);
  XCTAssertTrue(rootInStackAtCompletion, @"the root is in the stack before the presentation's completion runs");
  XCTAssertTrue(rootInWindowAtCompletion, @"the root's view is in the window before the presentation's completion runs");
}

- (void)testPushRoutedWhileTheRouteIsPresentedWaitsForThePresentation
{
  AstryxStackHostView *stack = nil;
  AstryxStackScreenView *root = nil;
  UIViewController *route = [self routeWithStack:&stack root:&root];
  UINavigationController *navigation = stack.surface.stackNavigationController;
  __block BOOL completed = NO;
  [_root presentViewController:route animated:YES completion:^{
    completed = YES;
  }];
  XCTAssertTrue([self spinUntil:^BOOL { return stack.window != nil || completed; } timeout:3]);
  XCTAssertFalse(completed);
  AstryxStackScreenView *detail = [self screenWithKey:@"detail" frame:route.view.bounds];
  [stack mountChildComponentView:detail index:1];
  [self didMount:stack];
  // An animated push never runs under the ancestor's presentation.
  XCTAssertEqual(navigation.viewControllers.count, 1u);
  XCTAssertTrue([self spinUntil:^BOOL { return completed; } timeout:3]);
  XCTAssertTrue([self spinUntil:^BOOL { return navigation.viewControllers.count == 2 && navigation.transitionCoordinator == nil; } timeout:3],
                @"the push goes in once the presentation ends");
  XCTAssertEqualObjects(navigation.topViewController, detail.surface.controller);
}

- (void)testChangeDuringTheStacksOwnPushWaitsForThePush
{
  AstryxStackHostView *stack = [[AstryxStackHostView alloc] initWithFrame:_root.view.bounds];
  AstryxStackScreenView *root = [self screenWithKey:@"root" frame:_root.view.bounds];
  [stack mountChildComponentView:root index:0];
  [_root.view addSubview:stack];
  UINavigationController *navigation = stack.surface.stackNavigationController;
  XCTAssertTrue([self spinUntil:^BOOL { return navigation.viewControllers.count == 1 && navigation.transitionCoordinator == nil; } timeout:3]);
  [self spin:0.2];
  AstryxStackScreenView *second = [self screenWithKey:@"second" frame:_root.view.bounds];
  [stack mountChildComponentView:second index:1];
  [self didMount:stack];
  XCTAssertNotNil(navigation.transitionCoordinator, @"the push animates (the stack is on screen)");
  AstryxStackScreenView *third = [self screenWithKey:@"third" frame:_root.view.bounds];
  [stack mountChildComponentView:third index:2];
  [self didMount:stack];
  // No concurrent push: the third waits for the second's push to end.
  XCTAssertEqual(navigation.viewControllers.count, 2u);
  XCTAssertTrue([self spinUntil:^BOOL { return navigation.viewControllers.count == 3 && navigation.transitionCoordinator == nil; } timeout:4]);
  XCTAssertEqualObjects(navigation.topViewController, third.surface.controller);
}

@end
