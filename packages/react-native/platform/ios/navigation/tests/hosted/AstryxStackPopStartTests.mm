// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxStackHost onPopStart on the LEAVING screen when UIKit starts a pop, before the transition runs.
// - the back button's pop (popViewControllerAnimated:, what UIKit's back button and its menu do): `button`, sent when
//   UIKit starts the transition (its willShow, at the layout pass after the call), the leaving screen still in the
//   window and the transition not yet drawn;
// - the VoiceOver escape: `key`;
// - an interactive pop (the edge / content swipe's began state, here a percent-driven interaction the test drives):
//   `gesture`, then `gestureCancel` when it is cancelled (popStart first);
// - a pop the router asked for (a reconcile) sends nothing.
// Hosted (the stack needs a window to animate). Simulator evidence only.
#import <XCTest/XCTest.h>

#import "../../AstryxStackHostView.h"
#import "../../AstryxStackHostSurfaceView.h"
#import "../../AstryxStackScreenView.h"
#import "../../AstryxStackScreenSurfaceView.h"
#import <React/RCTMountingTransactionObserving.h>

#include <react/renderer/components/AstryxPlatformSpec/Props.h>
#include <react/renderer/mounting/MountingTransaction.h>

using namespace facebook::react;

/** A plain slide, so the test can drive an interactive pop with a percent-driven interaction. */
@interface AstryxPopStartTestAnimator : NSObject <UIViewControllerAnimatedTransitioning>
@end

@implementation AstryxPopStartTestAnimator
- (NSTimeInterval)transitionDuration:(id<UIViewControllerContextTransitioning>)context
{
  return 0.3;
}
- (void)animateTransition:(id<UIViewControllerContextTransitioning>)context
{
  UIView *to = [context viewForKey:UITransitionContextToViewKey];
  UIView *from = [context viewForKey:UITransitionContextFromViewKey];
  if (to != nil) [context.containerView insertSubview:to atIndex:0];
  CGRect frame = from.frame;
  [UIView animateWithDuration:0.3
      animations:^{
        from.frame = CGRectOffset(frame, frame.size.width, 0);
      }
      completion:^(BOOL finished) {
        if (context.transitionWasCancelled) from.frame = frame;
        [context completeTransition:!context.transitionWasCancelled];
      }];
}
@end

/** Forwards the navigation controller's delegate calls to the host, making a pop interactive while `interaction` is set. */
@interface AstryxPopStartTestDelegate : NSProxy <UINavigationControllerDelegate>
@property (nonatomic, weak) id<UINavigationControllerDelegate> host;
@property (nonatomic, strong, nullable) UIPercentDrivenInteractiveTransition *interaction;
@end

@implementation AstryxPopStartTestDelegate
- (instancetype)initWithHost:(id<UINavigationControllerDelegate>)host
{
  _host = host;
  return self;
}
- (NSMethodSignature *)methodSignatureForSelector:(SEL)selector
{
  return [(NSObject *)_host methodSignatureForSelector:selector];
}
- (void)forwardInvocation:(NSInvocation *)invocation
{
  [invocation invokeWithTarget:_host];
}
- (BOOL)respondsToSelector:(SEL)selector
{
  if (selector == @selector(navigationController:animationControllerForOperation:fromViewController:toViewController:) ||
      selector == @selector(navigationController:interactionControllerForAnimationController:))
    return YES;
  return [_host respondsToSelector:selector];
}
- (id<UIViewControllerAnimatedTransitioning>)navigationController:(UINavigationController *)navigationController
                                  animationControllerForOperation:(UINavigationControllerOperation)operation
                                               fromViewController:(UIViewController *)fromVC
                                                 toViewController:(UIViewController *)toVC
{
  return _interaction != nil && operation == UINavigationControllerOperationPop ? [AstryxPopStartTestAnimator new] : nil;
}
- (id<UIViewControllerInteractiveTransitioning>)navigationController:(UINavigationController *)navigationController
                         interactionControllerForAnimationController:(id<UIViewControllerAnimatedTransitioning>)animationController
{
  return [animationController isKindOfClass:AstryxPopStartTestAnimator.class] ? _interaction : nil;
}
@end

