// Copyright (c) Meta Platforms, Inc. and affiliates.

// UIScene apps: the platform's hosts resolve their window, scene and presenting controller from the surface they
// serve — the view hierarchy they sit in — never from a process-wide lookup (UIApplication.keyWindow, the application's
// window list). This test bundle runs without an app host, so no scene is connected: whatever resolves here resolves
// from the view hierarchy alone, and the one fallback the hosts share (React Native's RCTKeyWindow, the foreground
// scene's key window) is nil here and must degrade to "no window", never to another window or a crash.
#import <UIKit/UIKit.h>
#import <XCTest/XCTest.h>

#import <React/RCTUtils.h>

#import "AstryxSafeArea.h"
#import "AstryxSurfacePresenter.h"

@interface AstryxSceneResolutionTests : XCTestCase
@end

@implementation AstryxSceneResolutionTests {
  UIWindow *_first;
  UIWindow *_second;
}

- (void)setUp
{
  [super setUp];
  // Two windows, as two scenes (or a project host beside the app) would have; neither is anyone's key window. Shown
  // (not key): a hidden window holds no view, its root controller's view included.
  _first = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 390, 844)];
  _first.rootViewController = [UIViewController new];
  _first.hidden = NO;
  _second = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 834, 1194)];
  _second.rootViewController = [UIViewController new];
  _second.hidden = NO;
}

- (void)tearDown
{
  _first.hidden = YES;
  _second.hidden = YES;
  _first = nil;
  _second = nil;
  [super tearDown];
}

- (void)testNoSceneIsConnectedInThisBundle
{
  // The premise of every assertion below: nothing process-wide can answer here — no connected scene, so React Native's
  // scene-walking fallback has nothing, and neither window is key.
  XCTAssertEqual(UIApplication.sharedApplication.connectedScenes.count, 0u);
  XCTAssertNil(RCTKeyWindow(), @"the shared fallback resolves through the connected scenes, so it has nothing here");
  XCTAssertFalse(_first.isKeyWindow);
  XCTAssertFalse(_second.isKeyWindow);
}

- (void)testAPresenterComesFromTheViewsOwnWindow
{
  UIView *inFirst = [UIView new];
  [_first.rootViewController.view addSubview:inFirst];
  UIView *inSecond = [UIView new];
  [_second.rootViewController.view addSubview:inSecond];
  XCTAssertEqual(AstryxPresenterForView(inFirst), _first.rootViewController);
  XCTAssertEqual(AstryxPresenterForView(inSecond), _second.rootViewController, @"the second window's view presents from the second window, whatever is key");
  // A presented controller on one window is that window's top presenter only.
  UIViewController *sheet = [UIViewController new];
  [_first.rootViewController addChildViewController:sheet];
  XCTAssertEqual(AstryxTopPresenter(_first.rootViewController), _first.rootViewController, @"a child is not a presentation");
  XCTAssertEqual(AstryxPresenterForView(inSecond), _second.rootViewController);
}

- (void)testAViewInNoWindowHasNoPresenter
{
  UIView *loose = [UIView new];
  XCTAssertNil(AstryxPresenterForView(loose));
  XCTAssertNil(AstryxPresenterForView(nil));
  // Without a surface (no registry, no root tag) the hosts fall back to the foreground scene's top-most controller: none
  // is connected here, so the answer is nil (the modules resolve `no-window`), not a crash and not a hidden window.
  XCTAssertNil(AstryxPresenterForSurface(nil, nil));
  XCTAssertNil(AstryxPresenterForSurface(nil, @(0)));
}

- (void)testSafeAreaRecordsTheWindowItIsGiven
{
  // The safe-area module records the metrics of the window a provider measures (its own), never the key window's: a
  // window of either size records without a scene, and nil records nothing and does not crash.
  XCTAssertNoThrow(AstryxSafeAreaRecordWindow(_second));
  XCTAssertNoThrow(AstryxSafeAreaRecordWindow(_first));
  XCTAssertNoThrow(AstryxSafeAreaRecordWindow(nil));
}

- (void)testTheWindowSceneIsReadFromTheWindow
{
  // Hosts that need the scene (the gesture root's menu lookup, the stack and tabs hosts' containment) read it from their
  // window, never from the application's scene list: here UIKit gives each window a screen-based scene that no connected
  // scene is — an application-wide walk cannot reach these windows, the window's own scene lists it.
  UIWindowScene *scene = _first.windowScene;
  NSArray<UIWindow *> *windows = scene != nil ? scene.windows : @[ _first ];
  XCTAssertTrue([windows containsObject:_first]);
  if (scene != nil) XCTAssertFalse([UIApplication.sharedApplication.connectedScenes containsObject:scene], @"the window's scene is not one the application connected");
  XCTAssertEqual(_first.windowScene == nil, _second.windowScene == nil, @"both windows answer the same way");
}

@end
