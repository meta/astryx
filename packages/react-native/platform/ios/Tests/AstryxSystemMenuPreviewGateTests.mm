// Copyright (c) Meta Platforms, Inc. and affiliates.

// The custom preview card's runtime gate (AstryxSystemMenu revision 2): only the app's own runtime shows a card of its
// own drawing; a Preview project's menu lifts its own area (menu/AstryxSystemMenuPreviewGate.h).
#import <XCTest/XCTest.h>

#import "AstryxPlatformRegistry.h"
#import "AstryxSceneWindows.h"
#import "AstryxSystemMenuPreviewGate.h"

static NSString *const kProject = @"preview-project-a";

@interface AstryxSystemMenuPreviewGateTests : XCTestCase
@end

@implementation AstryxSystemMenuPreviewGateTests {
  AstryxNamespaceForView _saved;
  NSString *_savedForced;
}

- (void)setUp
{
  [super setUp];
  _saved = AstryxPlatformRegistry.shared.namespaceForView;
  _savedForced = AstryxPlatformRegistry.shared.forcedNamespaceForAppViews;
  AstryxPlatformRegistry.shared.forcedNamespaceForAppViews = nil;
}

- (void)tearDown
{
  AstryxPlatformRegistry.shared.namespaceForView = _saved;
  AstryxPlatformRegistry.shared.forcedNamespaceForAppViews = _savedForced;
  [super tearDown];
}

- (void)testTheAppRuntimeShowsItsCard
{
  UIView *menu = [UIView new];
  AstryxPlatformRegistry.shared.namespaceForView = nil;
  XCTAssertTrue(AstryxSystemMenuMayShowCustomPreview(menu, YES), @"no resolver: the app's runtime");
  AstryxPlatformRegistry.shared.namespaceForView = ^NSString *_Nullable(UIView *view) { return @"app"; };
  XCTAssertTrue(AstryxSystemMenuMayShowCustomPreview(menu, YES), @"the resolver names the app");
  XCTAssertFalse(AstryxSystemMenuMayShowCustomPreview(menu, NO), @"no card asked for");
  XCTAssertFalse(AstryxSystemMenuMayShowCustomPreview(nil, YES));
}

- (void)testAProjectRuntimeIgnoresHasPreview
{
  UIView *menu = [UIView new];
  AstryxPlatformRegistry.shared.namespaceForView = ^NSString *_Nullable(UIView *view) { return kProject; };
  XCTAssertFalse(AstryxSystemMenuMayShowCustomPreview(menu, YES), @"a project's menu lifts its own area (revision 1)");
}

- (void)testAnUnresolvedViewInsideAPreviewHostIsAProject
{
  AstryxPlatformRegistry.shared.namespaceForView = ^NSString *_Nullable(UIView *view) { return nil; };
  Class previewHost = NSClassFromString(@"AstryxPreviewHostView");
  XCTAssertNotNil(previewHost);
  UIView *host = [[previewHost alloc] initWithFrame:CGRectMake(0, 0, 100, 100)];
  UIView *inner = [UIView new];
  UIView *menu = [UIView new];
  [host addSubview:inner];
  [inner addSubview:menu];
  XCTAssertFalse(AstryxSystemMenuMayShowCustomPreview(menu, YES), @"fail closed: a lookup miss is never the app");
  XCTAssertTrue(AstryxSystemMenuMayShowCustomPreview([UIView new], YES), @"outside every project host: the app's");
}

- (void)testAnUnresolvedViewInAProjectWindowIsAProject
{
  // Projects draw in their own window (its root is the Preview container, not under the host view).
  AstryxPlatformRegistry.shared.namespaceForView = ^NSString *_Nullable(UIView *view) { return nil; };
  AstryxProjectWindow *window = [[AstryxProjectWindow alloc] initWithFrame:CGRectMake(0, 0, 100, 100)];
  UIView *root = [UIView new];
  UIView *menu = [UIView new];
  [window addSubview:root];
  [root addSubview:menu];
  XCTAssertEqual(menu.window, window);
  XCTAssertFalse(AstryxSystemMenuMayShowCustomPreview(menu, YES), @"fail closed in the project window");
  UIWindow *appWindow = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 100, 100)];
  UIView *appMenu = [UIView new];
  [appWindow addSubview:appMenu];
  XCTAssertTrue(AstryxSystemMenuMayShowCustomPreview(appMenu, YES), @"the app's window keeps its card");
}

- (void)testTheForcedProjectProbeCountsAsAProject
{
  AstryxPlatformRegistry.shared.namespaceForView = nil;
  AstryxPlatformRegistry.shared.forcedNamespaceForAppViews = kProject;
  XCTAssertFalse(AstryxSystemMenuMayShowCustomPreview([UIView new], YES));
}

@end
