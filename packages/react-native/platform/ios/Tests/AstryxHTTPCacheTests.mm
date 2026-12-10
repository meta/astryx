// Copyright (c) Meta Platforms, Inc. and affiliates.

// The app's HTTP cache (ios/network/AstryxProjectNetworking.mm; docs/architecture/http-cache-policy.md): the clear
// AstryxWebData's `clear` runs in the app's runtime (version 3) empties the app runtime's HTTP cache (AstryxAppHTTPCache) —
// entries stored on disk before, none in memory or on disk after — and React Native's decoded-image memory cache through
// the image loader's `imageCache`; the bounded clear answers once; the memory policy makes a cache that writes nothing to
// disk and deletes the disk store an earlier launch left; React Native's networking and the app runtime's sessions are
// handed that cache; and NSURLCache.sharedURLCache is never replaced (every case checks it is the same object after).
// Each case puts its own cache in place (AstryxSetAppHTTPCacheForTesting) and the made one back after.
//
// Determinism: NSURLCache writes and removes on a queue of its own. A case that cleared right after storing raced the
// insert (batch-66 saw an earlier launch's entry still answered 5 s after its removal; the store had not committed when
// the removal ran). Every case now stores, then waits until the cache's on-disk database (`Cache.db`) holds each row —
// the committed state a later launch would read — before it clears, and counts that database's rows again to prove the
// clear (0 rows). The production residue removal runs at process start on a cache this process never wrote to, so it
// has no insert to race.
#import <XCTest/XCTest.h>
#import <sqlite3.h>

#import "AstryxProjectNetworking.h"

#import <React/RCTHTTPRequestHandler.h>
#import <React/RCTURLRequestDelegate.h>

/** RCTImageLoader's shape as the clear reads it: `imageCache` answering an object with `clearCache`. */
@interface AstryxFakeImageCache : NSObject
@property (nonatomic) NSInteger clears;
- (void)clearCache;
@end

@implementation AstryxFakeImageCache
- (void)clearCache
{
  self.clears += 1;
}
@end

@interface AstryxFakeImageLoader : NSObject
@property (nonatomic, strong, nullable) id cache;
- (id)imageCache;
@end

@implementation AstryxFakeImageLoader
- (id)imageCache
{
  return self.cache;
}
@end

/**
 * A cacheable 200 (Cache-Control: max-age=600, 30 000 bytes) for `https://inflight.astryx.test/…`, served in-process so a
 * request can be held in flight: a path starting `/hold` sends its response head, then waits for `release` before its
 * body and its end. `started` is signalled once a held request is underway.
 */
@interface AstryxHeldProtocol : NSURLProtocol
@end

static dispatch_semaphore_t gAstryxHeldStarted;
static dispatch_semaphore_t gAstryxHeldRelease;

@implementation AstryxHeldProtocol

+ (BOOL)canInitWithRequest:(NSURLRequest *)request
{
  return [request.URL.host isEqualToString:@"inflight.astryx.test"];
}

+ (NSURLRequest *)canonicalRequestForRequest:(NSURLRequest *)request
{
  return request;
}

- (void)startLoading
{
  NSHTTPURLResponse *response = [[NSHTTPURLResponse alloc] initWithURL:self.request.URL statusCode:200 HTTPVersion:@"HTTP/1.1" headerFields:@{@"Cache-Control" : @"max-age=600", @"Content-Length" : @"30000"}];
  [self.client URLProtocol:self didReceiveResponse:response cacheStoragePolicy:NSURLCacheStorageAllowed];
  BOOL hold = [self.request.URL.path hasPrefix:@"/hold"];
  dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
    if (hold) {
      dispatch_semaphore_signal(gAstryxHeldStarted);
      dispatch_semaphore_wait(gAstryxHeldRelease, dispatch_time(DISPATCH_TIME_NOW, (int64_t)(20 * NSEC_PER_SEC)));
    }
    [self.client URLProtocol:self didLoadData:[NSMutableData dataWithLength:30000]];
    [self.client URLProtocolDidFinishLoading:self];
  });
}

- (void)stopLoading
{
}

@end

/** RCTURLRequestDelegate that records nothing (React Native's handler needs one to send). */
@interface AstryxIgnoringRequestDelegate : NSObject <RCTURLRequestDelegate>
@end

@implementation AstryxIgnoringRequestDelegate
- (void)URLRequest:(id)requestToken didSendDataWithProgress:(int64_t)bytesSent
{
}
- (void)URLRequest:(id)requestToken didReceiveResponse:(NSURLResponse *)response
{
}
- (void)URLRequest:(id)requestToken didReceiveData:(NSData *)data
{
}
- (void)URLRequest:(id)requestToken didCompleteWithError:(NSError *)error
{
}
@end

