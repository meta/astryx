// Copyright (c) Meta Platforms, Inc. and affiliates.

// The modal host's hand-down (ios/modal/AstryxModalHandDown.mm) in a real window: plain controllers stand in for the
// modal hosts' windows. Closing a lower window must bring the windows above back — a page sheet included (the case a
// simulator round caught: the sheet never came back) — keep what the closing window presented out, and keep the order.
// Hosted (an app window is needed to present). Simulator evidence only.
#import <XCTest/XCTest.h>
#import <objc/runtime.h>

#import <AstryxPlatform/AstryxModalHandDown.h>

/** A controller that reports whether its disappearance happened during a hand-down (as the presentation host checks). */
@interface AstryxHandDownWatchingController : UIViewController
@property (nonatomic) BOOL disappearedWhileHandingDown;
@property (nonatomic) BOOL endBlockRan;
/** The block ran with the mark already cleared (as the presentation host's deferred disappearance requires). */
@property (nonatomic) BOOL markClearedInBlock;
/** Times the controller reported itself gone (the presentation host's onDismissed path), as the host decides it. */
@property (nonatomic) NSInteger goneReports;
@end

@implementation AstryxHandDownWatchingController
- (void)viewDidDisappear:(BOOL)animated
{
  [super viewDidDisappear:animated];
  if (AstryxModalIsHandingDown(self)) {
    self.disappearedWhileHandingDown = YES;
    __weak AstryxHandDownWatchingController *weakSelf = self;
    AstryxModalWhenHandDownEnds(self, ^{
      AstryxHandDownWatchingController *controller = weakSelf;
      controller.endBlockRan = YES;
      controller.markClearedInBlock = !AstryxModalIsHandingDown(controller);
      // The presentation host's rule: not presented again and no longer handing down → gone (onDismissed), once.
      if (controller.presentingViewController == nil && !AstryxModalIsHandingDown(controller)) controller.goneReports += 1;
    });
  }
}
@end

@interface AstryxModalHandDownTests : XCTestCase <UIAdaptivePresentationControllerDelegate>
@end

@implementation AstryxModalHandDownTests {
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
  [_root dismissViewControllerAnimated:NO completion:nil];
  [self spin:0.3];
  _window.hidden = YES;
  _window = nil;
  [super tearDown];
}

- (void)spin:(NSTimeInterval)seconds
{
  [NSRunLoop.mainRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:seconds]];
}

- (UIViewController *)present:(UIModalPresentationStyle)style from:(UIViewController *)presenter
{
  UIViewController *controller = [UIViewController new];
  controller.modalPresentationStyle = style;
  XCTestExpectation *shown = [self expectationWithDescription:@"presented"];
  [presenter presentViewController:controller animated:NO completion:^{
    [shown fulfill];
  }];
  [self waitForExpectations:@[ shown ] timeout:5];
  return controller;
}

- (AstryxModalHandDownHooks *)hooksForHosts:(NSArray<UIViewController *> *)hosts again:(NSMutableArray *)again ended:(NSMutableArray *)ended
{
  AstryxModalHandDownHooks *hooks = [AstryxModalHandDownHooks new];
  hooks.isHost = ^BOOL(UIViewController *controller) {
    return [hosts containsObject:controller];
  };
  hooks.willPresentAgain = ^(UIViewController *controller) {
    [again addObject:controller];
  };
  hooks.ended = ^(UIViewController *controller) {
    [ended addObject:controller];
  };
  return hooks;
}

- (void)close:(UIViewController *)closing hooks:(AstryxModalHandDownHooks *)hooks
{
  XCTestExpectation *closed = [self expectationWithDescription:@"closed"];
  AstryxModalCloseWindow(closing, YES, hooks, ^(void (^done)(void)) {
    [closing dismissViewControllerAnimated:NO completion:done];
  }, ^{
    [closed fulfill];
  });
  [self waitForExpectations:@[ closed ] timeout:5];
  [self spin:1.0];
}

