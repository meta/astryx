// Copyright (c) Meta Platforms, Inc. and affiliates.

// Who a presentation host's sheet is for, in a real window scene. The host's UIKit half
// (AstryxPresentationHostSurfaceView) sits inside its engine's view (React Native's component view); the runtime's
// registry knows only that view (by its tag), never the untagged view inside it. So the surface asks about its engine's
// view (`ownerView`), and a lookup that still has no answer fails closed: a sheet presented from inside a hosted project's
// window is the project's, never the app's. Asserted through the window walk the strict nub gate reads (0 crossings) and
// the presented controller's owner. The app's own sheets stay the app's. Hosted (presenting needs an app window).
#import <XCTest/XCTest.h>

#import <AstryxPlatform/AstryxPlatformRegistry.h>
#import <AstryxPlatform/AstryxPresentationHostSurfaceView.h>
#import <AstryxPlatform/AstryxSceneWindows.h>
#import <AstryxPlatform/AstryxViewControllerBoundary.h>

/** A hosted project's container as the boundary walks see it: the root of the project's window. */
@interface AstryxOwnerTestBoundary : UIViewController <AstryxViewControllerBoundary>
@end

@implementation AstryxOwnerTestBoundary
@end

static BOOL AstryxOwnerSpinUntil(BOOL (^condition)(void))
{
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:5];
  while (!condition() && [deadline timeIntervalSinceNow] > 0) [NSRunLoop.mainRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.05]];
  return condition();
}

/** What `presenter` itself presents now. */
static UIViewController *_Nullable AstryxOwnerPresentedOn(UIViewController *presenter)
{
  return presenter.presentedViewController;
}

@interface AstryxPresentationHostOwnerTests : XCTestCase
@end

@implementation AstryxPresentationHostOwnerTests {
  UIWindowScene *_scene;
  AstryxNamespaceForView _savedResolver;
  AstryxProjectWindow *_project;
  AstryxOwnerTestBoundary *_boundary;
  UIWindow *_app;
}

- (void)setUp
{
  [super setUp];
  for (UIScene *scene in UIApplication.sharedApplication.connectedScenes) {
    if ([scene isKindOfClass:UIWindowScene.class]) _scene = (UIWindowScene *)scene;
  }
  _savedResolver = AstryxPlatformRegistry.shared.namespaceForView;
}

- (void)tearDown
{
  AstryxPlatformRegistry.shared.namespaceForView = _savedResolver;
  if (_project != nil) {
    AstryxNoteProjectWindowShown(_project, NO);
    _project.hidden = YES;
    _project.rootViewController = nil;
    _project.windowScene = nil;
    _project = nil;
  }
  if (_app != nil) {
    _app.hidden = YES;
    _app.rootViewController = nil;
    _app.windowScene = nil;
    _app = nil;
  }
  [super tearDown];
}

/** The project's window shown on the scene, as the project host view shows it (Normal + 1, under the chrome). */
- (void)showProjectWindow
{
  AstryxChromeWindowForScene(_scene);
  _project = [[AstryxProjectWindow alloc] initWithWindowScene:_scene];
  _project.windowLevel = UIWindowLevelNormal + 1;
  _boundary = [AstryxOwnerTestBoundary new];
  _project.rootViewController = _boundary;
  _project.hidden = NO;
  AstryxNoteProjectWindowShown(_project, YES);
  if (_boundary.view.window != _project) [_project addSubview:_boundary.view];
}

/** A sheet host under `parent`, inside an engine view of its own when `wrapped` (React Native's component view). */
- (AstryxPresentationHostSurfaceView *)sheetHostIn:(UIView *)parent wrapped:(BOOL)wrapped engineView:(UIView *__autoreleasing *)engineView
{
  AstryxPresentationHostSurfaceView *surface = [AstryxPresentationHostSurfaceView new];
  UIView *engine = nil;
  if (wrapped) {
    engine = [[UIView alloc] initWithFrame:CGRectZero];
    engine.tag = 4242;  // the registry's key; the surface inside it has none
    [engine addSubview:surface];
    surface.ownerView = engine;
    [parent addSubview:engine];
  } else {
    [parent addSubview:surface];
  }
  if (engineView != NULL) *engineView = engine;
  surface.kind = AstryxPresentationHostSeamKindSheet;
  surface.animationProp = AstryxPresentationHostSeamAnimationNone;
  surface.placed = YES;
  return surface;
}