@interface AstryxHTTPCacheTests : XCTestCase
@end

@implementation AstryxHTTPCacheTests {
  NSURLCache *_shared;
}

- (void)setUp
{
  _shared = NSURLCache.sharedURLCache;
}

- (void)tearDown
{
  XCTAssertEqual(NSURLCache.sharedURLCache, _shared, @"the platform never replaces the app's shared cache");
  AstryxSetAppHTTPCacheForTesting(nil);
}

static NSURLRequest *AstryxCacheRequest(NSString *path)
{
  return [NSURLRequest requestWithURL:[NSURL URLWithString:[@"https://cache.astryx.test/" stringByAppendingString:path]]];
}

/** A cacheable 200 with a body large enough to land in the disk store (iOS keeps small bodies inline in its database). */
static NSCachedURLResponse *AstryxCachedResponse(NSURLRequest *request)
{
  NSHTTPURLResponse *response = [[NSHTTPURLResponse alloc] initWithURL:request.URL statusCode:200 HTTPVersion:@"HTTP/1.1" headerFields:@{@"Cache-Control" : @"max-age=600", @"Content-Type" : @"application/octet-stream"}];
  NSMutableData *body = [NSMutableData dataWithLength:64 * 1024];
  memset(body.mutableBytes, 'a', body.length);
  return [[NSCachedURLResponse alloc] initWithResponse:response data:body userInfo:nil storagePolicy:NSURLCacheStorageAllowed];
}

/** Waits (bounded) until `condition` holds; the cache writes and empties its disk store on a queue of its own. */
static BOOL AstryxEventually(NSTimeInterval seconds, BOOL (^condition)(void))
{
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:seconds];
  while (!condition()) {
    if (deadline.timeIntervalSinceNow <= 0) return NO;
    [NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.05]];
  }
  return YES;
}

/**
 * The committed rows of the cache's on-disk database (the `Cache.db` under `directory`, CFNetwork's
 * `cfurl_cache_response`): what a later launch, or anyone reading the file, would find. 0 when there is no database
 * file at all; -1 while it cannot be read (measured on macOS: removeAllCachedResponses deletes the database and makes it
 * again, so for a moment it has no table). Read-only: the cache owns the database (WAL; its -shm exists while the cache
 * has it open). The table name is CFNetwork's private schema: should a later iOS rename it, this reads -1 and the waits
 * time out with the counts in their message — a failure to look at, never a false pass.
 */
static NSInteger AstryxCommittedEntries(NSURL *directory)
{
  NSString *path = nil;
  for (NSString *relative in [NSFileManager.defaultManager enumeratorAtPath:directory.path]) {
    if ([relative.lastPathComponent isEqualToString:@"Cache.db"]) {
      path = [directory.path stringByAppendingPathComponent:relative];
      break;
    }
  }
  if (path == nil) return 0;
  sqlite3 *db = NULL;
  NSInteger count = -1;
  if (sqlite3_open_v2(path.fileSystemRepresentation, &db, SQLITE_OPEN_READONLY, NULL) == SQLITE_OK) {
    sqlite3_busy_timeout(db, 1000);
    sqlite3_stmt *statement = NULL;
    if (sqlite3_prepare_v2(db, "SELECT COUNT(*) FROM cfurl_cache_response", -1, &statement, NULL) == SQLITE_OK && sqlite3_step(statement) == SQLITE_ROW) {
      count = (NSInteger)sqlite3_column_int64(statement, 0);
    }
    sqlite3_finalize(statement);
  }
  sqlite3_close(db);
  return count;
}

/** Stores each request's response, then waits (bounded) until the database holds every one: committed, never pending. */
static BOOL AstryxStoreCommitted(NSURLCache *cache, NSArray<NSURLRequest *> *requests, NSURL *directory)
{
  for (NSURLRequest *request in requests) [cache storeCachedResponse:AstryxCachedResponse(request) forRequest:request];
  return AstryxEventually(10, ^{
    return (BOOL)(AstryxCommittedEntries(directory) == (NSInteger)requests.count);
  });
}

/** Waits (bounded) until the database holds no row, and says so. */
static BOOL AstryxNoCommittedEntry(NSURL *directory)
{
  return AstryxEventually(10, ^{
    return (BOOL)(AstryxCommittedEntries(directory) == 0);
  });
}

