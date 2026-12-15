// Copyright (c) Meta Platforms, Inc. and affiliates.

// No modal window outlives its owner (ios/modal/AstryxModalOwnerGone.mm): the platform's modal host
// (a subclass of React Native's Modal host that runs the guard from its own overrides; React Native's class itself is not
// changed at runtime), mounted in a real window and driven through its own props, unmounted while its window is
// up — at rest, while it enters, while it leaves, and recycled without ever leaving its superview. After each, no
// controller remains presented over the page, React Native's dismissal snapshot is gone and a tap on the page reaches
// the page. Hosted (presenting needs an app window). Simulator evidence only.
#import <XCTest/XCTest.h>

#import <AstryxPlatform/AstryxModalHandDown.h>
#import <AstryxPlatform/AstryxModalHostView.h>
#import <AstryxPlatform/AstryxModalOwnerGone.h>
#import <AstryxPlatform/AstryxViewControllerBoundary.h>
#import <React/RCTComponentViewProtocol.h>
#import <React/RCTModalHostViewComponentView.h>
#import <React/RCTViewComponentView.h>
#import <objc/runtime.h>

#include <react/renderer/components/FBReactNativeSpec/Props.h>

using namespace facebook::react;

static Props::Shared AstryxModalTestProps(bool visible, ModalHostViewAnimationType animation)
{
  auto props = std::make_shared<ModalHostViewProps>();
  props->visible = visible;
  props->transparent = true;
  props->animationType = animation;
  props->presentationStyle = ModalHostViewPresentationStyle::OverFullScreen;
  return props;
}

@interface AstryxModalOwnerGoneTests : XCTestCase
@end

@implementation AstryxModalOwnerGoneTests {
  UIWindow *_window;
  UIViewController *_root;
  UIView *_owner;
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
  // The owning view: a view of the page that holds the host (as a sheet's component holds its window).
  _owner = [[UIView alloc] initWithFrame:_root.view.bounds];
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
  [[NSRunLoop mainRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:seconds]];
}

/** Spins until nothing is presented over the page (or `timeout`); whether the page is uncovered. */
- (BOOL)pageUncoveredWithin:(NSTimeInterval)timeout
{
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:timeout];
  while (_root.presentedViewController != nil && deadline.timeIntervalSinceNow > 0) [self spin:0.02];
  return _root.presentedViewController == nil;
}

/** A host mounted in the owner and shown through its props; its window is up when this returns. */
- (RCTModalHostViewComponentView *)presentedHostOfClass:(Class)cls animation:(ModalHostViewAnimationType)animation waitForShown:(BOOL)wait
{
  RCTModalHostViewComponentView *host = [[cls alloc] initWithFrame:CGRectZero];
  [_owner addSubview:host];
  Props::Shared props = AstryxModalTestProps(true, animation);
  [host updateProps:props oldProps:props];
  UIViewController *controller = AstryxModalHostController(host);
  XCTAssertNotNil(controller);
  // React content in the window (a component view), as a drawn sheet's scrim and panel are.
  RCTViewComponentView *content = [[RCTViewComponentView alloc] initWithFrame:CGRectMake(0, 400, 390, 400)];
  [controller.view addSubview:content];
  if (wait) {
    NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:3];
    while ((controller.presentingViewController == nil || controller.isBeingPresented) && deadline.timeIntervalSinceNow > 0) [self spin:0.02];
    XCTAssertNotNil(controller.presentingViewController, @"the window is up");
  }
  return host;
}

- (void)assertPageTakesTapsAfter:(UIViewController *)controller
{
  XCTAssertNil(_root.presentedViewController, @"no window remains over the page");
  XCTAssertNil(controller.presentingViewController);
  for (UIView *subview in controller.view.subviews) {
    XCTAssertTrue([subview conformsToProtocol:@protocol(RCTComponentViewProtocol)], @"React Native's dismissal snapshot is gone");
  }
  UIView *hit = [_window hitTest:CGPointMake(195, 700) withEvent:nil];
  XCTAssertTrue(hit == _root.view || [hit isDescendantOfView:_root.view], @"a tap where the sheet was reaches the page");
}

