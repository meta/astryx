// Copyright (c) Meta Platforms, Inc. and affiliates.

// The web data lifetime rule (docs/architecture/web-storage-policy.md; the Android twin is AstryxWebDataLifetimeTest.kt):
// per namespace, under `clearsWhenLastViewCloses`, the first shared-store view up writes the pending mark, the last one
// to go schedules a clear that runs only if no view came up in the meantime, a clear with no view up removes the mark,
// `clear()` runs whatever the count, and the start sweep clears only namespaces with no live view. With the policy off
// nothing is scheduled or marked. Vectors shared with the JVM test, byte for byte in intent.
#import <XCTest/XCTest.h>

#import "AstryxWebData.h"
#import "AstryxWebView.h"
#import <AstryxPlatform/AstryxProjectNetworking.h>
#import <WebKit/WebKit.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>

@interface AstryxWebDataLifetimeTests : XCTestCase
@end

@implementation AstryxWebDataLifetimeTests {
  AstryxWebDataLifetime *_rule;
  NSMutableArray<dispatch_block_t> *_scheduled;
  NSMutableArray<NSString *> *_clears;
  NSMutableArray<NSString *> *_marks;
  NSString *_clearError;
}

- (void)setUp
{
  _rule = [AstryxWebDataLifetime new];
  _scheduled = [NSMutableArray array];
  _clears = [NSMutableArray array];
  _marks = [NSMutableArray array];
  _clearError = nil;
  // The test case outlives the rule (both are torn down together), so the blocks hold the records, not the case.
  NSMutableArray<dispatch_block_t> *scheduled = _scheduled;
  NSMutableArray<NSString *> *clears = _clears;
  NSMutableArray<NSString *> *marks = _marks;
  __weak AstryxWebDataLifetimeTests *weakSelf = self;
  _rule.schedule = ^(dispatch_block_t block) {
    [scheduled addObject:block];
  };
  _rule.clear = ^(NSString *ns, void (^done)(NSString *_Nullable)) {
    [clears addObject:ns];
    AstryxWebDataLifetimeTests *strongSelf = weakSelf;
    done(strongSelf != nil ? strongSelf->_clearError : nil);
  };
  _rule.mark = ^(NSString *ns, BOOL pending) {
    [marks addObject:[NSString stringWithFormat:@"%@:%@", pending ? @"mark" : @"unmark", ns]];
  };
}

- (void)runScheduled
{
  NSArray<dispatch_block_t> *blocks = [_scheduled copy];
  [_scheduled removeAllObjects];
  for (dispatch_block_t block in blocks) block();
}

- (void)testPolicyOffCountsViewsAndDoesNothingElse
{
  [_rule viewOpenedInNamespace:@"app"];
  [_rule viewOpenedInNamespace:@"app"];
  XCTAssertEqual([_rule liveViewsInNamespace:@"app"], 2u);
  [_rule viewClosedInNamespace:@"app"];
  [_rule viewClosedInNamespace:@"app"];
  XCTAssertEqual([_rule liveViewsInNamespace:@"app"], 0u);
  // One close too many (a view that was never counted) is ignored.
  [_rule viewClosedInNamespace:@"app"];
  XCTAssertEqual([_rule liveViewsInNamespace:@"app"], 0u);
  XCTAssertEqual(_scheduled.count, 0u);
  XCTAssertEqual(_clears.count, 0u);
  XCTAssertEqual(_marks.count, 0u);
}

- (void)testLastViewClosingUnderThePolicyClearsAfterAScheduleAndUnmarks
{
  [_rule setPolicy:YES forNamespace:@"app"];
  XCTAssertTrue([_rule policyForNamespace:@"app"]);
  [_rule viewOpenedInNamespace:@"app"];
  XCTAssertEqualObjects(_marks, @[ @"mark:app" ]);
  [_rule viewOpenedInNamespace:@"app"];
  XCTAssertEqualObjects(_marks, @[ @"mark:app" ], @"marked once");
  [_rule viewClosedInNamespace:@"app"];
  XCTAssertEqual(_scheduled.count, 0u, @"one view still up: nothing scheduled");
  [_rule viewClosedInNamespace:@"app"];
  XCTAssertEqual(_scheduled.count, 1u);
  XCTAssertEqual(_clears.count, 0u, @"the clear waits for the schedule");
  [self runScheduled];
  XCTAssertEqualObjects(_clears, @[ @"app" ]);
  XCTAssertEqualObjects(_marks, (@[ @"mark:app", @"unmark:app" ]));
}

- (void)testAViewReplacedBeforeTheScheduleRunsCancelsTheClear
{
  [_rule setPolicy:YES forNamespace:@"app"];
  [_rule viewOpenedInNamespace:@"app"];
  [_rule viewClosedInNamespace:@"app"];
  XCTAssertEqual(_scheduled.count, 1u);
  // The same frame mounts the replacement (a `key` change): the scheduled clear finds a view up and does nothing.
  [_rule viewOpenedInNamespace:@"app"];
  [self runScheduled];
  XCTAssertEqual(_clears.count, 0u);
  XCTAssertEqualObjects(_marks, @[ @"mark:app" ], @"still marked: a view is up");
  // And a close after that schedules again.
  [_rule viewClosedInNamespace:@"app"];
  [self runScheduled];
  XCTAssertEqualObjects(_clears, @[ @"app" ]);
}

