// Copyright (c) Meta Platforms, Inc. and affiliates.

// XCTest of the launch and daily metrics (platform info version 5, AstryxDailyMetrics): the process start, memory and
// bundle size the app runtime reads and a Preview project's runtime is refused, and the daily record's rules — the
// histogram median a native reference app uses, the latest day wins whatever order MetricKit delivers in, an unreadable
// record is told apart from none. Runs in the platform pod's XCTest target (AstryxPlatform-Unit-Tests;
// scripts/ios-unit-tests.sh). MetricKit itself delivers nothing to a test process (nor on the Simulator): the payload
// conversion is device evidence.
#import <XCTest/XCTest.h>

#import <AstryxPlatformSpec/AstryxPlatformSpec.h>

#import "AstryxDailyMetrics.h"
#import "AstryxPlatformInfo.h"
#import "AstryxStorageNamespace.h"

@interface AstryxPlatformInfo (AstryxLaunchMetricsTests) <NativeAstryxPlatformInfoSpec>
@end

@interface AstryxLaunchMetricsTests : XCTestCase
@end

@implementation AstryxLaunchMetricsTests {
  NSURL *_folder;
}

- (void)setUp
{
  _folder = [NSURL fileURLWithPath:[NSTemporaryDirectory() stringByAppendingPathComponent:NSUUID.UUID.UUIDString] isDirectory:YES];
}

- (void)tearDown
{
  [NSFileManager.defaultManager removeItemAtURL:_folder error:nil];
}

/** Calls a version-5 measure on `module` and waits for its answer. */
- (NSDictionary *)measure:(AstryxPlatformInfo *)module bundle:(BOOL)bundle
{
  __block NSDictionary *answer = nil;
  XCTestExpectation *done = [self expectationWithDescription:@"measure"];
  JS::NativeAstryxPlatformInfo::PlatformInfoRequest request(@{});
  RCTPromiseResolveBlock resolve = ^(id result) {
    answer = result;
    [done fulfill];
  };
  RCTPromiseRejectBlock reject = ^(NSString *code, NSString *message, NSError *error) { XCTFail(@"rejected: %@", message); };
  if (bundle) {
    [module getBundleSize:request resolve:resolve reject:reject];
  } else {
    [module getMemory:request resolve:resolve reject:reject];
  }
  [self waitForExpectations:@[ done ] timeout:30];
  return answer;
}

- (void)testTheAppRuntimeReadsItsProcessStartMemoryAndSize
{
  AstryxPlatformInfo *module = [AstryxPlatformInfo new];
  NSDictionary *constants = (NSDictionary *)[module getConstants];
  XCTAssertEqualObjects(constants[@"version"], @1);
  NSDictionary *launch = constants[@"launch"];
  XCTAssertNotNil(launch);
  double startedAt = [launch[@"processStartedAt"] doubleValue];
  double now = NSDate.date.timeIntervalSince1970 * 1000.0;
  // The kernel's start of this test process: before now, and within the last day.
  XCTAssertGreaterThan(startedAt, now - 86400000.0);
  XCTAssertLessThanOrEqual(startedAt, now);
  XCTAssertEqualObjects(launch[@"isPrewarmed"], @NO);

  NSDictionary *memory = [self measure:module bundle:NO];
  XCTAssertEqualObjects(memory[@"status"], @"ok");
  XCTAssertEqualObjects(memory[@"measure"], @"phys-footprint");
  XCTAssertGreaterThan([memory[@"bytes"] doubleValue], 1024.0 * 1024.0);

  NSDictionary *size = [self measure:module bundle:YES];
  XCTAssertEqualObjects(size[@"status"], @"ok");
  XCTAssertEqualObjects(size[@"measure"], @"bundle-allocated");
  XCTAssertGreaterThan([size[@"bytes"] doubleValue], 0.0);
}

- (void)testAPreviewProjectsRuntimeIsRefusedTheHostsNumbers
{
  AstryxPlatformInfo *module = [AstryxPlatformInfo new];
  AstryxSetStorageNamespaceForModule(module, @"preview-0123456789abcdef");
  NSDictionary *constants = (NSDictionary *)[module getConstants];
  XCTAssertNil(constants[@"launch"]);
  for (NSNumber *bundle in @[ @NO, @YES ]) {
    NSDictionary *answer = [self measure:module bundle:bundle.boolValue];
    XCTAssertEqualObjects(answer[@"status"], @"error");
    XCTAssertEqualObjects(answer[@"reason"], @"not-allowed");
    XCTAssertEqualObjects(answer[@"bytes"], @0);
  }
}