- (void)testThePolicyIsMemoryOnlyWhenTheInfoPlistSaysSo
{
  XCTAssertEqual(AstryxHTTPCachePolicyFromPlistValue(@"memory"), AstryxHTTPCachePolicyMemory);
  XCTAssertEqual(AstryxHTTPCachePolicyFromPlistValue(@" Memory "), AstryxHTTPCachePolicyMemory);
  XCTAssertEqual(AstryxHTTPCachePolicyFromPlistValue(@"disk"), AstryxHTTPCachePolicyDisk);
  XCTAssertEqual(AstryxHTTPCachePolicyFromPlistValue(nil), AstryxHTTPCachePolicyDisk, @"absent: the default");
  XCTAssertEqual(AstryxHTTPCachePolicyFromPlistValue(@YES), AstryxHTTPCachePolicyDisk, @"not a string: the default");
  XCTAssertEqual(AstryxHTTPCachePolicyFromPlistValue(@"ephemeral"), AstryxHTTPCachePolicyDisk);
  XCTAssertEqual(AstryxHTTPCachePolicyFromInfoPlist(), AstryxHTTPCachePolicyDisk, @"the test host declares none");
}

- (void)testTheClearEmptiesTheAppRuntimeCacheMemoryAndDisk
{
  NSURL *directory = [NSFileManager.defaultManager.temporaryDirectory URLByAppendingPathComponent:NSUUID.UUID.UUIDString isDirectory:YES];
  NSURLCache *disk = [[NSURLCache alloc] initWithMemoryCapacity:4 * 1024 * 1024 diskCapacity:64 * 1024 * 1024 directoryURL:directory];
  AstryxSetAppHTTPCacheForTesting(disk);
  NSArray<NSURLRequest *> *requests = @[ AstryxCacheRequest(@"a"), AstryxCacheRequest(@"b"), AstryxCacheRequest(@"c") ];
  XCTAssertTrue(AstryxStoreCommitted(disk, requests, directory), @"the three responses are in Cache.db before the clear (rows: %ld)", (long)AstryxCommittedEntries(directory));
  XCTAssertNotNil([disk cachedResponseForRequest:requests[0]]);
  NSUInteger filled = disk.currentDiskUsage;

  NSDate *started = NSDate.date;
  XCTAssertTrue(AstryxClearAppHTTPCache(5));
  NSTimeInterval took = -started.timeIntervalSinceNow;
  NSInteger rowsWhenItReturned = AstryxCommittedEntries(directory);
  XCTAssertTrue(AstryxNoCommittedEntry(directory), @"Cache.db holds no row after the clear (rows: %ld)", (long)AstryxCommittedEntries(directory));
  NSLog(@"AstryxHTTPCacheTests: Cache.db rows 3 before the clear, %ld when it returned, 0 after", (long)rowsWhenItReturned);

  for (NSURLRequest *request in requests) XCTAssertNil([disk cachedResponseForRequest:request], @"%@ is gone", request.URL);
  XCTAssertEqual(disk.currentMemoryUsage, 0u);
  // The disk store shrank to its own floor (the database file stays): measured, printed for the record.
  NSLog(@"AstryxHTTPCacheTests: disk usage filled %lu, after the clear %lu, clear took %.2f s", (unsigned long)filled, (unsigned long)disk.currentDiskUsage, took);
  XCTAssertLessThan(disk.currentDiskUsage, filled);
  XCTAssertLessThan(took, 2.0, @"a sign-out is not held to the bound");
  // No response file is left under the cache's directory (iOS keeps larger bodies as files beside its database).
  NSArray<NSString *> *left = [[NSFileManager.defaultManager enumeratorAtPath:directory.path].allObjects filteredArrayUsingPredicate:[NSPredicate predicateWithFormat:@"self CONTAINS 'fsCachedData/'"]];
  XCTAssertEqual(left.count, 0u, @"response files left: %@", left);
  [NSFileManager.defaultManager removeItemAtURL:directory error:nil];
}

