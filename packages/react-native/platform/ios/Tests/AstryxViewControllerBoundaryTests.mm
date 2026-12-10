// Copyright (c) Meta Platforms, Inc. and affiliates.

// View-controller boundaries (AstryxViewControllerBoundary.h): parent walks stop at a boundary; a presentation's owner is
// the runtime that asked (never the controller it is presented from); app-owned marks are never overwritten; the status bar forwarding skips controllers inside a boundary; and a
// presenter inside one never walks onto something the app presented. Runs in the platform pod's XCTest target
// (scripts/ios-unit-tests.sh, no host app: the window-dependent case builds its own window).
#import <XCTest/XCTest.h>

#import "AstryxPlatformRegistry.h"
#import "AstryxStatusBarForwarding.h"
#import "AstryxSurfacePresenter.h"
#import "AstryxViewControllerBoundary.h"

@interface AstryxTestBoundaryController : UIViewController <AstryxViewControllerBoundary>
@end
@implementation AstryxTestBoundaryController
@end

/** Answers `presentedViewController` with `fakePresented` (UIKit's own needs a live presentation in a window). */
@interface AstryxFakePresentingController : UIViewController
@property (nonatomic, strong, nullable) UIViewController *fakePresented;
@end
@implementation AstryxFakePresentingController
- (UIViewController *)presentedViewController
{
  return self.fakePresented;
}
@end

@interface AstryxViewControllerBoundaryTests : XCTestCase
@end

@implementation AstryxViewControllerBoundaryTests

- (void)testTheBoundaryIsFoundUpTheParentChainAndTheParentWalkStopsThere
{
  UIViewController *app = [UIViewController new];
  AstryxTestBoundaryController *boundary = [AstryxTestBoundaryController new];
  UINavigationController *project = [UINavigationController new];
  UIViewController *page = [UIViewController new];
  [app addChildViewController:boundary];
  [boundary addChildViewController:project];
  [project setViewControllers:@[ page ] animated:NO];

  XCTAssertTrue(AstryxIsViewControllerBoundary(boundary));
  XCTAssertFalse(AstryxIsViewControllerBoundary(app));
  XCTAssertEqual(AstryxBoundaryForController(page), boundary);
  XCTAssertEqual(AstryxBoundaryForController(project), boundary);
  XCTAssertEqual(AstryxBoundaryForController(boundary), boundary);
  XCTAssertNil(AstryxBoundaryForController(app));

  NSMutableArray<UIViewController *> *visited = [NSMutableArray array];
  for (UIViewController *controller = page; controller != nil; controller = AstryxParentControllerWithinBoundary(controller)) [visited addObject:controller];
  XCTAssertEqualObjects(visited, (@[ page, project, boundary ]));
  UIViewController *appChild = [UIViewController new];
  [app addChildViewController:appChild];
  XCTAssertEqual(AstryxParentControllerWithinBoundary(appChild), app);
}

- (void)testThePageControllerOfAViewInsideABoundaryIsInsideIt
{
  AstryxTestBoundaryController *boundary = [AstryxTestBoundaryController new];
  UIView *content = [UIView new];
  [boundary.view addSubview:content];
  UIView *leaf = [UIView new];
  [content addSubview:leaf];
  XCTAssertEqual(AstryxEnclosingViewController(leaf), boundary);
  XCTAssertEqual(AstryxBoundaryForView(leaf), boundary);
  XCTAssertTrue(AstryxResponderIsViewControllerBoundary(boundary));
  XCTAssertFalse(AstryxResponderIsViewControllerBoundary(content));
  XCTAssertNil(AstryxBoundaryForView([UIView new]));
}