- (void)checkUnmountWhileOpen:(Class)cls
{
  RCTModalHostViewComponentView *host = [self presentedHostOfClass:cls animation:ModalHostViewAnimationType::None waitForShown:YES];
  UIViewController *controller = AstryxModalHostController(host);
  [host removeFromSuperview];
  XCTAssertTrue([self pageUncoveredWithin:1.0]);
  [self assertPageTakesTapsAfter:controller];
}

- (void)testReactNativesModalHostIsNotChangedAtRuntime
{
  // No method of React Native's class is replaced (no installer); the platform's host overrides them in its subclass.
  XCTAssertNil(NSClassFromString(@"AstryxModalOwnerGoneInstaller"));
  for (NSString *name in @[ @"didMoveToSuperview", @"prepareForRecycle", @"invalidate" ]) {
    SEL selector = NSSelectorFromString(name);
    XCTAssertNotEqual(class_getInstanceMethod(AstryxModalHostView.class, selector), class_getInstanceMethod(RCTModalHostViewComponentView.class, selector), @"%@ is the platform host's own", name);
  }
}

- (void)testPlatformModalHostUnmountedWhileOpenTakesItsWindow
{
  [self checkUnmountWhileOpen:AstryxModalHostView.class];
}

- (void)checkUnmountMidEnter:(Class)cls
{
  RCTModalHostViewComponentView *host = [self presentedHostOfClass:cls animation:ModalHostViewAnimationType::Slide waitForShown:NO];
  UIViewController *controller = AstryxModalHostController(host);
  XCTAssertTrue(controller.isBeingPresented || controller.presentingViewController != nil, @"the window is entering");
  [host removeFromSuperview];
  XCTAssertTrue([self pageUncoveredWithin:2.0], @"gone once its entrance ends");
  [self assertPageTakesTapsAfter:controller];
}

- (void)testPlatformModalHostUnmountedWhileEnteringTakesItsWindow
{
  [self checkUnmountMidEnter:AstryxModalHostView.class];
}

- (void)checkUnmountMidExit:(Class)cls
{
  RCTModalHostViewComponentView *host = [self presentedHostOfClass:cls animation:ModalHostViewAnimationType::Slide waitForShown:YES];
  UIViewController *controller = AstryxModalHostController(host);
  Props::Shared hidden = AstryxModalTestProps(false, ModalHostViewAnimationType::Slide);
  [host updateProps:hidden oldProps:hidden];
  [host removeFromSuperview];
  XCTAssertTrue([self pageUncoveredWithin:2.0], @"gone once its exit ends");
  [self assertPageTakesTapsAfter:controller];
}

- (void)testPlatformModalHostUnmountedWhileLeavingTakesItsWindow
{
  [self checkUnmountMidExit:AstryxModalHostView.class];
}

- (void)testRecycledWithoutLeavingItsSuperviewTakesItsWindow
{
  // A host whose window React Native never dismissed (its own state says not presented): recycling takes the window.
  RCTModalHostViewComponentView *host = [self presentedHostOfClass:AstryxModalHostView.class animation:ModalHostViewAnimationType::None waitForShown:YES];
  UIViewController *controller = AstryxModalHostController(host);
  [host setValue:@NO forKey:@"isPresented"];
  [host prepareForRecycle];
  XCTAssertTrue([self pageUncoveredWithin:1.0]);
  [self assertPageTakesTapsAfter:controller];
}

- (void)testOwnerGoneWithNoWindowUpDoesNothing
{
  RCTModalHostViewComponentView *host = [[RCTModalHostViewComponentView alloc] initWithFrame:CGRectZero];
  [_owner addSubview:host];
  XCTAssertFalse(AstryxModalHostOwnerGone(host));
  [host removeFromSuperview];
  XCTAssertNil(_root.presentedViewController);
}