- (void)testTheSubscriberIsOptInWithATrueBoolOnly
{
  // Info.plist AstryxDailyMetrics: only <true/> opts the app in (the test host declares nothing: off).
  XCTAssertTrue(AstryxDailyMetricsOptInValueEnables(@YES));
  XCTAssertFalse(AstryxDailyMetricsOptInValueEnables(@NO));
  XCTAssertFalse(AstryxDailyMetricsOptInValueEnables(nil));
  XCTAssertFalse(AstryxDailyMetricsOptInValueEnables(@"YES"));
  XCTAssertFalse(AstryxDailyMetricsOptInValueEnables(@1));
  XCTAssertFalse(AstryxDailyMetricsEnabled());
}

- (void)testTheFirstDrawMedianIsTheMiddleOfTheBucketHoldingTheMedianCount
{
  // The reference app's cases: the bucket where the running count reaches half, in start order whatever the input order.
  XCTAssertEqual(AstryxDailyMetricsHistogramMedian(@[ @[ @0, @100, @1 ], @[ @100, @200, @5 ], @[ @200, @300, @1 ] ]), 150.0);
  XCTAssertEqual(AstryxDailyMetricsHistogramMedian(@[ @[ @200, @300, @1 ], @[ @0, @100, @1 ] ]), 50.0);
  XCTAssertEqual(AstryxDailyMetricsHistogramMedian(@[ @[ @0, @100, @-3 ], @[ @400, @500, @2 ] ]), 450.0);
  XCTAssertEqual(AstryxDailyMetricsHistogramMedian(@[]), -1.0);
  XCTAssertEqual(AstryxDailyMetricsHistogramMedian(@[ @[ @0, @100, @0 ] ]), -1.0);
}

- (void)testTheLatestDayIsKeptWhateverOrderThePayloadsArriveIn
{
  NSURL *file = [_folder URLByAppendingPathComponent:@"AstryxDailyMetrics/latest.json"];
  XCTAssertNil(AstryxDailyMetricsReadRecord(file));
  NSDictionary *tuesday = @{@"beganAt" : @1000, @"endedAt" : @2000, @"hitchMsPerS" : @2.5, @"appVersion" : @"1.4.0", @"build" : @"212"};
  NSDictionary *monday = @{@"beganAt" : @0, @"endedAt" : @1000, @"peakMemoryBytes" : @190840832, @"appVersion" : @"1.3.0", @"build" : @"200"};
  XCTAssertTrue(AstryxDailyMetricsKeepRecord(tuesday, file));
  // An older day delivered later never replaces the newer one.
  XCTAssertFalse(AstryxDailyMetricsKeepRecord(monday, file));
  XCTAssertEqualObjects(AstryxDailyMetricsReadRecord(file), tuesday);
  // The same day again replaces it (a redelivery); a later one replaces it too.
  NSDictionary *again = @{@"beganAt" : @1000, @"endedAt" : @2000, @"hitchMsPerS" : @3.0, @"appVersion" : @"1.4.0", @"build" : @"212"};
  XCTAssertTrue(AstryxDailyMetricsKeepRecord(again, file));
  XCTAssertEqualObjects(AstryxDailyMetricsReadRecord(file)[@"hitchMsPerS"], @3.0);
  NSNumber *excluded = nil;
  [file.URLByDeletingLastPathComponent getResourceValue:&excluded forKey:NSURLIsExcludedFromBackupKey error:nil];
  XCTAssertEqualObjects(excluded, @YES);
}

- (void)testAnUnreadableRecordIsToldApartFromNone
{
  NSURL *file = [_folder URLByAppendingPathComponent:@"latest.json"];
  [NSFileManager.defaultManager createDirectoryAtURL:_folder withIntermediateDirectories:YES attributes:nil error:nil];
  [[@"not json" dataUsingEncoding:NSUTF8StringEncoding] writeToURL:file atomically:YES];
  XCTAssertEqualObjects(AstryxDailyMetricsReadRecord(file), NSNull.null);
  [[@"{\"endedAt\": 5}" dataUsingEncoding:NSUTF8StringEncoding] writeToURL:file atomically:YES];
  XCTAssertEqualObjects(AstryxDailyMetricsReadRecord(file), NSNull.null);
  // A good record replaces the unreadable one.
  XCTAssertTrue(AstryxDailyMetricsKeepRecord(@{@"beganAt" : @1, @"endedAt" : @2}, file));
  XCTAssertEqualObjects(AstryxDailyMetricsReadRecord(file)[@"endedAt"], @2);
}

@end