- (void)testClosingTheLowerWindowBringsAPageSheetAboveItBack
{
  UIViewController *lower = [self present:UIModalPresentationOverFullScreen from:_root];
  UIViewController *sheet = [self present:UIModalPresentationPageSheet from:lower];
  NSMutableArray *again = [NSMutableArray array];
  NSMutableArray *ended = [NSMutableArray array];
  AstryxModalHandDownCounts counts;
  XCTestExpectation *closed = [self expectationWithDescription:@"closed"];
  counts = AstryxModalCloseWindow(lower, YES, [self hooksForHosts:@[ lower, sheet ] again:again ended:ended], ^(void (^done)(void)) {
    XCTFail(@"not a direct close");
  }, ^{
    [closed fulfill];
  });
  [self waitForExpectations:@[ closed ] timeout:5];
  [self spin:1.0];
  XCTAssertEqual(counts.survivors, 1u);
  XCTAssertNil(lower.presentingViewController, @"the closing window is gone");
  XCTAssertEqual(sheet.presentingViewController, _root, @"the page sheet is presented again from the root");
  XCTAssertEqualObjects(again, @[ sheet ]);
  XCTAssertEqual(ended.count, 0u);
  for (UIView *subview in _window.subviews) XCTAssertFalse([NSStringFromClass(subview.class) containsString:@"Replicant"] && subview.alpha > 0.01, @"a snapshot is left on screen");
}

- (void)testWhatTheClosingWindowPresentedGoesWithIt
{
  UIViewController *lower = [self present:UIModalPresentationOverFullScreen from:_root];
  UIViewController *owned = [self present:UIModalPresentationOverFullScreen from:lower];
  NSMutableArray *again = [NSMutableArray array];
  NSMutableArray *ended = [NSMutableArray array];
  [self close:lower hooks:[self hooksForHosts:@[ lower ] again:again ended:ended]];
  XCTAssertNil(lower.presentingViewController);
  XCTAssertNil(owned.presentingViewController, @"an alert the closing window showed goes with it");
  XCTAssertNil(_root.presentedViewController);
  XCTAssertEqual(again.count, 0u);
}

- (void)testEverySurvivorGetsItsPresentationDelegateBack
{
  UIViewController *lower = [self present:UIModalPresentationOverFullScreen from:_root];
  UIViewController *upper = [self present:UIModalPresentationOverFullScreen from:lower];
  UIViewController *sheet = [self present:UIModalPresentationPageSheet from:upper];
  // Not a modal-host window (another library's sheet, presented over a surviving window): its delegate must still come
  // back. (A non-host sheet directly over the closing window is that window's own and goes with it.)
  id<UIAdaptivePresentationControllerDelegate> delegate = (id<UIAdaptivePresentationControllerDelegate>)self;
  sheet.presentationController.delegate = delegate;
  [self close:lower hooks:[self hooksForHosts:@[ lower, upper ] again:[NSMutableArray array] ended:[NSMutableArray array]]];
  XCTAssertEqual(upper.presentingViewController, _root);
  XCTAssertEqual(sheet.presentingViewController, upper);
  XCTAssertEqual(sheet.presentationController.delegate, delegate);
}

- (void)testSurvivorsKeepTheirOrderWithWhatTheyPresented
{
  UIViewController *lower = [self present:UIModalPresentationOverFullScreen from:_root];
  UIViewController *upper = [self present:UIModalPresentationOverFullScreen from:lower];
  UIViewController *upperAlert = [self present:UIModalPresentationOverFullScreen from:upper];
  NSMutableArray *again = [NSMutableArray array];
  NSMutableArray *ended = [NSMutableArray array];
  [self close:lower hooks:[self hooksForHosts:@[ lower, upper ] again:again ended:ended]];
  XCTAssertEqual(upper.presentingViewController, _root);
  XCTAssertEqual(upperAlert.presentingViewController, upper, @"what the surviving window presented comes back over it");
  XCTAssertEqualObjects(again, @[ upper ], @"only modal-host windows get the host hook");
}

