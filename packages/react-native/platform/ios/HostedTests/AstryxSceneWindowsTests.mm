// Copyright (c) Meta Platforms, Inc. and affiliates.

// The scene's windows for a namespaced runtime (AstryxSceneWindows.h): the chrome window is above the project window, never
// key, passes touches outside its content through unless it blocks, carries the identifier the nub test asserts, and
// forwards the system bars to the shown project window's root; a project window shown and hidden leaves none visible.
#import <XCTest/XCTest.h>

#import <AstryxPlatform/AstryxSceneWindows.h>

@interface AstryxSceneWindowsTests : XCTestCase
@end

/** Runs the main run loop until `condition` holds (5 s at most): presentations finish there. */
static BOOL AstryxSpinWindowsUntil(BOOL (^condition)(void))
{
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:5];
  while (!condition() && [deadline timeIntervalSinceNow] > 0) [NSRunLoop.mainRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.05]];
  return condition();
}

@implementation AstryxSceneWindowsTests {
  UIWindowScene *_scene;
}

- (void)setUp
{
  for (UIScene *scene in UIApplication.sharedApplication.connectedScenes) {
    if ([scene isKindOfClass:UIWindowScene.class]) _scene = (UIWindowScene *)scene;
  }
}

- (void)testTheChromeWindowIsAboveTheProjectNeverKeyAndNamed
{
  if (_scene == nil) XCTSkip(@"no window scene in this host");
  AstryxChromeWindow *chrome = AstryxChromeWindowForScene(_scene);
  XCTAssertNotNil(chrome);
  XCTAssertEqual(AstryxChromeWindowForScene(_scene), chrome, @"one chrome window per scene");
  XCTAssertEqual(chrome.windowLevel, UIWindowLevelNormal + 2);
  XCTAssertFalse(chrome.canBecomeKeyWindow);
  XCTAssertEqualObjects(chrome.accessibilityIdentifier, @"astryx-chrome-window");
}

- (void)testTouchesOutsideTheChromeContentPassThroughUnlessItBlocks
{
  if (_scene == nil) XCTSkip(@"no window scene in this host");
  AstryxChromeWindow *chrome = AstryxChromeWindowForScene(_scene);
  UIView *root = chrome.rootViewController.view;
  UIView *nub = [[UIView alloc] initWithFrame:CGRectMake(10, 10, 40, 40)];
  [root addSubview:nub];
  root.frame = chrome.bounds;
  [chrome updateVisibility];  // content in its root: the chrome shows (a hidden window answers no hit test)
  XCTAssertFalse(chrome.hidden);
  XCTAssertEqual([chrome hitTest:CGPointMake(20, 20) withEvent:nil], nub);
  XCTAssertNil([chrome hitTest:CGPointMake(200, 300) withEvent:nil], @"outside the content: through to the project");
  chrome.blocksTouches = YES;
  XCTAssertNotNil([chrome hitTest:CGPointMake(200, 300) withEvent:nil], @"blocking (a consent sheet up): no tap reaches the project");
  XCTAssertTrue(root.accessibilityViewIsModal);
  chrome.blocksTouches = NO;
  XCTAssertFalse(root.accessibilityViewIsModal);
  [nub removeFromSuperview];
  [chrome updateVisibility];
}

- (void)testTheChromeShowsOnlyWhileItHoldsSomethingAndBlockingIsCounted
{
  if (_scene == nil) XCTSkip(@"no window scene in this host");
  AstryxChromeWindow *chrome = AstryxChromeWindowForScene(_scene);
  [chrome updateVisibility];
  XCTAssertTrue(chrome.hidden, @"outside an embedder the chrome decides nothing (status bar, home indicator, vertical bar)");
  UIView *content = [[UIView alloc] initWithFrame:CGRectMake(0, 0, 10, 10)];
  [chrome.rootViewController.view addSubview:content];
  [chrome updateVisibility];
  XCTAssertFalse(chrome.hidden);
  AstryxChromeBeginBlocking(chrome);
  AstryxChromeBeginBlocking(chrome);
  AstryxChromeEndBlocking(chrome);
  XCTAssertTrue(chrome.blocksTouches, @"overlapping host sheets keep blocking until the last ends");
  AstryxChromeEndBlocking(chrome);
  XCTAssertFalse(chrome.blocksTouches);
  [content removeFromSuperview];
  [chrome updateVisibility];
  XCTAssertTrue(chrome.hidden, @"after Back the app's own root decides its system bars again");
}