- (void)testUnmountingTheUpperWindowKeepsTheLowerOne
{
  RCTModalHostViewComponentView *lower = [self presentedHostOfClass:AstryxModalHostView.class animation:ModalHostViewAnimationType::None waitForShown:YES];
  RCTModalHostViewComponentView *upper = [self presentedHostOfClass:AstryxModalHostView.class animation:ModalHostViewAnimationType::None waitForShown:YES];
  UIViewController *lowerWindow = AstryxModalHostController(lower);
  UIViewController *upperWindow = AstryxModalHostController(upper);
  XCTAssertEqual(lowerWindow.presentedViewController, upperWindow, @"sibling windows stack");
  [upper removeFromSuperview];
  [self spin:0.8];
  XCTAssertNil(upperWindow.presentingViewController, @"the upper window is gone");
  XCTAssertEqual(_root.presentedViewController, lowerWindow, @"the lower window stays (its owner is still mounted)");
}

- (void)testUnmountingTheLowerWindowKeepsTheUpperOne
{
  RCTModalHostViewComponentView *lower = [self presentedHostOfClass:AstryxModalHostView.class animation:ModalHostViewAnimationType::None waitForShown:YES];
  RCTModalHostViewComponentView *upper = [self presentedHostOfClass:AstryxModalHostView.class animation:ModalHostViewAnimationType::None waitForShown:YES];
  UIViewController *lowerWindow = AstryxModalHostController(lower);
  UIViewController *upperWindow = AstryxModalHostController(upper);
  [lower removeFromSuperview];
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:3];
  while ((lowerWindow.presentingViewController != nil || _root.presentedViewController != upperWindow) && deadline.timeIntervalSinceNow > 0) [self spin:0.05];
  XCTAssertNil(lowerWindow.presentingViewController, @"the lower window is gone");
  XCTAssertEqual(_root.presentedViewController, upperWindow, @"the upper window is presented again in its place (hand-down)");
  // And it stays after the owner-gone bound passes (the guard does not take a window that was handed down).
  [self spin:1.0];
  XCTAssertEqual(_root.presentedViewController, upperWindow);
}

- (void)testAPresentationHostDeletedWhileItsWindowIsUpTakesIt
{
  // The guard every non-recycled host runs on deletion (AstryxPresentationHostView's invalidate): a plain presented
  // controller stands in for its window.
  UIViewController *window = [UIViewController new];
  window.modalPresentationStyle = UIModalPresentationOverFullScreen;
  XCTestExpectation *shown = [self expectationWithDescription:@"shown"];
  [_root presentViewController:window animated:NO completion:^{
    [shown fulfill];
  }];
  [self waitForExpectations:@[ shown ] timeout:3];
  XCTAssertTrue(AstryxWindowOwnerGone(window, NO, nil));
  XCTAssertTrue([self pageUncoveredWithin:1.0]);
  XCTAssertFalse(AstryxWindowOwnerGone(window, NO, nil), @"nothing left to take");
}

- (void)testAPresentationHostDeletedWhileItsWindowEntersTakesItAfterTheEntrance
{
  UIViewController *window = [UIViewController new];
  window.modalPresentationStyle = UIModalPresentationOverFullScreen;
  [_root presentViewController:window animated:YES completion:nil];
  XCTAssertTrue(AstryxWindowOwnerGone(window, NO, nil));
  XCTAssertTrue([self pageUncoveredWithin:2.5]);
}