- (void)testTheMemoryPolicyWritesNothingToDiskAndAnEarlierDiskStoreIsDeleted
{
  NSURL *directory = [NSFileManager.defaultManager.temporaryDirectory URLByAppendingPathComponent:NSUUID.UUID.UUIDString isDirectory:YES];
  NSURLCache *capacities = [[NSURLCache alloc] initWithMemoryCapacity:4 * 1024 * 1024 diskCapacity:64 * 1024 * 1024 directoryURL:nil];

  // Disk: a gated cache with the given capacities over its own store; nothing is installed anywhere.
  NSURLCache *disk = AstryxMakeAppHTTPCache(AstryxHTTPCachePolicyDisk, capacities, directory);
  XCTAssertTrue([disk isKindOfClass:AstryxGatedURLCache.class]);
  XCTAssertNotEqual(NSURLCache.sharedURLCache, disk);
  XCTAssertEqual(disk.diskCapacity, capacities.diskCapacity);
  XCTAssertEqual(disk.memoryCapacity, capacities.memoryCapacity);
  NSURLRequest *old = AstryxCacheRequest(@"earlier-launch");
  // An earlier launch under disk: its entry committed to the app runtime's own store.
  XCTAssertTrue(AstryxStoreCommitted(disk, @[ old ], directory), @"the earlier launch's entry is in Cache.db (rows: %ld)", (long)AstryxCommittedEntries(directory));

  // Memory: memory only, the memory budget kept; the disk store the earlier launch left is deleted, then `done`.
  NSURLCache *memory = AstryxMakeAppHTTPCache(AstryxHTTPCachePolicyMemory, capacities, nil);
  XCTAssertTrue([memory isKindOfClass:AstryxGatedURLCache.class]);
  XCTAssertNotEqual(NSURLCache.sharedURLCache, memory);
  XCTAssertEqual(memory.diskCapacity, 0u);
  XCTAssertGreaterThanOrEqual(memory.memoryCapacity, capacities.memoryCapacity);
  NSLog(@"AstryxHTTPCacheTests: memory cache capacity %lu", (unsigned long)memory.memoryCapacity);
  XCTestExpectation *removed = [self expectationWithDescription:@"residue removed"];
  AstryxRemoveHTTPCacheResidue(AstryxHTTPCachePolicyMemory, directory, ^{
    [removed fulfill];
  });
  [self waitForExpectations:@[ removed ] timeout:10];
  XCTAssertFalse([NSFileManager.defaultManager fileExistsAtPath:directory.path], @"the earlier disk store is gone");
  // Under disk the residue removal leaves the store alone.
  NSURL *kept = [NSFileManager.defaultManager.temporaryDirectory URLByAppendingPathComponent:NSUUID.UUID.UUIDString isDirectory:YES];
  [NSFileManager.defaultManager createDirectoryAtURL:kept withIntermediateDirectories:YES attributes:nil error:nil];
  XCTestExpectation *untouched = [self expectationWithDescription:@"disk policy"];
  AstryxRemoveHTTPCacheResidue(AstryxHTTPCachePolicyDisk, kept, ^{
    [untouched fulfill];
  });
  [self waitForExpectations:@[ untouched ] timeout:10];
  XCTAssertTrue([NSFileManager.defaultManager fileExistsAtPath:kept.path]);
  [NSFileManager.defaultManager removeItemAtURL:kept error:nil];

  // What the memory cache stores stays in memory, and the clear empties it.
  AstryxSetAppHTTPCacheForTesting(memory);
  NSURLRequest *request = AstryxCacheRequest(@"memory");
  [memory storeCachedResponse:AstryxCachedResponse(request) forRequest:request];
  XCTAssertTrue(AstryxEventually(5, ^{
    return (BOOL)([memory cachedResponseForRequest:request] != nil);
  }), @"held in memory");
  [NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.5]];
  XCTAssertEqual(memory.currentDiskUsage, 0u, @"never on disk");
  XCTAssertTrue(AstryxClearAppHTTPCache(5));
  XCTAssertNil([memory cachedResponseForRequest:request]);
}

