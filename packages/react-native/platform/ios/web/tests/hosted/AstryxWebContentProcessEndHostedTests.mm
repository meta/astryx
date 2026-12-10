// Copyright (c) Meta Platforms, Inc. and affiliates.

// Content process end (AstryxWebView revision 13): a view answering WebKit's "web content process ended" reports
// onWebContentProcessEnded (`terminated`, `willReload`, the page's URL) and reloads only with `reloadsOnContentProcessEnd`
// (the default); opted out, it loads nothing until the `reload` command, which loads the page afresh. Real WKWebViews in
// the host app's window. The delegate method is called directly (endContentProcessForTesting): ending a real content
// process needs WebKit's private API, and a page that exhausts memory is neither reliable nor safe on a shared machine.
#import <XCTest/XCTest.h>
#import <WebKit/WebKit.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>

#import "AstryxWebView.h"

/** The view's `reload` command (its codegen protocol, declared in AstryxWebView.mm): what JavaScript's `ref.reload()` calls. */
@interface AstryxWebView (ContentProcessEndTesting)
- (void)reload;
@end

@interface AstryxWebContentProcessEndHostedTests : XCTestCase
@end

@implementation AstryxWebContentProcessEndHostedTests {
  NSMutableArray<AstryxWebView *> *_views;
  UIWindow *_window;
}

- (void)setUp
{
  [super setUp];
  _views = [NSMutableArray array];
  UIWindowScene *scene = nil;
  for (UIScene *candidate in UIApplication.sharedApplication.connectedScenes) {
    if ([candidate isKindOfClass:UIWindowScene.class]) scene = (UIWindowScene *)candidate;
  }
  XCTAssertNotNil(scene, @"the hosted tests run in a window scene");
  _window = [[UIWindow alloc] initWithWindowScene:scene];
  _window.rootViewController = [UIViewController new];
  [_window makeKeyAndVisible];
}

- (void)tearDown
{
  for (AstryxWebView *view in _views) [view removeFromSuperview];
  _views = nil;
  _window.hidden = YES;
  _window = nil;
  [super tearDown];
}

- (void)spin:(NSTimeInterval)seconds
{
  [NSRunLoop.mainRunLoop runMode:NSDefaultRunLoopMode beforeDate:[NSDate dateWithTimeIntervalSinceNow:seconds]];
}

- (BOOL)waitFor:(BOOL (^)(void))condition timeout:(NSTimeInterval)timeout
{
  NSDate *end = [NSDate dateWithTimeIntervalSinceNow:timeout];
  while (!condition() && [end timeIntervalSinceNow] > 0) [self spin:0.02];
  return condition();
}

/** An inline page in the host's window, loaded (its first onWebLoad reported). */
- (AstryxWebView *)mountReloading:(BOOL)reloads
{
  AstryxWebView *view = [[AstryxWebView alloc] initWithFrame:CGRectMake(0, 0, 320, 480)];
  [_window.rootViewController.view addSubview:view];
  [_views addObject:view];
  auto props = std::make_shared<facebook::react::AstryxWebViewProps>();
  props->html = "<!doctype html><html><body><p>page</p></body></html>";
  props->reloadsOnContentProcessEnd = reloads;
  [view updateProps:props oldProps:nullptr];
  XCTAssertTrue([self waitFor:^BOOL {
    return view.loadEventsForTesting == 1;
  } timeout:20], @"the page loads");
  return view;
}

- (void)testByDefaultTheEndIsReportedAndThePageLoadsAgain
{
  AstryxWebView *view = [self mountReloading:YES];
  [view endContentProcessForTesting];
  NSArray<NSDictionary *> *ends = view.contentProcessEndsForTesting;
  XCTAssertEqual(ends.count, 1u);
  XCTAssertEqualObjects(ends.firstObject[@"reason"], @"terminated");
  XCTAssertEqualObjects(ends.firstObject[@"willReload"], @YES);
  XCTAssertTrue([self waitFor:^BOOL {
    return view.loadEventsForTesting == 2;
  } timeout:20], @"the view reloads by itself (as before revision 13)");
}

- (void)testOptedOutTheEndIsReportedAndNothingLoadsUntilTheReloadCommand
{
  AstryxWebView *view = [self mountReloading:NO];
  WKWebView *page = view.webViewForTesting;
  [view endContentProcessForTesting];
  NSArray<NSDictionary *> *ends = view.contentProcessEndsForTesting;
  XCTAssertEqual(ends.count, 1u);
  XCTAssertEqualObjects(ends.firstObject[@"reason"], @"terminated");
  XCTAssertEqualObjects(ends.firstObject[@"willReload"], @NO);
  [self spin:1.5];
  XCTAssertEqual(view.loadEventsForTesting, 1u, @"no reload: the app shows its own card");
  XCTAssertFalse(page.isLoading);
  // The app asks for the page again.
  [view reload];
  XCTAssertTrue([self waitFor:^BOOL {
    return view.loadEventsForTesting == 2;
  } timeout:20], @"the reload command loads the page afresh");
  XCTAssertEqual(view.webViewForTesting, page, @"the same WKWebView (WebKit starts a new content process for it)");
  // A second end, still opted out: reported again, no reload.
  [view endContentProcessForTesting];
  XCTAssertEqual(view.contentProcessEndsForTesting.count, 2u);
  [self spin:1.0];
  XCTAssertEqual(view.loadEventsForTesting, 2u);
}

- (void)testARecycledViewStartsWithTheDefault
{
  AstryxWebView *view = [self mountReloading:NO];
  [view endContentProcessForTesting];
  [view prepareForRecycle];
  XCTAssertEqual(view.contentProcessEndsForTesting.count, 0u, @"the next use starts with nothing ended");
  auto props = std::make_shared<facebook::react::AstryxWebViewProps>();
  props->html = "<!doctype html><html><body><p>next</p></body></html>";
  [view updateProps:props oldProps:nullptr];
  NSUInteger loaded = view.loadEventsForTesting;
  XCTAssertTrue([self waitFor:^BOOL {
    return view.loadEventsForTesting > loaded;
  } timeout:20]);
  [view endContentProcessForTesting];
  XCTAssertEqualObjects(view.contentProcessEndsForTesting.firstObject[@"willReload"], @YES, @"the default (reload) again");
}

@end