- (void)testAProjectPresentationCarriesItsBoundaryAndNeverCapturesTheStatusBar
{
  AstryxTestBoundaryController *boundary = [AstryxTestBoundaryController new];
  UIViewController *sheet = [UIViewController new];
  sheet.modalPresentationCapturesStatusBarAppearance = YES;
  AstryxMarkPresentedForBoundary(sheet, boundary);
  XCTAssertEqual(AstryxBoundaryForController(sheet), boundary);
  XCTAssertFalse(sheet.modalPresentationCapturesStatusBarAppearance);
  XCTAssertEqualObjects(AstryxPresentedControllersForBoundary(boundary), @[ sheet ]);
  UINavigationController *inner = [UINavigationController new];
  [sheet addChildViewController:inner];
  XCTAssertEqual(AstryxBoundaryForController(inner), boundary);
  XCTAssertNil(AstryxParentControllerWithinBoundary(sheet));
  // Another boundary never takes it over.
  AstryxTestBoundaryController *other = [AstryxTestBoundaryController new];
  AstryxMarkPresentedForBoundary(sheet, other);
  XCTAssertEqual(AstryxBoundaryForController(sheet), boundary);
}

// The app's consent alert presented from (over) a project's sheet stays the app's, whichever path presents it, and a
// project presentation then waits instead of covering it.
- (void)testTheAppsAlertPresentedFromAProjectSheetStaysTheAppsAndBlocksTheProject
{
  AstryxTestBoundaryController *boundary = [AstryxTestBoundaryController new];
  AstryxFakePresentingController *page = [AstryxFakePresentingController new];
  [boundary addChildViewController:page];
  AstryxFakePresentingController *projectSheet = [AstryxFakePresentingController new];
  AstryxMarkPresentedForBoundary(projectSheet, boundary);
  page.fakePresented = projectSheet;

  // The policy's path: AstryxPresentForOwner with no owner (the app's runtime) from the top-most (the project's sheet).
  UIAlertController *alert = [UIAlertController alertControllerWithTitle:@"Allow?" message:nil preferredStyle:UIAlertControllerStyleAlert];
  AstryxPresentForOwner(projectSheet, alert, nil, NO, nil);
  XCTAssertTrue(AstryxIsPresentedForApp(alert));
  XCTAssertNil(AstryxBoundaryForController(alert));
  // An app-owned mark is never overwritten.
  AstryxMarkPresentedForBoundary(alert, boundary);
  XCTAssertNil(AstryxBoundaryForController(alert));
  XCTAssertFalse([AstryxPresentedControllersForBoundary(boundary) containsObject:alert]);

  projectSheet.fakePresented = alert;
  BOOL blocked = NO;
  XCTAssertNil(AstryxTopPresenterWithinBoundary(page, &blocked));
  XCTAssertTrue(blocked);
  XCTAssertNil(AstryxTopPresenterForOwner(page, boundary, &blocked));
  XCTAssertTrue(blocked);
  // The app's own walk is unaffected: it may present over its alert.
  XCTAssertEqual(AstryxTopPresenterForOwner(page, nil, &blocked), alert);
  XCTAssertFalse(blocked);
}

// Who a presentation is for is decided by the asking view's runtime (the registry's namespaceForView), before anything is
// marked — the presentation host configures a project sheet as dismissible from its very first presentation.
- (void)testThePresentationOwnerIsTheAskingRuntimes
{
  AstryxPlatformRegistry *registry = AstryxPlatformRegistry.shared;
  AstryxNamespaceForView saved = registry.namespaceForView;
  AstryxTestBoundaryController *boundary = [AstryxTestBoundaryController new];
  UIView *projectView = [UIView new];
  [boundary.view addSubview:projectView];
  UIView *strayProjectView = [UIView new];
  UIView *appView = [UIView new];
  registry.namespaceForView = ^NSString *_Nullable(UIView *view) {
    return view == appView ? @"app" : @"preview-0123456789abcdef";
  };
  BOOL refuse = YES;
  XCTAssertEqual(AstryxPresentationOwnerForView(projectView, &refuse), boundary);
  XCTAssertFalse(refuse);
  XCTAssertNil(AstryxPresentationOwnerForView(strayProjectView, &refuse));
  XCTAssertTrue(refuse, @"a project view in no boundary presents nothing");
  XCTAssertNil(AstryxPresentationOwnerForView(appView, &refuse));
  XCTAssertFalse(refuse);
  registry.namespaceForView = saved;
}