// The app runtime's requests are handed the app runtime's cache explicitly — React Native's own HTTP handler through the
// session configuration provider the platform sets at load, and the platform's app sessions — and a session the app makes
// itself keeps NSURLCache.sharedURLCache, which nothing replaced.
- (void)testReactNativesNetworkingAndTheAppSessionsUseTheAppRuntimeCache
{
  NSURL *directory = [NSFileManager.defaultManager.temporaryDirectory URLByAppendingPathComponent:NSUUID.UUID.UUIDString isDirectory:YES];
  NSURLCache *cache = [[AstryxGatedURLCache alloc] initWithMemoryCapacity:1024 * 1024 diskCapacity:8 * 1024 * 1024 directoryURL:directory];
  AstryxSetAppHTTPCacheForTesting(cache);
  XCTAssertEqual(AstryxAppHTTPCache(), cache);

  // React Native's configuration: its defaults (the app's jar, cookies set and accepted) with the app runtime's cache.
  NSURLSessionConfiguration *reactNative = AstryxAppReactNetworkingSessionConfiguration();
  XCTAssertEqual(reactNative.URLCache, cache);
  XCTAssertEqual(reactNative.HTTPCookieStorage, NSHTTPCookieStorage.sharedHTTPCookieStorage);
  XCTAssertTrue(reactNative.HTTPShouldSetCookies);
  XCTAssertEqual(reactNative.HTTPCookieAcceptPolicy, NSHTTPCookieAcceptPolicyAlways);
  XCTAssertTrue(reactNative.allowsCellularAccess, @"the test host does not set ReactNetworkForceWifiOnly");

  // React Native's own handler makes its session from the provider the platform set at load.
  RCTHTTPRequestHandler *handler = [RCTHTTPRequestHandler new];
  AstryxIgnoringRequestDelegate *delegate = [AstryxIgnoringRequestDelegate new];
  NSURLSessionDataTask *task = [handler sendRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:@"https://cache.astryx.test/provider"]] withDelegate:delegate];
  [handler cancelRequest:task];
  NSURLSession *session = [handler valueForKey:@"session"];
  XCTAssertNotNil(session);
  XCTAssertEqual(session.configuration.URLCache, cache, @"React Native's fetch, XMLHttpRequest and image downloads use the app runtime's cache");
  XCTAssertEqual(session.configuration.HTTPCookieStorage, NSHTTPCookieStorage.sharedHTTPCookieStorage);
  [handler invalidate];

  // The platform's app sessions: a gated cache, never the shared one; a project's: its own cache.
  NSURLSession *app = AstryxSessionForNamespace(@"app");
  XCTAssertNotEqual(app, NSURLSession.sharedSession);
  XCTAssertTrue([app.configuration.URLCache isKindOfClass:AstryxGatedURLCache.class]);
  XCTAssertNotEqual(app.configuration.URLCache, NSURLCache.sharedURLCache);
  NSURLCache *project = AstryxSessionConfigurationForNamespace(@"preview-0123456789abcdef").URLCache;
  XCTAssertNotEqual(project, cache);
  XCTAssertNotEqual(project, NSURLCache.sharedURLCache);
  // A session the app makes itself: the shared cache, as iOS makes it.
  XCTAssertEqual(NSURLSessionConfiguration.defaultSessionConfiguration.URLCache, NSURLCache.sharedURLCache);
  XCTAssertFalse([NSURLCache.sharedURLCache isKindOfClass:AstryxGatedURLCache.class], @"the shared cache is iOS's, not the platform's");
  [NSFileManager.defaultManager removeItemAtURL:directory error:nil];
}

// The upgrade step: the shared store earlier versions filled through their replacement is emptied once per installation
// (recorded by a marker file); later launches leave the app's own shared-cache entries alone.
- (void)testTheEarlierSharedStoreIsEmptiedOnceThenLeftToTheApp
{
  NSURL *marker = [[NSFileManager.defaultManager.temporaryDirectory URLByAppendingPathComponent:NSUUID.UUID.UUIDString isDirectory:YES] URLByAppendingPathComponent:@"shared-store-released"];
  NSURL *directory = [NSFileManager.defaultManager.temporaryDirectory URLByAppendingPathComponent:NSUUID.UUID.UUIDString isDirectory:YES];
  // Stands in for the default shared store an earlier version wrote through its gated replacement.
  NSURLCache *earlier = [[NSURLCache alloc] initWithMemoryCapacity:4 * 1024 * 1024 diskCapacity:64 * 1024 * 1024 directoryURL:directory];
  NSArray<NSURLRequest *> *before = @[ AstryxCacheRequest(@"earlier-a"), AstryxCacheRequest(@"earlier-b") ];
  XCTAssertTrue(AstryxStoreCommitted(earlier, before, directory), @"the earlier entries are in Cache.db (rows: %ld)", (long)AstryxCommittedEntries(directory));
  XCTAssertFalse([NSFileManager.defaultManager fileExistsAtPath:marker.path]);

  // First launch of this version: emptied, and recorded (a marker file, kept out of backups).
  XCTAssertTrue(AstryxReleaseEarlierSharedHTTPCache(marker, earlier));
  XCTAssertTrue(AstryxNoCommittedEntry(directory), @"the earlier entries are gone from Cache.db (rows: %ld)", (long)AstryxCommittedEntries(directory));
  for (NSURLRequest *request in before) XCTAssertNil([earlier cachedResponseForRequest:request]);
  XCTAssertTrue([NSFileManager.defaultManager fileExistsAtPath:marker.path]);
  NSNumber *excluded = nil;
  [[NSURL fileURLWithPath:marker.path] getResourceValue:&excluded forKey:NSURLIsExcludedFromBackupKey error:nil];
  XCTAssertTrue(excluded.boolValue, @"the marker is not backed up");
  XCTAssertTrue([AstryxHTTPCacheReleaseMarker().path hasSuffix:@"Application Support/AstryxHTTP/shared-store-released"]);

  // Later launches: the app's own shared-cache entries stay.
  NSURLRequest *own = AstryxCacheRequest(@"the-apps-own");
  XCTAssertTrue(AstryxStoreCommitted(earlier, @[ own ], directory));
  XCTAssertFalse(AstryxReleaseEarlierSharedHTTPCache(marker, earlier));
  [NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.5]];
  XCTAssertEqual(AstryxCommittedEntries(directory), 1, @"the app's own entry is kept");
  XCTAssertNotNil([earlier cachedResponseForRequest:own]);

  [NSFileManager.defaultManager removeItemAtURL:marker.URLByDeletingLastPathComponent error:nil];
  [NSFileManager.defaultManager removeItemAtURL:directory error:nil];
}