- (void)testWithoutAProjectTheChromeForwardsToTheAppWindowItStandsOver
{
  if (_scene == nil) XCTSkip(@"no window scene in this host");
  AstryxChromeWindow *chrome = AstryxChromeWindowForScene(_scene);
  UIWindow *app = [[UIWindow alloc] initWithWindowScene:_scene];
  UIViewController *appRoot = [UIViewController new];
  app.rootViewController = appRoot;
  UIWindow *other = [[UIWindow alloc] initWithWindowScene:_scene];  // a second normal-level window (a dev overlay)
  other.rootViewController = [UIViewController new];
  other.hidden = NO;
  chrome.appWindow = app;
  XCTAssertEqual(chrome.rootViewController.childViewControllerForStatusBarStyle, appRoot);
  XCTAssertEqual(chrome.rootViewController.childViewControllerForScreenEdgesDeferringSystemGestures, appRoot);
  other.hidden = YES;
  other.windowScene = nil;
  app.windowScene = nil;
}

- (void)testTheChromeForwardsTheSystemBarsToTheShownProjectWindow
{
  if (_scene == nil) XCTSkip(@"no window scene in this host");
  AstryxChromeWindow *chrome = AstryxChromeWindowForScene(_scene);
  [chrome updateVisibility];
  AstryxProjectWindow *project = [[AstryxProjectWindow alloc] initWithWindowScene:_scene];
  project.windowLevel = UIWindowLevelNormal + 1;
  UIViewController *projectRoot = [UIViewController new];
  project.rootViewController = projectRoot;
  project.hidden = NO;
  AstryxNoteProjectWindowShown(project, YES);
  XCTAssertEqual(AstryxShownProjectWindowForScene(_scene), project);
  XCTAssertFalse(chrome.hidden, @"a shown project shows the chrome");
  XCTAssertEqualObjects(chrome.accessibilityValue, @"0 crossings");
  XCTAssertEqual(chrome.rootViewController.childViewControllerForStatusBarStyle, projectRoot);
  XCTAssertEqual(chrome.rootViewController.childViewControllerForHomeIndicatorAutoHidden, projectRoot);
  // A project's full-screen presentation answers for the bars, as in a standalone app's window.
  UIViewController *full = [UIViewController new];
  full.modalPresentationStyle = UIModalPresentationFullScreen;
  [projectRoot presentViewController:full animated:NO completion:nil];
  XCTAssertTrue(AstryxSpinWindowsUntil(^BOOL { return projectRoot.presentedViewController == full; }));
  XCTAssertEqual(chrome.rootViewController.childViewControllerForStatusBarStyle, full);
  // UIKit finishes a dismissal (even unanimated) on the run loop: wait until it is gone before presenting again.
  [projectRoot dismissViewControllerAnimated:NO completion:nil];
  XCTAssertTrue(AstryxSpinWindowsUntil(^BOOL { return projectRoot.presentedViewController == nil; }));
  // Over full screen decides only when it captures the status bar (as UIKit's rule within one window).
  UIViewController *over = [UIViewController new];
  over.modalPresentationStyle = UIModalPresentationOverFullScreen;
  [projectRoot presentViewController:over animated:NO completion:nil];
  XCTAssertTrue(AstryxSpinWindowsUntil(^BOOL { return projectRoot.presentedViewController == over; }));
  XCTAssertEqual(chrome.rootViewController.childViewControllerForStatusBarStyle, projectRoot);
  over.modalPresentationCapturesStatusBarAppearance = YES;
  XCTAssertEqual(chrome.rootViewController.childViewControllerForStatusBarStyle, over);
  [projectRoot dismissViewControllerAnimated:NO completion:nil];
  XCTAssertTrue(AstryxSpinWindowsUntil(^BOOL { return projectRoot.presentedViewController == nil; }));
  // The app's runtime presents over the project from the chrome window (never into or under the project window).
  XCTAssertEqual(AstryxAppPresenterOverProject(project), chrome.rootViewController);
  XCTAssertEqual(AstryxVisibleProjectWindowCount(_scene), 1u);
  XCTAssertEqualObjects(AstryxWindowCrossings(_scene), @[], @"no crossing in either direction");
  // Released as the host view does: hidden, no root, off the scene.
  AstryxNoteProjectWindowShown(project, NO);
  project.hidden = YES;
  project.rootViewController = nil;
  project.windowScene = nil;
  XCTAssertNil(AstryxShownProjectWindowForScene(_scene));
  XCTAssertNil(AstryxAppPresenterOverProject(chrome));
  XCTAssertEqual(AstryxVisibleProjectWindowCount(_scene), 0u, @"no project window remains visible on the scene");
  XCTAssertNotEqual(chrome.rootViewController.childViewControllerForStatusBarStyle, projectRoot);
}

@end