- (void)testTheStatusBarForwardingNeverPicksAControllerInsideABoundary
{
  UIWindow *window = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 390, 844)];
  UIViewController *root = [UIViewController new];
  window.rootViewController = root;
  UINavigationController *appStack = [[UINavigationController alloc] initWithRootViewController:[UIViewController new]];
  [root addChildViewController:appStack];
  [root.view addSubview:appStack.view];
  AstryxTestBoundaryController *boundary = [AstryxTestBoundaryController new];
  [root addChildViewController:boundary];
  [root.view addSubview:boundary.view];
  UINavigationController *projectStack = [[UINavigationController alloc] initWithRootViewController:[UIViewController new]];
  [boundary addChildViewController:projectStack];
  [boundary.view addSubview:projectStack.view];
  // A window installs its root controller's view only once shown; the test target has no host app, so put it in place.
  window.hidden = NO;
  if (root.view.window != window) [window addSubview:root.view];
  XCTAssertEqual(projectStack.view.window, window);
  XCTAssertEqual(appStack.view.window, window);

  AstryxStatusBarRegisterController(appStack);
  AstryxStatusBarRegisterController(projectStack);
  XCTAssertEqual(AstryxStatusBarControllerForWindow(window), appStack);
  AstryxStatusBarUnregisterController(appStack);
  XCTAssertNil(AstryxStatusBarControllerForWindow(window));
  AstryxStatusBarUnregisterController(projectStack);
}

- (void)testAPresenterInsideABoundaryNeverWalksOntoSomethingTheAppPresented
{
  AstryxTestBoundaryController *boundary = [AstryxTestBoundaryController new];
  AstryxFakePresentingController *page = [AstryxFakePresentingController new];
  [boundary addChildViewController:page];

  BOOL blocked = YES;
  XCTAssertEqual(AstryxTopPresenterWithinBoundary(page, &blocked), page);
  XCTAssertFalse(blocked);

  AstryxFakePresentingController *projectSheet = [AstryxFakePresentingController new];
  AstryxMarkPresentedForBoundary(projectSheet, boundary);
  page.fakePresented = projectSheet;
  XCTAssertEqual(AstryxTopPresenterWithinBoundary(page, &blocked), projectSheet);
  XCTAssertFalse(blocked);

  // Unmarked (an app controller nobody marked): the app's.
  UIViewController *appMenu = [UIViewController new];
  projectSheet.fakePresented = appMenu;
  XCTAssertNil(AstryxTopPresenterWithinBoundary(page, &blocked));
  XCTAssertTrue(blocked);

  AstryxTestBoundaryController *other = [AstryxTestBoundaryController new];
  UIViewController *otherSheet = [UIViewController new];
  AstryxMarkPresentedForBoundary(otherSheet, other);
  page.fakePresented = otherSheet;
  XCTAssertNil(AstryxTopPresenterWithinBoundary(page, &blocked));
  XCTAssertTrue(blocked);
}

- (void)testAPresenterOutsideEveryBoundaryKeepsTheTopMostWalk
{
  AstryxFakePresentingController *appPage = [AstryxFakePresentingController new];
  UIViewController *appSheet = [UIViewController new];
  appPage.fakePresented = appSheet;
  BOOL blocked = YES;
  XCTAssertEqual(AstryxTopPresenterWithinBoundary(appPage, &blocked), appSheet);
  XCTAssertFalse(blocked);
}

- (void)testAProjectRuntimeWithoutItsSurfaceNeverGetsTheWindowsTopMostController
{
  UIViewController *owner = [UIViewController new];
  XCTAssertNil(AstryxPresenterForSurfaceInNamespace(nil, nil, @"preview-0123456789abcdef", &owner));
  XCTAssertNil(owner);
  XCTAssertNil(AstryxPresenterForSurfaceInNamespace(nil, @0, @"preview-0123456789abcdef", NULL));
}

@end