- (void)testTheImageMemoryCacheIsClearedThroughTheLoader
{
  AstryxFakeImageCache *cache = [AstryxFakeImageCache new];
  AstryxFakeImageLoader *loader = [AstryxFakeImageLoader new];
  loader.cache = cache;
  XCTAssertTrue(AstryxClearImageMemoryCache(loader));
  XCTAssertEqual(cache.clears, 1);
  XCTAssertFalse(AstryxClearImageMemoryCache(nil), @"no image loader");
  XCTAssertFalse(AstryxClearImageMemoryCache([NSObject new]), @"not an image loader");
  loader.cache = [NSObject new];
  XCTAssertFalse(AstryxClearImageMemoryCache(loader), @"an app's own cache without clearCache");
  loader.cache = nil;
  XCTAssertFalse(AstryxClearImageMemoryCache(loader));
}

- (void)testTheBoundedClearAnswersOnceOnTheMainQueue
{
  NSURL *directory = [NSFileManager.defaultManager.temporaryDirectory URLByAppendingPathComponent:NSUUID.UUID.UUIDString isDirectory:YES];
  NSURLCache *disk = [[NSURLCache alloc] initWithMemoryCapacity:4 * 1024 * 1024 diskCapacity:64 * 1024 * 1024 directoryURL:directory];
  AstryxSetAppHTTPCacheForTesting(disk);
  NSURLRequest *request = AstryxCacheRequest(@"bounded");
  XCTAssertTrue(AstryxStoreCommitted(disk, @[ request ], directory));
  AstryxFakeImageCache *cache = [AstryxFakeImageCache new];
  AstryxFakeImageLoader *loader = [AstryxFakeImageLoader new];
  loader.cache = cache;
  XCTestExpectation *answered = [self expectationWithDescription:@"answered"];
  __block NSInteger answers = 0;
  AstryxClearAppCaches(loader, 2, ^(BOOL http, BOOL images) {
    XCTAssertTrue(NSThread.isMainThread);
    XCTAssertTrue(http);
    XCTAssertTrue(images);
    answers += 1;
    [answered fulfill];
  });
  [self waitForExpectations:@[ answered ] timeout:5];
  // Past the bound: the bound's own settle finds it answered and calls nothing again.
  [NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:2.5]];
  XCTAssertEqual(answers, 1);
  XCTAssertEqual(cache.clears, 1);
  XCTAssertTrue(AstryxNoCommittedEntry(directory));
  XCTAssertNil([disk cachedResponseForRequest:request]);

  XCTestExpectation *noLoader = [self expectationWithDescription:@"no loader"];
  AstryxClearAppCaches(nil, 2, ^(BOOL http, BOOL images) {
    XCTAssertTrue(http);
    XCTAssertFalse(images, @"no image loader: not reported as emptied");
    [noLoader fulfill];
  });
  [self waitForExpectations:@[ noLoader ] timeout:5];
  [NSFileManager.defaultManager removeItemAtURL:directory error:nil];
}

- (void)testTheAppNamespacesNetworkStateClearIsNoLongerANoOp
{
  NSURL *directory = [NSFileManager.defaultManager.temporaryDirectory URLByAppendingPathComponent:NSUUID.UUID.UUIDString isDirectory:YES];
  NSURLCache *disk = [[NSURLCache alloc] initWithMemoryCapacity:4 * 1024 * 1024 diskCapacity:64 * 1024 * 1024 directoryURL:directory];
  AstryxSetAppHTTPCacheForTesting(disk);
  NSURLRequest *request = AstryxCacheRequest(@"network-state");
  XCTAssertTrue(AstryxStoreCommitted(disk, @[ request ], directory));
  XCTestExpectation *done = [self expectationWithDescription:@"done"];
  AstryxClearNetworkStateForNamespaceWithCompletion(@"app", ^(NSString *message) {
    XCTAssertNil(message);
    [done fulfill];
  });
  [self waitForExpectations:@[ done ] timeout:10];
  XCTAssertTrue(AstryxNoCommittedEntry(directory));
  XCTAssertNil([disk cachedResponseForRequest:request]);
  XCTAssertEqual(disk.currentMemoryUsage, 0u);
  [NSFileManager.defaultManager removeItemAtURL:directory error:nil];
}