@interface AstryxStackPopStartTests : XCTestCase
@end

@implementation AstryxStackPopStartTests {
  UIWindow *_window;
  UIViewController *_root;
  AstryxStackHostView *_stack;
  AstryxStackScreenView *_home;
  AstryxStackScreenView *_detail;
  NSMutableArray<NSString *> *_events;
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
  _events = [NSMutableArray array];

  _stack = [[AstryxStackHostView alloc] initWithFrame:_root.view.bounds];
  auto props = std::make_shared<AstryxStackHostProps>();
  props->navigatorKey = "stack";
  props->canPop = true;
  props->swipeEnabled = true;
  props->backEnabled = true;
  [_stack updateProps:props oldProps:std::make_shared<const AstryxStackHostProps>()];
  _home = [self screenWithKey:@"home"];
  _detail = [self screenWithKey:@"detail"];
  [_stack mountChildComponentView:_home index:0];
  [_root.view addSubview:_stack];
  [self didMount];
  UINavigationController *navigation = _stack.surface.stackNavigationController;
  XCTAssertTrue([self spinUntil:^BOOL { return navigation.viewControllers.count == 1 && navigation.transitionCoordinator == nil; } timeout:3]);
  [_stack mountChildComponentView:_detail index:1];
  [self didMount];
  XCTAssertTrue([self spinUntil:^BOOL { return navigation.viewControllers.count == 2 && navigation.transitionCoordinator == nil; } timeout:3]);
  [self spin:0.1];
  NSMutableArray<NSString *> *events = _events;
  _stack.surface.popEventHandler = ^(NSString *name, NSString *routeKey, NSString *source) {
    [events addObject:source != nil ? [NSString stringWithFormat:@"%@ %@ %@", name, routeKey, source] : [NSString stringWithFormat:@"%@ %@", name, routeKey]];
  };
}

- (void)tearDown
{
  _stack.surface.popEventHandler = nil;
  _window.hidden = YES;
  _window = nil;
  [super tearDown];
}

- (void)spin:(NSTimeInterval)seconds
{
  [[NSRunLoop mainRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:seconds]];
}

- (BOOL)spinUntil:(BOOL (^)(void))condition timeout:(NSTimeInterval)timeout
{
  NSDate *end = [NSDate dateWithTimeIntervalSinceNow:timeout];
  while (!condition()) {
    if ([end timeIntervalSinceNow] <= 0) return NO;
    [[NSRunLoop mainRunLoop] runMode:NSDefaultRunLoopMode beforeDate:[NSDate dateWithTimeIntervalSinceNow:0.002]];
  }
  return YES;
}

- (void)didMount
{
  MountingTransaction transaction{1, 1, {}, {}};
  [(id<RCTMountingTransactionObserving>)_stack mountingTransactionDidMount:transaction withSurfaceTelemetry:SurfaceTelemetry{}];
}

- (AstryxStackScreenView *)screenWithKey:(NSString *)key
{
  AstryxStackScreenView *screen = [[AstryxStackScreenView alloc] initWithFrame:_root.view.bounds];
  auto props = std::make_shared<AstryxStackScreenProps>();
  props->routeKey = std::string(key.UTF8String);
  props->active = true;
  [screen updateProps:props oldProps:std::make_shared<const AstryxStackScreenProps>()];
  return screen;
}

