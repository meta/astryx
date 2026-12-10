// Copyright (c) Meta Platforms, Inc. and affiliates.

// A live light/dark switch under a presentation host's controller (AstryxPresentationViewController), in a real window.
// React Native learns of a switch only from its root view: RCTSurfaceHostingView's traitCollectionDidChange posts
// RCTUserInterfaceStyleDidChangeNotification, which React Native's Appearance module (`Appearance`, `useColorScheme`)
// turns into an event. UIKit takes a full-screen presenter's view out of the window, so while a full-screen presentation
// is up nothing told JavaScript: the route's mode was never sent again and its React content kept the old theme (an
// app's Showcase apps and gallery previews, and a page sheet over them, stayed light after a switch to dark). The
// presented controller tells it instead, with the window's traits, while it is on screen — also when the route pins a
// style (the pin is the route's; JavaScript still needs the window's) — and stops when it leaves.
// A plain view stands in for React Native's root view (it posts as RCTSurfaceHostingView does); the window's override
// stands in for the system's switch. Hosted (an app window is needed to present). Simulator evidence only.
#import <XCTest/XCTest.h>

#import <AstryxPlatform/AstryxAppearanceRelay.h>
#import <React/RCTConstants.h>

/** React Native's root view as far as appearance goes: it posts the notification on a trait change, with its traits. */
@interface AstryxRootViewStandIn : UIView
@end

@implementation AstryxRootViewStandIn
- (void)traitCollectionDidChange:(UITraitCollection *)previousTraitCollection
{
  [super traitCollectionDidChange:previousTraitCollection];
  [NSNotificationCenter.defaultCenter postNotificationName:RCTUserInterfaceStyleDidChangeNotification
                                                    object:self
                                                  userInfo:@{RCTUserInterfaceStyleDidChangeNotificationTraitCollectionKey : self.traitCollection}];
}
@end

@interface AstryxPresentationAppearanceTests : XCTestCase
@end

@implementation AstryxPresentationAppearanceTests {
  UIWindow *_window;
  UIViewController *_root;
  NSMutableArray<NSNotification *> *_posts;
  id _observer;
}

- (void)setUp
{
  [super setUp];
  UIWindowScene *scene = nil;
  for (UIScene *candidate in UIApplication.sharedApplication.connectedScenes) {
    if ([candidate isKindOfClass:UIWindowScene.class]) scene = (UIWindowScene *)candidate;
  }
  _window = scene != nil ? [[UIWindow alloc] initWithWindowScene:scene] : [[UIWindow alloc] initWithFrame:UIScreen.mainScreen.bounds];
  _window.overrideUserInterfaceStyle = UIUserInterfaceStyleLight;
  _root = [UIViewController new];
  _root.view = [[AstryxRootViewStandIn alloc] initWithFrame:_window.bounds];
  _window.rootViewController = _root;
  [_window makeKeyAndVisible];
  [self spin:0.3];
  _posts = [NSMutableArray array];
  __weak NSMutableArray<NSNotification *> *posts = _posts;
  _observer = [NSNotificationCenter.defaultCenter addObserverForName:RCTUserInterfaceStyleDidChangeNotification
                                                              object:nil
                                                               queue:nil
                                                          usingBlock:^(NSNotification *note) {
                                                            [posts addObject:note];
                                                          }];
}