- (void)testTheWriteGateStoresOnlyWhatStartedInTheCurrentGeneration
{
  XCTAssertTrue(AstryxCacheWriteAllowed(@0, 0, 0, 1000));
  XCTAssertFalse(AstryxCacheWriteAllowed(@0, 1, 990, 1000), @"started before the clear");
  XCTAssertTrue(AstryxCacheWriteAllowed(@1, 1, 990, 1000), @"started after it");
  XCTAssertFalse(AstryxCacheWriteAllowed(@0, 1, 0, 1000000), @"a recorded straddler is dropped however long it took");
  // No record (a request that ignores the local cache never consults it): stored unless a clear was within the window.
  XCTAssertTrue(AstryxCacheWriteAllowed(nil, 0, 0, 1000), @"no clear yet");
  XCTAssertFalse(AstryxCacheWriteAllowed(nil, 1, 990, 1000), @"10 s after a clear: dropped");
  XCTAssertFalse(AstryxCacheWriteAllowed(nil, 1, 1000 - kAstryxUnrecordedStraddleWindow, 1000), @"at the window's edge: dropped");
  XCTAssertTrue(AstryxCacheWriteAllowed(nil, 1, 1000 - kAstryxUnrecordedStraddleWindow - 1, 1000), @"61 s after a clear: cached as usual");
  NSUInteger before = AstryxAppHTTPCacheGeneration();
  NSURL *directory = [NSFileManager.defaultManager.temporaryDirectory URLByAppendingPathComponent:NSUUID.UUID.UUIDString isDirectory:YES];
  AstryxSetAppHTTPCacheForTesting([[AstryxGatedURLCache alloc] initWithMemoryCapacity:1024 * 1024 diskCapacity:8 * 1024 * 1024 directoryURL:directory]);
  XCTAssertTrue(AstryxClearAppHTTPCache(5));
  XCTAssertEqual(AstryxAppHTTPCacheGeneration(), before + 1, @"each clear starts a new generation");
  [NSFileManager.defaultManager removeItemAtURL:directory error:nil];
}

- (void)testARequestInFlightAcrossTheClearCompletesForTheAppAndLeavesNothingInTheCache
{
  gAstryxHeldStarted = dispatch_semaphore_create(0);
  gAstryxHeldRelease = dispatch_semaphore_create(0);
  NSURL *directory = [NSFileManager.defaultManager.temporaryDirectory URLByAppendingPathComponent:NSUUID.UUID.UUIDString isDirectory:YES];
  NSURLCache *cache = [[AstryxGatedURLCache alloc] initWithMemoryCapacity:4 * 1024 * 1024 diskCapacity:64 * 1024 * 1024 directoryURL:directory];
  AstryxSetAppHTTPCacheForTesting(cache);
  NSURLSessionConfiguration *configuration = AstryxSessionConfigurationForNamespace(@"app");
  XCTAssertEqual(configuration.URLCache, cache, @"an app-runtime session made now uses the app runtime's gated cache");
  XCTAssertNotEqual(NSURLSessionConfiguration.defaultSessionConfiguration.URLCache, cache, @"a session the app makes itself keeps the shared cache");
  configuration.protocolClasses = @[ AstryxHeldProtocol.class ];
  NSURLSession *session = [NSURLSession sessionWithConfiguration:configuration];
  NSData * (^fetch)(NSString *, BOOL) = ^NSData *(NSString *path, BOOL clearWhileHeld) {
    __block NSData *body = nil;
    XCTestExpectation *done = [self expectationWithDescription:path];
    [[session dataTaskWithURL:[NSURL URLWithString:[@"https://inflight.astryx.test" stringByAppendingString:path]] completionHandler:^(NSData *data, NSURLResponse *response, NSError *error) {
      XCTAssertNil(error);
      body = data;
      [done fulfill];
    }] resume];
    if (clearWhileHeld) {
      XCTAssertEqual(dispatch_semaphore_wait(gAstryxHeldStarted, dispatch_time(DISPATCH_TIME_NOW, (int64_t)(10 * NSEC_PER_SEC))), 0, @"the request is in flight");
      // The sign-out clear while the response is still arriving.
      dispatch_sync(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
        XCTAssertTrue(AstryxClearAppHTTPCache(5));
      });
      dispatch_semaphore_signal(gAstryxHeldRelease);
    }
    [self waitForExpectations:@[ done ] timeout:20];
    return body;
  };

  // Before: a request that completes is stored (the gate does not turn caching off).
  XCTAssertEqual(fetch(@"/before", NO).length, 30000u);
  XCTAssertTrue(AstryxEventually(10, ^{
    return (BOOL)(AstryxCommittedEntries(directory) == 1);
  }), @"a completed request is in Cache.db (rows: %ld)", (long)AstryxCommittedEntries(directory));

  // In flight across the clear: the app gets the whole response; nothing of it lands in the cache.
  XCTAssertEqual(fetch(@"/hold", YES).length, 30000u, @"the request completes for the app as before");
  XCTAssertTrue(AstryxNoCommittedEntry(directory), @"the clear emptied Cache.db (rows: %ld)", (long)AstryxCommittedEntries(directory));
  [NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:1.0]];
  XCTAssertEqual(AstryxCommittedEntries(directory), 0, @"the in-flight response was never stored");
  XCTAssertNil([cache cachedResponseForRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:@"https://inflight.astryx.test/hold"]]]);

  // After: a request started after the clear is cached as usual.
  XCTAssertEqual(fetch(@"/after", NO).length, 30000u);
  XCTAssertTrue(AstryxEventually(10, ^{
    return (BOOL)(AstryxCommittedEntries(directory) == 1);
  }), @"a request after the clear is cached (rows: %ld)", (long)AstryxCommittedEntries(directory));
  [session invalidateAndCancel];
  [NSFileManager.defaultManager removeItemAtURL:directory error:nil];
}