- (void)testARefusedPresentationEndsTheSurvivorAndTheCoverComesOff
{
  UIViewController *lower = [self present:UIModalPresentationOverFullScreen from:_root];
  UIViewController *upper = [self present:UIModalPresentationOverFullScreen from:lower];
  NSMutableArray *again = [NSMutableArray array];
  NSMutableArray *ended = [NSMutableArray array];
  AstryxModalHandDownHooks *hooks = [self hooksForHosts:@[ lower, upper ] again:again ended:ended];
  UIWindow *window = _window;
  UIViewController *root = _root;
  // Just before the re-present, take the presenter out of the window: UIKit refuses the presentation (its completion
  // never runs). The run must end the survivor and take its cover off.
  hooks.willPresentAgain = ^(UIViewController *controller) {
    [again addObject:controller];
    [root.view removeFromSuperview];
  };
  [self close:lower hooks:hooks];
  [self spin:1.5];
  XCTAssertEqualObjects(ended, @[ upper ], @"the refused survivor is reported ended");
  for (UIView *subview in window.subviews) XCTAssertFalse([NSStringFromClass(subview.class) containsString:@"Replicant"] && subview.alpha > 0.01, @"the cover is off");
}

- (void)testReactNativesPresentedFlagIsWhereTheModalHostResetsIt
{
  // AstryxModalHostView resets React Native's `_isPresented` (RCTModalHostViewComponentView) when a window ends: pinned
  // so a React Native change to that ivar fails here, not silently on a device.
  Class modalHost = NSClassFromString(@"RCTModalHostViewComponentView");
  XCTAssertNotNil(modalHost);
  Ivar ivar = class_getInstanceVariable(modalHost, "_isPresented");
  XCTAssertTrue(ivar != NULL, @"RCTModalHostViewComponentView._isPresented");
  if (ivar != NULL) XCTAssertEqual(strcmp(ivar_getTypeEncoding(ivar), @encode(BOOL)), 0);
}

- (void)testTwoPageSheetsAndAnAlertAboveAClosingWindowComeBackInOrder
{
  UIViewController *lower = [self present:UIModalPresentationOverFullScreen from:_root];
  UIViewController *first = [self present:UIModalPresentationPageSheet from:lower];
  UIViewController *second = [self present:UIModalPresentationPageSheet from:first];
  UIAlertController *alert = [UIAlertController alertControllerWithTitle:@"Over the sheets" message:nil preferredStyle:UIAlertControllerStyleAlert];
  [alert addAction:[UIAlertAction actionWithTitle:@"OK" style:UIAlertActionStyleDefault handler:nil]];
  XCTestExpectation *shown = [self expectationWithDescription:@"alert"];
  [second presentViewController:alert animated:NO completion:^{
    [shown fulfill];
  }];
  [self waitForExpectations:@[ shown ] timeout:5];
  NSMutableArray *again = [NSMutableArray array];
  NSMutableArray *ended = [NSMutableArray array];
  [self close:lower hooks:[self hooksForHosts:@[ lower, first, second ] again:again ended:ended]];
  XCTAssertNil(lower.presentingViewController);
  XCTAssertEqual(first.presentingViewController, _root, @"the first page sheet comes back from the root");
  XCTAssertEqual(second.presentingViewController, first, @"the second page sheet comes back over the first");
  XCTAssertEqual(alert.presentingViewController, second, @"the alert in the chain comes back over the second sheet");
  XCTAssertEqualObjects(again, (@[ first, second ]));
  XCTAssertEqual(ended.count, 0u);
}

- (void)testASurvivorsDisappearanceIsMarkedAsAHandDown
{
  UIViewController *lower = [self present:UIModalPresentationOverFullScreen from:_root];
  AstryxHandDownWatchingController *sheet = [AstryxHandDownWatchingController new];
  sheet.modalPresentationStyle = UIModalPresentationPageSheet;
  XCTestExpectation *shown = [self expectationWithDescription:@"sheet"];
  [lower presentViewController:sheet animated:NO completion:^{
    [shown fulfill];
  }];
  [self waitForExpectations:@[ shown ] timeout:5];
  // The sheet is a modal-host window (a non-host sheet directly over the closing window is that window's own and goes).
  [self close:lower hooks:[self hooksForHosts:@[ lower, sheet ] again:[NSMutableArray array] ended:[NSMutableArray array]]];
  XCTAssertTrue(sheet.disappearedWhileHandingDown, @"a presenter watching viewDidDisappear sees the hand-down");
  XCTAssertTrue(sheet.endBlockRan, @"its when-over block runs once it is presented again");
  XCTAssertEqual(sheet.goneReports, 0, @"presented again: never reported gone");
  XCTAssertFalse(AstryxModalIsHandingDown(sheet));
  XCTAssertEqual(sheet.presentingViewController, _root);
}