- (void)testAStaleScheduleAfterOpenAndCloseAgainClearsOnce
{
  [_rule setPolicy:YES forNamespace:@"app"];
  [_rule viewOpenedInNamespace:@"app"];
  [_rule viewClosedInNamespace:@"app"];
  [_rule viewOpenedInNamespace:@"app"];
  [_rule viewClosedInNamespace:@"app"];
  XCTAssertEqual(_scheduled.count, 2u);
  [self runScheduled];
  XCTAssertEqualObjects(_clears, @[ @"app" ], @"the first schedule is stale (its generation moved on); the second clears");
}

- (void)testNamespacesAreCountedApart
{
  [_rule setPolicy:YES forNamespace:@"app"];
  [_rule setPolicy:YES forNamespace:@"preview-0123456789abcdef"];
  [_rule viewOpenedInNamespace:@"app"];
  [_rule viewOpenedInNamespace:@"preview-0123456789abcdef"];
  [_rule viewClosedInNamespace:@"preview-0123456789abcdef"];
  [self runScheduled];
  XCTAssertEqualObjects(_clears, @[ @"preview-0123456789abcdef" ], @"the app's view is still up: only the project's store is cleared");
  XCTAssertEqual([_rule liveViewsInNamespace:@"app"], 1u);
  XCTAssertEqualObjects(_marks, (@[ @"mark:app", @"mark:preview-0123456789abcdef", @"unmark:preview-0123456789abcdef" ]));
}

- (void)testPolicySetWhileAViewIsUpMarksAtOnceAndPolicyOffStopsClearing
{
  [_rule viewOpenedInNamespace:@"app"];
  XCTAssertEqual(_marks.count, 0u);
  [_rule setPolicy:YES forNamespace:@"app"];
  XCTAssertEqualObjects(_marks, @[ @"mark:app" ]);
  [_rule setPolicy:NO forNamespace:@"app"];
  XCTAssertEqualObjects(_marks, (@[ @"mark:app", @"unmark:app" ]), @"policy off: the mark goes, so no start sweep wipes a store the app chose to keep");
  [_rule viewClosedInNamespace:@"app"];
  [self runScheduled];
  XCTAssertEqual(_clears.count, 0u, @"policy off: the last close clears nothing");
}

- (void)testExplicitClearRunsWhateverTheCountAndUnmarksOnlyWhenNoViewIsUp
{
  [_rule setPolicy:YES forNamespace:@"app"];
  [_rule viewOpenedInNamespace:@"app"];
  __block NSString *result = @"pending";
  [_rule clearNamespace:@"app" completion:^(NSString *_Nullable error) {
    result = error ?: @"";
  }];
  XCTAssertEqualObjects(result, @"");
  XCTAssertEqualObjects(_clears, @[ @"app" ]);
  XCTAssertEqualObjects(_marks, @[ @"mark:app" ], @"a view is still up: the mark stays");
  [_rule viewClosedInNamespace:@"app"];
  [self runScheduled];
  XCTAssertEqualObjects(_marks, (@[ @"mark:app", @"unmark:app" ]));
  // A failed clear keeps the mark (the next start sweeps) and reports.
  _clearError = @"WebKit refused";
  [_rule viewOpenedInNamespace:@"app"];
  [_rule viewClosedInNamespace:@"app"];
  [self runScheduled];
  XCTAssertEqualObjects(_marks.lastObject, @"mark:app");
}

- (void)testStartSweepClearsPendingNamespacesWithoutALiveView
{
  [_rule viewOpenedInNamespace:@"app"];
  [_rule sweepPending:@[ @"app", @"preview-0123456789abcdef" ]];
  XCTAssertEqualObjects(_clears, @[ @"preview-0123456789abcdef" ], @"the app has a view up already: left to its own close");
  XCTAssertEqualObjects(_marks, @[ @"unmark:preview-0123456789abcdef" ]);
}

/**
 * The view's side of the count (the process's shared rule): a shared-store AstryxWebView counts from its first props
 * (its WKWebView is made then) and leaves the count when Fabric recycles it or lets it go — no `close` of its own —
 * and counts again when a recycled view is used again. An ephemeral view never counts.
 */