- (void)testWithReactNativesIvarMissingTheGuardDoesNothing
{
  // A later React Native that renamed the controller ivar: the guard must not guess. It finds no controller, takes
  // nothing and leaves React Native's own behaviour as it is (here the window stays: React Native was told it is not
  // presented, so it does nothing either). Never a crash.
  RCTModalHostViewComponentView *host = [self presentedHostOfClass:AstryxModalHostView.class animation:ModalHostViewAnimationType::None waitForShown:YES];
  UIViewController *window = AstryxModalHostController(host);
  AstryxModalOwnerGoneSetControllerIvarNameForTesting("_astryxNoSuchIvar");
  XCTAssertNil(AstryxModalHostController(host));
  XCTAssertFalse(AstryxModalHostOwnerGone(host));
  [host setValue:@NO forKey:@"isPresented"];
  [host prepareForRecycle];
  [self spin:0.8];
  XCTAssertEqual(_root.presentedViewController, window, @"no-op: the guard took nothing");
  AstryxModalOwnerGoneSetControllerIvarNameForTesting(NULL);
  XCTAssertTrue(AstryxWindowOwnerGone(window, NO, nil), @"the real lookup is back (and this cleans up)");
  XCTAssertTrue([self pageUncoveredWithin:1.0]);
}

- (void)testAnOrphanBelowALiveWindowGoesInertAndLeavesAfterIt
{
  // React Native's own host (its dismissal would take everything above along): a live window presented above the
  // orphan stays up and interactive; the orphan neither shows nor takes touches, and goes once the live window closes.
  RCTModalHostViewComponentView *lower = [self presentedHostOfClass:RCTModalHostViewComponentView.class animation:ModalHostViewAnimationType::None waitForShown:YES];
  UIViewController *orphan = AstryxModalHostController(lower);
  UIViewController *live = [UIViewController new];
  live.modalPresentationStyle = UIModalPresentationOverFullScreen;
  UIButton *liveButton = [UIButton buttonWithType:UIButtonTypeSystem];
  liveButton.frame = CGRectMake(0, 600, 390, 200);
  [live.view addSubview:liveButton];
  XCTestExpectation *shown = [self expectationWithDescription:@"live window shown"];
  [orphan presentViewController:live animated:NO completion:^{
    [shown fulfill];
  }];
  [self waitForExpectations:@[ shown ] timeout:3];
  // The guard alone (React Native told it is not presented, so its own removal path stays out of it), run on React
  // Native's own class as the library's hosts run it, then recycled.
  [lower setValue:@NO forKey:@"isPresented"];
  AstryxModalHostOwnerGone(lower);
  [lower prepareForRecycle];
  [self spin:1.2];
  XCTAssertNotNil(live.presentingViewController, @"the live window above stays up");
  XCTAssertEqual([_window hitTest:CGPointMake(195, 700) withEvent:nil], liveButton, @"and takes touches");
  XCTAssertNotNil(orphan.presentingViewController, @"the orphan waits for it");
  XCTAssertTrue(orphan.view.hidden);
  XCTAssertFalse(orphan.view.userInteractionEnabled);
  XCTAssertTrue(orphan.view.accessibilityElementsHidden);
  XCTestExpectation *closed = [self expectationWithDescription:@"live window closed"];
  [orphan dismissViewControllerAnimated:NO completion:^{
    [closed fulfill];
  }];
  [self waitForExpectations:@[ closed ] timeout:3];
  // Tightened from 3 s: the orphan watch looks every 0.5 s.
  XCTAssertTrue([self pageUncoveredWithin:1.5], @"the orphan goes once nothing live is above it");
  [self assertPageTakesTapsAfter:orphan];
}