- (void)present:(AstryxPresentationHostSurfaceView *)surface from:(UIViewController *)presenter
{
  surface.isPresented = YES;
  [surface didUpdateProps];
  XCTAssertTrue(AstryxOwnerSpinUntil(^BOOL { return presenter.presentedViewController != nil && !presenter.presentedViewController.isBeingPresented; }),
                @"the sheet presents");
}

- (void)dismiss:(AstryxPresentationHostSurfaceView *)surface from:(UIViewController *)presenter
{
  surface.isPresented = NO;
  [surface didUpdateProps];
  XCTAssertTrue(AstryxOwnerSpinUntil(^BOOL { return presenter.presentedViewController == nil; }), @"the sheet leaves");
}

// The case: the registry answers for the engine's view only (as a project host's does, by tag), so a surface asking about
// itself would read as the app's and mark its sheet app-owned inside the project's window (1 crossing).
- (void)testAProjectSheetIsTheProjectsThroughItsEngineView
{
  if (_scene == nil) XCTSkip(@"no window scene in this host");
  [self showProjectWindow];
  __block UIView *projectEngineView = nil;
  AstryxPlatformRegistry.shared.namespaceForView = ^NSString *_Nullable(UIView *view) {
    return view != nil && view == projectEngineView ? @"preview-0123456789abcdef" : nil;
  };
  UIView *engine = nil;
  AstryxPresentationHostSurfaceView *surface = [self sheetHostIn:_boundary.view wrapped:YES engineView:&engine];
  projectEngineView = engine;
  [self present:surface from:_boundary];
  UIViewController *sheet = AstryxOwnerPresentedOn(_boundary);
  XCTAssertFalse(AstryxIsPresentedForApp(sheet), @"a project's sheet is never the app's");
  XCTAssertEqual(AstryxBoundaryForController(sheet), _boundary, @"marked for the project's boundary");
  XCTAssertEqual(sheet.view.window, _project, @"presented inside the project's window");
  XCTAssertEqualObjects(AstryxWindowCrossings(_scene), @[], @"the window walk the nub gate reads");
  XCTAssertEqualObjects(AstryxChromeWindowForScene(_scene).accessibilityValue, @"0 crossings");
  [self dismiss:surface from:_boundary];
  [engine removeFromSuperview];
}

// Failing closed: a host the registry cannot answer for (no engine view, or a lookup miss) in a project's window is the
// project's.
- (void)testAnUnresolvedSheetInAProjectWindowIsTheProjects
{
  if (_scene == nil) XCTSkip(@"no window scene in this host");
  [self showProjectWindow];
  AstryxPlatformRegistry.shared.namespaceForView = ^NSString *_Nullable(UIView *view) {
    return nil;
  };
  AstryxPresentationHostSurfaceView *surface = [self sheetHostIn:_boundary.view wrapped:NO engineView:NULL];
  [self present:surface from:_boundary];
  UIViewController *sheet = AstryxOwnerPresentedOn(_boundary);
  XCTAssertFalse(AstryxIsPresentedForApp(sheet));
  XCTAssertEqual(AstryxBoundaryForController(sheet), _boundary);
  XCTAssertEqualObjects(AstryxWindowCrossings(_scene), @[]);
  [self dismiss:surface from:_boundary];
  [surface removeFromSuperview];
}

// The app's own sheet (no project anywhere, as in an app without a project host) stays the app's.
- (void)testTheAppsSheetStaysTheApps
{
  if (_scene == nil) XCTSkip(@"no window scene in this host");
  AstryxPlatformRegistry.shared.namespaceForView = nil;
  _app = [[UIWindow alloc] initWithWindowScene:_scene];
  UIViewController *root = [UIViewController new];
  _app.rootViewController = root;
  _app.hidden = NO;
  if (root.view.window != _app) [_app addSubview:root.view];
  UIView *engine = nil;
  AstryxPresentationHostSurfaceView *surface = [self sheetHostIn:root.view wrapped:YES engineView:&engine];
  [self present:surface from:root];
  UIViewController *sheet = AstryxOwnerPresentedOn(root);
  XCTAssertTrue(AstryxIsPresentedForApp(sheet), @"the app's runtime: app-owned");
  XCTAssertNil(AstryxBoundaryForController(sheet));
  XCTAssertEqualObjects(AstryxWindowCrossings(_scene), @[]);
  [self dismiss:surface from:root];
  [engine removeFromSuperview];
}

@end