- (void)testTheBackButtonsPopIsAnnouncedOnTheLeavingScreenBeforeTheTransitionRuns
{
  UINavigationController *navigation = _stack.surface.stackNavigationController;
  __block BOOL leavingOnScreen = NO;
  NSMutableArray<NSString *> *events = _events;
  AstryxStackScreenView *detail = _detail;
  void (^record)(NSString *, NSString *, NSString *) = _stack.surface.popEventHandler;
  __block BOOL transitionRunning = NO;
  _stack.surface.popEventHandler = ^(NSString *name, NSString *routeKey, NSString *source) {
    leavingOnScreen = detail.surface.controller.view.window != nil;
    transitionRunning = navigation.transitionCoordinator != nil;
    record(name, routeKey, source);
  };
  [navigation popViewControllerAnimated:YES];
  XCTAssertTrue([self spinUntil:^BOOL { return events.count > 0; } timeout:2]);
  XCTAssertEqualObjects(events, (@[ @"popStart detail button" ]));
  XCTAssertTrue(transitionRunning, @"sent as the pop's transition starts");
  XCTAssertTrue(leavingOnScreen, @"the leaving screen is still in the window when popStart goes out");
  XCTAssertTrue([self spinUntil:^BOOL { return navigation.viewControllers.count == 1 && navigation.transitionCoordinator == nil; } timeout:3]);
  XCTAssertEqualObjects(events, (@[ @"popStart detail button" ]), @"one notice per pop");
}

- (void)testTheVoiceOverEscapeIsAKey
{
  UINavigationController *navigation = _stack.surface.stackNavigationController;
  [_stack.surface backRequestedFromScreen:_detail.surface source:@"escape"];
  NSMutableArray<NSString *> *events = _events;
  XCTAssertTrue([self spinUntil:^BOOL { return events.count > 0; } timeout:2]);
  XCTAssertEqualObjects(_events, (@[ @"popStart detail key" ]));
  XCTAssertTrue([self spinUntil:^BOOL { return navigation.viewControllers.count == 1 && navigation.transitionCoordinator == nil; } timeout:3]);
}

- (void)testAnInteractivePopIsAGestureAndItsCancelComesAfterIt
{
  UINavigationController *navigation = _stack.surface.stackNavigationController;
  AstryxPopStartTestDelegate *proxy = [[AstryxPopStartTestDelegate alloc] initWithHost:(id<UINavigationControllerDelegate>)_stack.surface];
  proxy.interaction = [UIPercentDrivenInteractiveTransition new];
  id<UINavigationControllerDelegate> original = navigation.delegate;
  navigation.delegate = proxy;
  [navigation popViewControllerAnimated:YES];
  XCTAssertTrue(navigation.transitionCoordinator.isInteractive, @"the test's pop is interactive, as the swipe's");
  NSMutableArray<NSString *> *events = _events;
  XCTAssertTrue([self spinUntil:^BOOL { return events.count > 0; } timeout:2]);
  XCTAssertEqualObjects(_events, (@[ @"popStart detail gesture" ]));
  [proxy.interaction updateInteractiveTransition:0.2];
  [self spin:0.05];
  [proxy.interaction cancelInteractiveTransition];
  XCTAssertTrue([self spinUntil:^BOOL { return navigation.transitionCoordinator == nil; } timeout:3]);
  [self spin:0.05];
  XCTAssertEqualObjects(_events, (@[ @"popStart detail gesture", @"gestureCancel detail" ]));
  XCTAssertEqual(navigation.viewControllers.count, 2u, @"the cancelled pop keeps the screen");
  navigation.delegate = original;
}

- (void)testARouterPopSendsNothing
{
  UINavigationController *navigation = _stack.surface.stackNavigationController;
  [_stack unmountChildComponentView:_detail index:1];
  [self didMount];
  XCTAssertTrue([self spinUntil:^BOOL { return navigation.viewControllers.count == 1 && navigation.transitionCoordinator == nil; } timeout:3]);
  [self spin:0.1];
  XCTAssertEqualObjects(_events, (@[]));
  // The next pop UIKit starts is announced again (the router's mark is gone); a new screen, as React mounts one.
  AstryxStackScreenView *again = [self screenWithKey:@"again"];
  [_stack mountChildComponentView:again index:1];
  [self didMount];
  XCTAssertTrue([self spinUntil:^BOOL { return navigation.viewControllers.count == 2 && navigation.transitionCoordinator == nil; } timeout:3]);
  [navigation popViewControllerAnimated:YES];
  NSMutableArray<NSString *> *events = _events;
  XCTAssertTrue([self spinUntil:^BOOL { return events.count > 0; } timeout:2]);
  XCTAssertEqualObjects(_events, (@[ @"popStart again button" ]));
}

@end