- (void)testAReloadIgnoringTheCacheThatStraddlesTheClearIsNotStoredAndADownloadNeverWritesTheCache
{
  gAstryxHeldStarted = dispatch_semaphore_create(0);
  gAstryxHeldRelease = dispatch_semaphore_create(0);
  NSURL *directory = [NSFileManager.defaultManager.temporaryDirectory URLByAppendingPathComponent:NSUUID.UUID.UUIDString isDirectory:YES];
  NSURLCache *cache = [[AstryxGatedURLCache alloc] initWithMemoryCapacity:4 * 1024 * 1024 diskCapacity:64 * 1024 * 1024 directoryURL:directory];
  AstryxSetAppHTTPCacheForTesting(cache);
  NSURLSessionConfiguration *configuration = AstryxSessionConfigurationForNamespace(@"app");
  configuration.protocolClasses = @[ AstryxHeldProtocol.class ];
  NSURLSession *session = [NSURLSession sessionWithConfiguration:configuration];

  // A reload that ignores the local cache (the session never consults the cache for it, so no generation is recorded),
  // held across the clear: the app gets it; nothing is stored (a clear within the window).
  NSMutableURLRequest *reload = [NSMutableURLRequest requestWithURL:[NSURL URLWithString:@"https://inflight.astryx.test/hold-reload"]];
  reload.cachePolicy = NSURLRequestReloadIgnoringLocalCacheData;
  __block NSUInteger received = 0;
  XCTestExpectation *reloaded = [self expectationWithDescription:@"reload"];
  [[session dataTaskWithRequest:reload completionHandler:^(NSData *data, NSURLResponse *response, NSError *error) {
    XCTAssertNil(error);
    received = data.length;
    [reloaded fulfill];
  }] resume];
  XCTAssertEqual(dispatch_semaphore_wait(gAstryxHeldStarted, dispatch_time(DISPATCH_TIME_NOW, (int64_t)(10 * NSEC_PER_SEC))), 0);
  dispatch_sync(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
    XCTAssertTrue(AstryxClearAppHTTPCache(5));
  });
  dispatch_semaphore_signal(gAstryxHeldRelease);
  [self waitForExpectations:@[ reloaded ] timeout:20];
  XCTAssertEqual(received, 30000u, @"the reload completes for the app");
  [NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:1.0]];
  XCTAssertEqual(AstryxCommittedEntries(directory), 0, @"the straddling reload was not stored (rows: %ld)", (long)AstryxCommittedEntries(directory));

  // A download task, held across a second clear: it reaches the app's file, never the URL cache.
  XCTestExpectation *downloaded = [self expectationWithDescription:@"download"];
  [[session downloadTaskWithURL:[NSURL URLWithString:@"https://inflight.astryx.test/hold-download"] completionHandler:^(NSURL *location, NSURLResponse *response, NSError *error) {
    XCTAssertNil(error);
    XCTAssertNotNil(location);
    [downloaded fulfill];
  }] resume];
  XCTAssertEqual(dispatch_semaphore_wait(gAstryxHeldStarted, dispatch_time(DISPATCH_TIME_NOW, (int64_t)(10 * NSEC_PER_SEC))), 0);
  dispatch_sync(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
    XCTAssertTrue(AstryxClearAppHTTPCache(5));
  });
  dispatch_semaphore_signal(gAstryxHeldRelease);
  [self waitForExpectations:@[ downloaded ] timeout:20];
  [NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:1.0]];
  XCTAssertEqual(AstryxCommittedEntries(directory), 0, @"a download never writes the URL cache (rows: %ld)", (long)AstryxCommittedEntries(directory));
  [session invalidateAndCancel];
  [NSFileManager.defaultManager removeItemAtURL:directory error:nil];
}

@end