- (void)checkUpperThenLowerClosedTogether:(ModalHostViewAnimationType)animation
{
  // A leftover case: a replaced sheet leaves with its replacer, so the lower window is told to close while
  // the upper one's dismissal is still running. Both owners stay mounted. UIKit refused the lower dismissal, which then
  // never completed: the lower window stayed presented, invisible, taking every tap.
  RCTModalHostViewComponentView *lower = [self presentedHostOfClass:AstryxModalHostView.class animation:animation waitForShown:YES];
  RCTModalHostViewComponentView *upper = [self presentedHostOfClass:AstryxModalHostView.class animation:animation waitForShown:YES];
  UIViewController *lowerWindow = AstryxModalHostController(lower);
  Props::Shared hidden = AstryxModalTestProps(false, animation);
  [upper updateProps:hidden oldProps:hidden];
  [lower updateProps:hidden oldProps:hidden];
  // Tightened from 3 s: a slide-away (~0.5 s), or the hand-down's 1 s bound, plus slack.
  XCTAssertTrue([self pageUncoveredWithin:1.5], @"both windows leave");
  XCTAssertTrue(lower.superview != nil && upper.superview != nil, @"their owners are still mounted (no owner-gone guard involved)");
  [self assertPageTakesTapsAfter:lowerWindow];
}

- (void)testTheLowerWindowClosedWhileTheUpperOneLeavesGoesToo
{
  [self checkUpperThenLowerClosedTogether:ModalHostViewAnimationType::None];
}

- (void)testTheLowerWindowClosedWhileTheUpperOneSlidesAwayGoesToo
{
  [self checkUpperThenLowerClosedTogether:ModalHostViewAnimationType::Slide];
}

- (void)testTheUpperWindowClosedWhileTheLowerOneHandsItDownGoesToo
{
  // As logged on the simulator: the replaced sheet's (lower) window closes first, so the hand-down
  // starts presenting the replacer's (upper) window again; the upper one is closed in the same turn, owners mounted. It
  // must not be presented again: before, the hand-down re-presented it after its close, invisible and taking taps.
  RCTModalHostViewComponentView *lower = [self presentedHostOfClass:AstryxModalHostView.class animation:ModalHostViewAnimationType::None waitForShown:YES];
  RCTModalHostViewComponentView *upper = [self presentedHostOfClass:AstryxModalHostView.class animation:ModalHostViewAnimationType::None waitForShown:YES];
  UIViewController *upperWindow = AstryxModalHostController(upper);
  Props::Shared hidden = AstryxModalTestProps(false, ModalHostViewAnimationType::None);
  [lower updateProps:hidden oldProps:hidden];
  XCTAssertTrue(AstryxModalIsHandingDown(upperWindow), @"precondition: the upper window is being handed down");
  [upper updateProps:hidden oldProps:hidden];
  // Tightened from 3 s: a slide-away (~0.5 s), or the hand-down's 1 s bound, plus slack.
  XCTAssertTrue([self pageUncoveredWithin:1.5], @"both windows leave");
  [self spin:1.5];
  XCTAssertNil(_root.presentedViewController, @"and the upper one is not presented again after the hand-down");
  [self assertPageTakesTapsAfter:upperWindow];
}

/** A stand-in for a system picker: presented over the page, then dismissed with its animation (it is still leaving). */
- (UIViewController *)leavingPicker
{
  UIViewController *picker = [UIViewController new];
  XCTestExpectation *shown = [self expectationWithDescription:@"picker shown"];
  [_root presentViewController:picker animated:NO completion:^{
    [shown fulfill];
  }];
  [self waitForExpectations:@[ shown ] timeout:3];
  [_root dismissViewControllerAnimated:YES completion:nil];
  XCTAssertTrue(picker.isBeingDismissed, @"precondition: the picker is still leaving");
  return picker;
}

- (void)testASheetAskedForWhileAPickerLeavesPresentsOnceItHasLeft
{
  // The save sheet opens as the photo picker closes. Its window waits for the picker's dismissal,
  // then presents (before, UIKit refused or deferred it and the window came up late or empty).
  UIViewController *picker = [self leavingPicker];
  RCTModalHostViewComponentView *host = [[AstryxModalHostView alloc] initWithFrame:CGRectZero];
  [_owner addSubview:host];
  Props::Shared shown = AstryxModalTestProps(true, ModalHostViewAnimationType::None);
  [host updateProps:shown oldProps:shown];
  UIViewController *window = AstryxModalHostController(host);
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:3];
  // Up means presented and done presenting: UIKit sets presentedViewController as the (unanimated) presentation starts,
  // and isBeingPresented clears a run-loop turn later, so the wait covers both (one read right after the first was racy).
  while ((_root.presentedViewController != window || window.isBeingPresented) && deadline.timeIntervalSinceNow > 0) [self spin:0.05];
  XCTAssertNil(picker.presentingViewController, @"the picker has left");
  XCTAssertEqual(_root.presentedViewController, window, @"and the sheet's window is up, not lost");
  XCTAssertFalse(window.isBeingPresented);
}