- (void)testASurvivorClosedByItsOwnerMidHandDownIsNotPresentedAgain
{
  UIViewController *lower = [self present:UIModalPresentationOverFullScreen from:_root];
  AstryxHandDownWatchingController *closed = [AstryxHandDownWatchingController new];
  closed.modalPresentationStyle = UIModalPresentationPageSheet;
  XCTestExpectation *shown = [self expectationWithDescription:@"sheet"];
  [lower presentViewController:closed animated:NO completion:^{
    [shown fulfill];
  }];
  [self waitForExpectations:@[ shown ] timeout:5];
  UIViewController *kept = [self present:UIModalPresentationPageSheet from:closed];
  NSMutableArray *again = [NSMutableArray array];
  NSMutableArray *ended = [NSMutableArray array];
  XCTestExpectation *done = [self expectationWithDescription:@"closed"];
  // The closing window's completion runs after the chain is dismissed and before survivors are presented again: the
  // owner closes the first survivor there (as JavaScript setting it not visible would).
  AstryxModalCloseWindow(lower, NO, [self hooksForHosts:@[ lower, closed, kept ] again:again ended:ended], ^(void (^d)(void)) {
    XCTFail(@"not a direct close");
  }, ^{
    AstryxModalCancelHandDown(closed);
    [done fulfill];
  });
  [self waitForExpectations:@[ done ] timeout:5];
  [self spin:1.0];
  XCTAssertNil(closed.presentingViewController, @"closed by its owner: not presented again");
  XCTAssertTrue(closed.endBlockRan, @"its when-over blocks still run");
  XCTAssertTrue(closed.markClearedInBlock, @"the mark is cleared before the blocks run (else the host would defer again)");
  XCTAssertEqual(closed.goneReports, 1, @"reported gone (onDismissed) exactly once");
  XCTAssertEqual(ended.count, 0u, @"no ended hook: the owner already handled the close");
  XCTAssertEqual(kept.presentingViewController, _root, @"the other survivor still comes back");
  XCTAssertEqualObjects(again, @[ kept ]);
}

- (void)testAPageSheetSurvivorComesBackWithinTheBound
{
  UIViewController *lower = [self present:UIModalPresentationOverFullScreen from:_root];
  UIViewController *sheet = [self present:UIModalPresentationPageSheet from:lower];
  CFTimeInterval start = CACurrentMediaTime();
  XCTestExpectation *back = [self expectationWithDescription:@"back"];
  AstryxModalHandDownHooks *hooks = [self hooksForHosts:@[ lower, sheet ] again:[NSMutableArray array] ended:[NSMutableArray array]];
  __block CFTimeInterval took = 0;
  hooks.willPresentAgain = ^(UIViewController *controller) {
    took = CACurrentMediaTime() - start;
    [back fulfill];
  };
  AstryxModalCloseWindow(lower, NO, hooks, ^(void (^d)(void)) {
    XCTFail(@"not a direct close");
  }, nil);
  [self waitForExpectations:@[ back ] timeout:5];
  // Known shortfall (measured on the simulator, iOS 26.2): ~450-470 ms per surviving page sheet — UIKit's own
  // non-animated page-sheet dismissal; a drawn (over-full-screen) window takes ~45 ms. The hard bound is the run's 1 s
  // watchdog; the measured time is logged for the record (target < 300 ms: a follow-up).
  NSLog(@"AstryxModalHandDownTests: page sheet presented again after %.0f ms", took * 1000);
  XCTAssertLessThanOrEqual(took, 1.0, @"within the hand-down's 1 s bound (took %.0f ms)", took * 1000);
}

- (void)testNothingAboveIsADirectClose
{
  UIViewController *only = [self present:UIModalPresentationOverFullScreen from:_root];
  __block BOOL direct = NO;
  XCTestExpectation *closed = [self expectationWithDescription:@"closed"];
  AstryxModalCloseWindow(only, NO, [self hooksForHosts:@[ only ] again:[NSMutableArray array] ended:[NSMutableArray array]], ^(void (^done)(void)) {
    direct = YES;
    [only dismissViewControllerAnimated:NO completion:done];
  }, ^{
    [closed fulfill];
  });
  [self waitForExpectations:@[ closed ] timeout:5];
  XCTAssertTrue(direct);
  XCTAssertNil(only.presentingViewController);
}

@end
