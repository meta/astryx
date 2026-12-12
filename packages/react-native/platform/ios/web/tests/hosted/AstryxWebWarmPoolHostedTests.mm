// Copyright (c) Meta Platforms, Inc. and affiliates.

// Warm pages (AstryxWebBundles version 3, AstryxWebView revision 12; AstryxWebWarmPool.mm): a view with `warm` adopts a
// loaded page and reports its load at once; a second mount with no page re-warmed yet builds its own; a memory warning
// drops the pool; a taken page is never parked or handed out again. Real WKWebViews over a fixture bundle folder, in
// the host app's window (the pool parks there).
#import <XCTest/XCTest.h>
#import <WebKit/WebKit.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>

#import "AstryxWebBundles.h"
#import "AstryxWebView.h"
#import "AstryxWebWarmPool.h"

static NSString *const kBundle = @"warm-test";

@interface AstryxWebWarmPoolHostedTests : XCTestCase
@end

@implementation AstryxWebWarmPoolHostedTests {
  NSURL *_root;
  NSMutableArray<AstryxWebView *> *_views;
  /** The app's key window the pool parks in (CocoaPods' AppHost shows none of its own). */
  UIWindow *_window;
}

- (void)setUp
{
  [super setUp];
  _root = [NSFileManager.defaultManager.temporaryDirectory URLByAppendingPathComponent:[NSString stringWithFormat:@"astryx-warm-%@", NSUUID.UUID.UUIDString]];
  [NSFileManager.defaultManager createDirectoryAtURL:_root withIntermediateDirectories:YES attributes:nil error:nil];
  [@"<!doctype html><html><head><meta charset=utf-8></head><body><p id=t>warm</p><script>window.astryx.postMessage('ready');</script></body></html>" writeToURL:[_root URLByAppendingPathComponent:@"index.html"] atomically:YES encoding:NSUTF8StringEncoding error:nil];
  AstryxWebBundleRegister(kBundle, _root, @"app");
  AstryxWebWarmSetRewarmDelayForTesting(0.05);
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
  AstryxWebWarmResetForTesting();
  _window.hidden = YES;
  _window = nil;
  AstryxWebWarmSetRewarmDelayForTesting(-1);
  AstryxWebBundleRemove(kBundle, @"app");
  [self spin:0.1];
  [NSFileManager.defaultManager removeItemAtURL:_root error:nil];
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

- (NSUInteger)ready
{
  return AstryxWebWarmReadyCountForTesting(kBundle, @"/index.html", @"app");
}

- (void)prewarm:(NSInteger)count
{
  NSDictionary *answer = AstryxWebWarmPrewarm(kBundle, @"/index.html", count, @"app");
  XCTAssertEqualObjects(answer[@"status"], @"ok", @"%@", answer);
  XCTAssertTrue([self waitFor:^BOOL {
    return [self ready] == (NSUInteger)count;
  } timeout:20], @"the pool loads %ld pages", (long)count);
}

/** A bundle view of the fixture with `warm`, mounted in the host's window and given its first props. */
- (AstryxWebView *)mountWarm:(BOOL)warm
{
  AstryxWebView *view = [[AstryxWebView alloc] initWithFrame:CGRectMake(0, 0, 320, 480)];
  [_window.rootViewController.view addSubview:view];
  [_views addObject:view];
  auto props = std::make_shared<facebook::react::AstryxWebViewProps>();
  props->bundleName = "warm-test";
  props->warm = warm;
  [view updateProps:props oldProps:nullptr];
  return view;
}

- (void)testAViewWithWarmAdoptsALoadedPageAndReportsItsLoadAtOnce
{
  [self prewarm:1];
  NSArray<WKWebView *> *held = AstryxWebWarmHeldViewsForTesting();
  XCTAssertEqual(held.count, 1u);
  WKWebView *parked = held.firstObject;
  XCTAssertEqualWithAccuracy(parked.alpha, 0.01, 0.001, @"parked out of sight");
  XCTAssertFalse(parked.userInteractionEnabled);
  XCTAssertTrue(parked.accessibilityElementsHidden);
  XCTAssertEqual(parked.window, _window, @"parked in the app's key window (a page outside a window runs slowly)");
  XCTAssertEqual(parked.superview, _window, @"below everything: in the window itself, under the root view");
  XCTAssertEqual(_window.subviews.firstObject, parked);

  AstryxWebView *view = [self mountWarm:YES];
  XCTAssertTrue(view.adoptedWarmPageForTesting);
  XCTAssertEqual(view.webViewForTesting, parked, @"the loaded page itself, not a new one");
  XCTAssertEqual(view.loadEventsForTesting, 1u, @"onLoad at once: within the first props update, no load");
  XCTAssertEqual(view.webViewForTesting.superview, view);
  XCTAssertEqual(view.webViewForTesting.alpha, 1.0);
  XCTAssertTrue(view.webViewForTesting.userInteractionEnabled);
  XCTAssertFalse(view.webViewForTesting.accessibilityElementsHidden);
  XCTAssertEqualObjects(view.webViewForTesting.URL.absoluteString, @"astryx-bundle://warm-test/index.html");
  XCTAssertFalse([AstryxWebWarmHeldViewsForTesting() containsObject:parked], @"taken: no longer the pool's");
  // The same props again: no reload and no second load report.
  [self spin:0.3];
  XCTAssertEqual(view.loadEventsForTesting, 1u);
}

- (void)testASecondMountBeforeTheRewarmBuildsItsOwnPageWithNoError
{
  AstryxWebWarmSetRewarmDelayForTesting(120); // no replacement within the test
  [self prewarm:1];
  AstryxWebView *first = [self mountWarm:YES];
  XCTAssertTrue(first.adoptedWarmPageForTesting);
  AstryxWebView *second = [self mountWarm:YES];
  XCTAssertFalse(second.adoptedWarmPageForTesting, @"no page ready: built as usual");
  XCTAssertNotNil(second.webViewForTesting);
  XCTAssertNotEqual(second.webViewForTesting, first.webViewForTesting, @"never the page another view took");
  XCTAssertEqual(second.loadEventsForTesting, 0u, @"its own page is still loading");
  XCTAssertTrue([self waitFor:^BOOL {
    return second.loadEventsForTesting == 1;
  } timeout:20], @"and it loads normally");
  // Without `warm` a view never adopts, even with a page ready.
  AstryxWebWarmSetRewarmDelayForTesting(0.05);
  AstryxWebWarmPrewarm(kBundle, @"/index.html", 1, @"app");
  XCTAssertTrue([self waitFor:^BOOL {
    return [self ready] == 1;
  } timeout:20]);
  AstryxWebView *cold = [self mountWarm:NO];
  XCTAssertFalse(cold.adoptedWarmPageForTesting);
  XCTAssertEqual([self ready], 1u, @"the warm page stays in the pool");
}

- (void)testAMemoryWarningDropsThePoolAndTheForegroundWarmsItAgain
{
  [self prewarm:2];
  NSArray<WKWebView *> *held = AstryxWebWarmHeldViewsForTesting();
  [NSNotificationCenter.defaultCenter postNotificationName:UIApplicationDidReceiveMemoryWarningNotification object:UIApplication.sharedApplication];
  XCTAssertEqual(AstryxWebWarmHeldViewsForTesting().count, 0u, @"every page dropped");
  for (WKWebView *page in held) XCTAssertNil(page.superview, @"and taken out of the window");
  [self spin:0.3];
  XCTAssertEqual(AstryxWebWarmHeldViewsForTesting().count, 0u, @"held cold: nothing warmed again until the foreground");
  AstryxWebView *view = [self mountWarm:YES];
  XCTAssertFalse(view.adoptedWarmPageForTesting, @"none to adopt: the view loads its own");
  [NSNotificationCenter.defaultCenter postNotificationName:UIApplicationWillEnterForegroundNotification object:UIApplication.sharedApplication];
  XCTAssertTrue([self waitFor:^BOOL {
    return [self ready] == 2;
  } timeout:20], @"warmed again on the return to the foreground");
}

- (void)testATakenPageIsNeverParkedOrHandedOutAgain
{
  [self prewarm:1];
  AstryxWebView *first = [self mountWarm:YES];
  WKWebView *taken = first.webViewForTesting;
  XCTAssertTrue(first.adoptedWarmPageForTesting);
  XCTAssertTrue([self waitFor:^BOOL {
    return [self ready] == 1;
  } timeout:20], @"a replacement is warmed after the take");
  XCTAssertFalse([AstryxWebWarmHeldViewsForTesting() containsObject:taken], @"the replacement is a new page");
  // The view goes (Fabric recycles it): its page goes with it, never back to the pool.
  [first prepareForRecycle];
  [first removeFromSuperview];
  XCTAssertFalse([AstryxWebWarmHeldViewsForTesting() containsObject:taken]);
  XCTAssertNotEqual(taken.superview.class, UIWindow.class, @"never parked in a window again");
  AstryxWebView *second = [self mountWarm:YES];
  XCTAssertTrue(second.adoptedWarmPageForTesting);
  XCTAssertNotEqual(second.webViewForTesting, taken, @"the next view gets the replacement, never the taken page");
  // A release drops the pool's pages; a prewarm of an unknown bundle keeps nothing.
  NSDictionary *again = AstryxWebWarmPrewarm(kBundle, @"/index.html", 1, @"app");
  AstryxWebWarmRelease(again[@"poolId"], @"app");
  XCTAssertEqual(AstryxWebWarmHeldViewsForTesting().count, 0u);
  XCTAssertEqualObjects(AstryxWebWarmPrewarm(@"no-such-bundle", @"/index.html", 1, @"app")[@"reason"], @"not-found");
  XCTAssertEqualObjects(AstryxWebWarmPrewarm(kBundle, @"/../x", 1, @"app")[@"reason"], @"invalid-config");
  XCTAssertEqualObjects(AstryxWebWarmPrewarm(kBundle, @"/index.html", 0, @"app")[@"reason"], @"invalid-config");
  // A Preview project's runtime keeps no warm pages (its code would run hidden in the app's window): not-allowed, nothing held.
  AstryxWebBundleRegister(kBundle, _root, @"preview-0123456789abcdef");
  XCTAssertEqualObjects(AstryxWebWarmPrewarm(kBundle, @"/index.html", 1, @"preview-0123456789abcdef")[@"reason"], @"not-allowed");
  XCTAssertEqual(AstryxWebWarmHeldViewsForTesting().count, 0u);
  AstryxWebBundleRemove(kBundle, @"preview-0123456789abcdef");
  // The runtime going releases its pools.
  AstryxWebWarmPrewarm(kBundle, @"/index.html", 1, @"app");
  XCTAssertEqual(AstryxWebWarmHeldViewsForTesting().count, 1u);
  AstryxWebWarmReleaseRuntime(@"app");
  XCTAssertEqual(AstryxWebWarmHeldViewsForTesting().count, 0u);
}

@end