- (void)testAWebViewCountsWhileItIsUpAndLeavesOnRecycleOrDealloc
{
  AstryxWebDataLifetime *shared = AstryxWebDataSharedLifetime();
  NSUInteger before = [shared liveViewsInNamespace:@"app"];
  @autoreleasepool {
    AstryxWebView *view = [[AstryxWebView alloc] initWithFrame:CGRectMake(0, 0, 320, 480)];
    XCTAssertEqual([shared liveViewsInNamespace:@"app"], before, @"nothing counted before the first props");
    auto props = std::make_shared<facebook::react::AstryxWebViewProps>();
    [view updateProps:props oldProps:nullptr];
    XCTAssertEqual([shared liveViewsInNamespace:@"app"], before + 1, @"a shared-store view counts once its WKWebView is made");
    [view updateProps:props oldProps:props];
    XCTAssertEqual([shared liveViewsInNamespace:@"app"], before + 1, @"counted once, however many props updates");
    // Fabric recycles the view: its screen is gone, with no close call of the view's own.
    [view prepareForRecycle];
    XCTAssertEqual([shared liveViewsInNamespace:@"app"], before, @"recycled: out of the count");
    [view updateProps:props oldProps:nullptr];
    XCTAssertEqual([shared liveViewsInNamespace:@"app"], before + 1, @"used again: counted again");
    // An ephemeral view (a store of its own) never counts; the rebuild takes the shared-store count with it.
    auto ephemeral = std::make_shared<facebook::react::AstryxWebViewProps>();
    ephemeral->ephemeral = true;
    [view updateProps:ephemeral oldProps:props];
    XCTAssertEqual([shared liveViewsInNamespace:@"app"], before, @"ephemeral: not a shared-store view");
    [view updateProps:props oldProps:ephemeral];
    XCTAssertEqual([shared liveViewsInNamespace:@"app"], before + 1);
    view = nil;
  }
  // Fabric let the view go (dealloc, no recycle): out of the count.
  XCTAssertEqual([shared liveViewsInNamespace:@"app"], before, @"deallocated: out of the count");
}

// Revision 9 (docs/architecture/web-storage-policy.md §2.6): the app's page store is a store of its own, apart from
// the default store (the fetch jar) and from every project's store; before iOS 17 the app's pages fall back.
- (void)testThePageStoreIdentifierIsStableAndApartFromTheDefaultAndProjectStores
{
  NSUUID *pages = AstryxPageDataStoreIdentifier();
  XCTAssertNotNil(pages);
  XCTAssertEqualObjects(pages, AstryxPageDataStoreIdentifier(), @"stable across calls (and launches: name-based)");
  XCTAssertNil(AstryxWebsiteDataStoreIdentifier(@"app"), @"the app namespace itself still names no store: its fetch jar is the shared one");
  XCTAssertNotEqualObjects(pages, AstryxWebsiteDataStoreIdentifier(@"preview-0123456789abcdef"));
  // Its own derivation domain: no namespace string fed to the project derivation lands on it.
  XCTAssertNotEqualObjects(pages, AstryxWebsiteDataStoreIdentifier(@"app-pages"), @"no project namespace maps to the page store's identifier");
  XCTAssertNotEqualObjects(pages, AstryxWebsiteDataStoreIdentifier(@"app"), @"app names no store, but never this one either");
  XCTAssertNotEqualObjects(pages, AstryxWebsiteDataStoreIdentifier(@"pages"));
  uuid_t bytes;
  [pages getUUIDBytes:bytes];
  XCTAssertEqual(bytes[6] & 0xF0, 0x50, @"version-5 layout, as a project's identifier");
  XCTAssertEqual(bytes[8] & 0xC0, 0x80);
}

- (void)testThePageStoreFallbackIsTheAppsSharedStoreViewsBeforeIOS17Only
{
  BOOL supported = AstryxPageDataStoreSupported();
  if (@available(iOS 17.0, *)) {
    XCTAssertTrue(supported);
  } else {
    XCTAssertFalse(supported);
  }
  XCTAssertEqual(AstryxWebPageStoreFallback(nil, NO), !supported, @"the app's shared-store views: the fallback exactly where the page store is missing");
  XCTAssertFalse(AstryxWebPageStoreFallback(nil, YES), @"an ephemeral view has a store of its own");
  XCTAssertFalse(AstryxWebPageStoreFallback(@"preview-0123456789abcdef", NO), @"a project's views have the project's store");
}

- (void)testAnAppPageViewUsesThePageStoreNotTheDefaultOne API_AVAILABLE(ios(17.0))
{
  if (!AstryxPageDataStoreSupported()) return;
  @autoreleasepool {
    AstryxWebView *view = [[AstryxWebView alloc] initWithFrame:CGRectMake(0, 0, 320, 480)];
    auto props = std::make_shared<facebook::react::AstryxWebViewProps>();
    [view updateProps:props oldProps:nullptr];
    // The page the view shows (inside its engine-neutral content view).
    WKWebView *webView = view.webViewForTesting;
    XCTAssertNotNil(webView);
    XCTAssertTrue([webView isDescendantOfView:view]);
    WKWebsiteDataStore *store = webView.configuration.websiteDataStore;
    XCTAssertTrue(store.persistent, @"a shared-store view's store is persistent");
    XCTAssertNotEqualObjects(store, WKWebsiteDataStore.defaultDataStore, @"never the default store (the app's fetch jar)");
    XCTAssertEqualObjects(store.identifier, AstryxPageDataStoreIdentifier());
    view = nil;
  }
}

@end