- (void)testASheetClosedWhileItsPresentationWaitsIsNeverPresented
{
  [self leavingPicker];
  RCTModalHostViewComponentView *host = [[AstryxModalHostView alloc] initWithFrame:CGRectZero];
  [_owner addSubview:host];
  Props::Shared shown = AstryxModalTestProps(true, ModalHostViewAnimationType::None);
  [host updateProps:shown oldProps:shown];
  Props::Shared hidden = AstryxModalTestProps(false, ModalHostViewAnimationType::None);
  [host updateProps:hidden oldProps:hidden];
  [self spin:2.0];
  XCTAssertNil(_root.presentedViewController, @"closed before it could present: nothing comes up late");
}

- (void)testAPresentationForAnOwnerWaitsForALeavingPicker
{
  // The library's presenters (pickers, action sheets, the presentation host) follow the same rule.
  UIViewController *picker = [self leavingPicker];
  UIViewController *next = [UIViewController new];
  AstryxPresentForOwner(_root, next, nil, NO, nil);
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:3];
  while (_root.presentedViewController != next && deadline.timeIntervalSinceNow > 0) [self spin:0.05];
  XCTAssertNil(picker.presentingViewController);
  XCTAssertEqual(_root.presentedViewController, next, @"presented once the picker had left");
}

- (void)testADeferredPresentationWhoseOwnerLeftMeanwhileIsDroppedAndTheOwnerHearsIt
{
  // Review dc2682a0: the project that asked (its boundary) goes away while the picker leaves; nothing comes up later
  // over whatever is on screen, and the request fails instead of hanging.
  [self leavingPicker];
  UIViewController *next = [UIViewController new];
  __block BOOL failed = NO;
  @autoreleasepool {
    UIViewController *boundary = [UIViewController new];
    AstryxPresentForOwnerOrFail(_root, next, boundary, NO, nil, ^{
      failed = YES;
    });
    boundary = nil;
  }
  [self spin:2.0];
  XCTAssertNil(_root.presentedViewController, @"nothing presented after its owner left");
  XCTAssertTrue(failed, @"the owning view's request failed instead of waiting forever");
}

- (void)testAPresenterThatLeavesHandsItsDeferredPresentationToWhatItLeavesOnTop
{
  // The presenter itself was leaving when the presentation was asked for: once it has gone, the presentation goes on
  // what is on top beneath it (here the page), never on a controller out of the window hierarchy.
  UIViewController *leaving = [UIViewController new];
  XCTestExpectation *shown = [self expectationWithDescription:@"shown"];
  [_root presentViewController:leaving animated:NO completion:^{
    [shown fulfill];
  }];
  [self waitForExpectations:@[ shown ] timeout:3];
  [_root dismissViewControllerAnimated:YES completion:nil];
  XCTAssertTrue(leaving.isBeingDismissed);
  UIViewController *next = [UIViewController new];
  __block BOOL failed = NO;
  AstryxPresentForOwnerOrFail(leaving, next, nil, NO, nil, ^{
    failed = YES;
  });
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:3];
  while (_root.presentedViewController != next && deadline.timeIntervalSinceNow > 0) [self spin:0.05];
  XCTAssertEqual(_root.presentedViewController, next, @"presented on the page once the presenter had left");
  XCTAssertFalse(failed);
}

@end