- (void)tearDown
{
#if ASTRYX_TEST_SEAMS
  AstryxAppearanceRelaySetWindowProbeForTesting(NO);
#endif
  [NSNotificationCenter.defaultCenter removeObserver:_observer];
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

/** The presentation host's own controller (private to the host's file), presented as the host does for `style`. */
- (UIViewController *)presentHostController:(UIModalPresentationStyle)style pinned:(UIUserInterfaceStyle)pin from:(UIViewController *)presenter
{
  Class hostController = NSClassFromString(@"AstryxPresentationViewController");
  XCTAssertNotNil(hostController, @"the presentation host's controller class");
  UIViewController *controller = [hostController new];
  controller.modalPresentationStyle = style;
  // The host's colorScheme: a pinned mode, or unspecified (follow the window).
  controller.overrideUserInterfaceStyle = pin;
  XCTestExpectation *shown = [self expectationWithDescription:@"presented"];
  [presenter presentViewController:controller animated:NO completion:^{
    [shown fulfill];
  }];
  [self waitForExpectations:@[ shown ] timeout:5];
  [self spin:0.3];
  return controller;
}

- (void)switchWindowTo:(UIUserInterfaceStyle)style
{
  [_posts removeAllObjects];
  _window.overrideUserInterfaceStyle = style;
  [self spin:0.5];
}

- (UIUserInterfaceStyle)styleIn:(NSNotification *)note
{
  UITraitCollection *traits = note.userInfo[RCTUserInterfaceStyleDidChangeNotificationTraitCollectionKey];
  return traits.userInterfaceStyle;
}

/** What React Native's Appearance module would hold after this step's posts: the last one's style (none: unchanged). */
- (UIUserInterfaceStyle)lastPostedStyle
{
  return _posts.count == 0 ? UIUserInterfaceStyleUnspecified : [self styleIn:_posts.lastObject];
}

- (NSUInteger)postsFrom:(id)object
{
  NSUInteger count = 0;
  for (NSNotification *note in _posts) count += note.object == object ? 1 : 0;
  return count;
}

- (NSUInteger)probesInWindow
{
  Class probe = NSClassFromString(@"AstryxAppearanceProbeView");
  NSUInteger count = 0;
  for (UIView *view in _window.subviews) count += probe != nil && [view isKindOfClass:probe] ? 1 : 0;
  return count;
}

- (void)testAFullScreenPresentationTellsReactNativeWhenTheWindowTurnsDarkAndBack
{
  UIViewController *controller = [self presentHostController:UIModalPresentationFullScreen pinned:UIUserInterfaceStyleUnspecified from:_root];
  // Why nothing else does: UIKit took the presenter's view (React Native's root) out of the window.
  XCTAssertNil(_root.view.window);

  [self switchWindowTo:UIUserInterfaceStyleDark];
  XCTAssertEqual([self postsFrom:_root.view], (NSUInteger)0, @"the root view is out of the window and stays silent");
  XCTAssertEqual([self lastPostedStyle], UIUserInterfaceStyleDark, @"React Native hears dark under the full-screen presentation");
  XCTAssertEqual(controller.traitCollection.userInterfaceStyle, UIUserInterfaceStyleDark, @"an unpinned presentation follows the window");

  [self switchWindowTo:UIUserInterfaceStyleLight];
  XCTAssertEqual([self lastPostedStyle], UIUserInterfaceStyleLight, @"and light again");
  XCTAssertEqual(controller.traitCollection.userInterfaceStyle, UIUserInterfaceStyleLight);
}

- (void)testARoutePinningAStyleStillTellsReactNativeTheWindowsStyle
{
  UIViewController *controller = [self presentHostController:UIModalPresentationFullScreen pinned:UIUserInterfaceStyleLight from:_root];

  [self switchWindowTo:UIUserInterfaceStyleDark];
  XCTAssertEqual([self lastPostedStyle], UIUserInterfaceStyleDark, @"JavaScript learns the window's style, not the pin");
  XCTAssertEqual(controller.traitCollection.userInterfaceStyle, UIUserInterfaceStyleLight, @"the pinned style still wins on the controller");
}

- (void)testAPageSheetOverAFullScreenPresentationTellsReactNative
{
  // A Chat › New message case: a page sheet over a Showcase app (a full-screen route).
  UIViewController *fullScreen = [self presentHostController:UIModalPresentationFullScreen pinned:UIUserInterfaceStyleUnspecified from:_root];
  UIViewController *sheet = [self presentHostController:UIModalPresentationPageSheet pinned:UIUserInterfaceStyleUnspecified from:fullScreen];

  [self switchWindowTo:UIUserInterfaceStyleDark];
  XCTAssertEqual([self lastPostedStyle], UIUserInterfaceStyleDark);
  XCTAssertEqual(sheet.traitCollection.userInterfaceStyle, UIUserInterfaceStyleDark);
}

- (void)testAPageSheetOverTheRootLeavesTheRootViewReporting
{
  [self presentHostController:UIModalPresentationPageSheet pinned:UIUserInterfaceStyleUnspecified from:_root];
  XCTAssertNotNil(_root.view.window, @"a page sheet keeps its presenter in the window");

  [self switchWindowTo:UIUserInterfaceStyleDark];
  XCTAssertGreaterThan([self postsFrom:_root.view], (NSUInteger)0, @"React Native's root view reports as before");
  for (NSNotification *note in _posts) XCTAssertEqual([self styleIn:note], UIUserInterfaceStyleDark, @"every report agrees");
}

- (void)testTheControllerStopsReportingOnceDismissed
{
  UIViewController *controller = [self presentHostController:UIModalPresentationFullScreen pinned:UIUserInterfaceStyleUnspecified from:_root];
  XCTestExpectation *gone = [self expectationWithDescription:@"dismissed"];
  [controller dismissViewControllerAnimated:NO completion:^{
    [gone fulfill];
  }];
  [self waitForExpectations:@[ gone ] timeout:5];
  [self spin:0.3];

  [self switchWindowTo:UIUserInterfaceStyleDark];
  NSUInteger fromOthers = _posts.count - [self postsFrom:_root.view];
  XCTAssertEqual(fromOthers, (NSUInteger)0, @"only React Native's root view reports once the presentation is gone");
  XCTAssertEqual([self lastPostedStyle], UIUserInterfaceStyleDark);
}

#if ASTRYX_TEST_SEAMS
// Before iOS 17 (the floor is iOS 15.1) a window can't be registered on: the relay follows through a probe view added to
// the window itself, whose traits are the window's whatever a route pins. The seam runs that path on this simulator.
- (void)testBeforeIOS17AProbeInTheWindowTellsReactNativeAlsoForAPinnedRoute
{
  AstryxAppearanceRelaySetWindowProbeForTesting(YES);
  UIViewController *pinned = [self presentHostController:UIModalPresentationFullScreen pinned:UIUserInterfaceStyleLight from:_root];
  XCTAssertEqual([self probesInWindow], (NSUInteger)1, @"one probe in the window while the presentation is on screen");

  [self switchWindowTo:UIUserInterfaceStyleDark];
  XCTAssertEqual([self lastPostedStyle], UIUserInterfaceStyleDark, @"the probe reports the window's dark");
  XCTAssertEqual(pinned.traitCollection.userInterfaceStyle, UIUserInterfaceStyleLight, @"the pinned style still wins on the controller");
  [self switchWindowTo:UIUserInterfaceStyleLight];
  XCTAssertEqual([self lastPostedStyle], UIUserInterfaceStyleLight);

  XCTestExpectation *gone = [self expectationWithDescription:@"dismissed"];
  [pinned dismissViewControllerAnimated:NO completion:^{
    [gone fulfill];
  }];
  [self waitForExpectations:@[ gone ] timeout:5];
  [self spin:0.3];
  XCTAssertEqual([self probesInWindow], (NSUInteger)0, @"the probe leaves the window with the presentation");
}
#endif

@end
