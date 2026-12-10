// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxDailyMetrics (iOS): the system's own last day of measurements of this app — MetricKit's MXMetricPayload, which
// iOS delivers about once a day on a real device (never on the Simulator) — kept on the device for the app's own
// diagnostics screen and sent nowhere (src/specs/NativeAstryxDailyMetrics.ts).
//
// Opt-in: only an app that declares Info.plist `AstryxDailyMetrics` = YES (a true Bool) gets the subscriber; without it
// nothing is added to MXMetricManager and getLatest answers what it answers with no payload (or a record an earlier,
// opted-in build of the app kept).
// With the opt-in the platform adds ONE subscriber of its own to MXMetricManager per process, on the main queue's first
// turn (core's load-time registrations, AstryxCoreRegistrations.mm): MetricKit delivers every payload to every subscriber, so an app
// that adds its own (a native reference app's MetricKitUpload does) keeps receiving everything; the platform never
// removes or replaces a subscriber. Each payload that carries at least one of the three measures becomes a record —
// its range, the scroll hitch ratio (ms of hitches per s of scrolling, MetricKit's own unit), the peak memory in bytes
// and the median time to the first frame in ms (the middle of the histogram bucket holding the median count, as a
// native reference app's DailyMetrics.median) — and the record whose range ends last is kept in
// Application Support/AstryxDailyMetrics/latest.json, excluded from the device backup (it describes this device). One
// record, replaced by a later day: nothing accumulates. getLatest reads it for the app's runtime; a Preview project's
// runtime is answered `not-allowed` (the host's measurements are not a project's to read). Reads and writes share one
// serial queue. Nothing here calls a required-reason API (no file timestamps, no user defaults: a plain file).
#import "AstryxDailyMetrics.h"
#import "AstryxStorageNamespace.h"

#import <MetricKit/MetricKit.h>

static const double kModuleVersion = 1;
static const NSInteger kRecordFormat = 1;

/** The serial queue every read and write of the kept record runs on (process-wide: one file). */
static dispatch_queue_t AstryxDailyMetricsQueue(void)
{
  static dispatch_queue_t gQueue;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    gQueue = dispatch_queue_create("org.astryx.platform.daily-metrics", DISPATCH_QUEUE_SERIAL);
  });
  return gQueue;
}

NSURL *_Nullable AstryxDailyMetricsFileURL(void)
{
  NSURL *support = [NSFileManager.defaultManager URLsForDirectory:NSApplicationSupportDirectory inDomains:NSUserDomainMask].firstObject;
  return [[support URLByAppendingPathComponent:@"AstryxDailyMetrics" isDirectory:YES] URLByAppendingPathComponent:@"latest.json" isDirectory:NO];
}

double AstryxDailyMetricsHistogramMedian(NSArray<NSArray<NSNumber *> *> *buckets)
{
  NSMutableArray<NSArray<NSNumber *> *> *rows = [NSMutableArray array];
  long long total = 0;
  for (NSArray<NSNumber *> *row in buckets) {
    if (row.count < 3) continue;
    [rows addObject:row];
    total += MAX(0LL, row[2].longLongValue);
  }
  if (total <= 0) return -1;
  [rows sortUsingComparator:^NSComparisonResult(NSArray<NSNumber *> *a, NSArray<NSNumber *> *b) { return [a[0] compare:b[0]]; }];
  long long seen = 0;
  for (NSArray<NSNumber *> *row in rows) {
    seen += MAX(0LL, row[2].longLongValue);
    if (seen * 2 >= total) return (row[0].doubleValue + row[1].doubleValue) / 2;
  }
  return -1;
}

id _Nullable AstryxDailyMetricsReadRecord(NSURL *file)
{
  NSData *data = [NSData dataWithContentsOfURL:file options:0 error:nil];
  if (data == nil) return [NSFileManager.defaultManager fileExistsAtPath:file.path] ? NSNull.null : nil;
  id record = [NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
  if (![record isKindOfClass:NSDictionary.class] || ![record[@"endedAt"] isKindOfClass:NSNumber.class] || ![record[@"beganAt"] isKindOfClass:NSNumber.class]) return NSNull.null;
  return record;
}

BOOL AstryxDailyMetricsKeepRecord(NSDictionary<NSString *, id> *record, NSURL *file)
{
  NSNumber *endedAt = record[@"endedAt"];
  if (![endedAt isKindOfClass:NSNumber.class]) return NO;
  id kept = AstryxDailyMetricsReadRecord(file);
  if ([kept isKindOfClass:NSDictionary.class] && [kept[@"endedAt"] doubleValue] > endedAt.doubleValue) return NO;
  NSData *data = [NSJSONSerialization dataWithJSONObject:record options:NSJSONWritingSortedKeys error:nil];
  if (data == nil) return NO;
  NSURL *folder = file.URLByDeletingLastPathComponent;
  if (![NSFileManager.defaultManager createDirectoryAtURL:folder withIntermediateDirectories:YES attributes:nil error:nil]) return NO;
  // This device's measurements: never restored onto another device from a backup.
  [folder setResourceValue:@YES forKey:NSURLIsExcludedFromBackupKey error:nil];
  return [data writeToURL:file options:NSDataWritingAtomic error:nil];
}

/** A payload as the record the module keeps; nil when it carries none of the three measures (the last useful day stays). */
static NSDictionary<NSString *, id> *_Nullable AstryxDailyMetricsRecord(MXMetricPayload *payload)
{
  NSMutableDictionary<NSString *, id> *record = [NSMutableDictionary dictionary];
  NSMeasurement *hitch = payload.animationMetrics.scrollHitchTimeRatio;
  if (hitch != nil) record[@"hitchMsPerS"] = @(hitch.doubleValue); // MetricKit's own unit: milliseconds per second
  NSMeasurement<NSUnitInformationStorage *> *peak = payload.memoryMetrics.peakMemoryUsage;
  if (peak != nil) record[@"peakMemoryBytes"] = @([peak measurementByConvertingToUnit:NSUnitInformationStorage.bytes].doubleValue);
  MXHistogram<NSUnitDuration *> *firstDraw = payload.applicationLaunchMetrics.histogrammedTimeToFirstDraw;
  if (firstDraw != nil) {
    NSMutableArray<NSArray<NSNumber *> *> *buckets = [NSMutableArray array];
    for (MXHistogramBucket<NSUnitDuration *> *bucket in firstDraw.bucketEnumerator) {
      double start = [bucket.bucketStart measurementByConvertingToUnit:NSUnitDuration.milliseconds].doubleValue;
      double end = [bucket.bucketEnd measurementByConvertingToUnit:NSUnitDuration.milliseconds].doubleValue;
      [buckets addObject:@[ @(start), @(end), @(bucket.bucketCount) ]];
    }
    double median = AstryxDailyMetricsHistogramMedian(buckets);
    if (median >= 0) record[@"firstDrawMedianMs"] = @(median);
  }
  if (record.count == 0 || payload.timeStampBegin == nil || payload.timeStampEnd == nil) return nil;
  record[@"format"] = @(kRecordFormat);
  record[@"beganAt"] = @(payload.timeStampBegin.timeIntervalSince1970 * 1000.0);
  record[@"endedAt"] = @(payload.timeStampEnd.timeIntervalSince1970 * 1000.0);
  record[@"appVersion"] = payload.latestApplicationVersion ?: @"";
  record[@"build"] = payload.metaData.applicationBuildVersion ?: @"";
  return record;
}

@interface AstryxDailyMetricsSubscriber : NSObject <MXMetricManagerSubscriber>
@end

@implementation AstryxDailyMetricsSubscriber

- (void)didReceiveMetricPayloads:(NSArray<MXMetricPayload *> *)payloads
{
  NSMutableArray<NSDictionary<NSString *, id> *> *records = [NSMutableArray array];
  for (MXMetricPayload *payload in payloads) {
    NSDictionary<NSString *, id> *record = AstryxDailyMetricsRecord(payload);
    if (record != nil) [records addObject:record];
  }
  NSURL *file = AstryxDailyMetricsFileURL();
  if (records.count == 0 || file == nil) return;
  dispatch_async(AstryxDailyMetricsQueue(), ^{
    for (NSDictionary<NSString *, id> *record in records) AstryxDailyMetricsKeepRecord(record, file);
  });
}

@end

BOOL AstryxDailyMetricsOptInValueEnables(id _Nullable value)
{
  // A Bool only (a plist <true/>): a string or number that merely reads as true does not count.
  return [value isKindOfClass:NSNumber.class] && CFGetTypeID((__bridge CFTypeRef)value) == CFBooleanGetTypeID() && [value boolValue];
}

BOOL AstryxDailyMetricsEnabled(void)
{
  static BOOL enabled;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    enabled = AstryxDailyMetricsOptInValueEnables([NSBundle.mainBundle objectForInfoDictionaryKey:@"AstryxDailyMetrics"]);
  });
  return enabled;
}

void AstryxDailyMetricsStartSubscriber(void)
{
  if (!AstryxDailyMetricsEnabled()) return;  // opt-in: no subscriber without Info.plist AstryxDailyMetrics = YES
  static AstryxDailyMetricsSubscriber *gSubscriber;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    gSubscriber = [AstryxDailyMetricsSubscriber new];
    [MXMetricManager.sharedManager addSubscriber:gSubscriber];
  });
}

/** A result dictionary (the keys the module has always answered with) as the typed record. */
static AstryxDailyMetricsSeamResult *AstryxDailyMetricsTyped(NSDictionary *result)
{
  return [[AstryxDailyMetricsSeamResult alloc] initWithStatus:result[@"status"]
                                                   hasPayload:[result[@"hasPayload"] boolValue]
                                                      beganAt:[result[@"beganAt"] doubleValue]
                                                      endedAt:[result[@"endedAt"] doubleValue]
                                                  hitchMsPerS:result[@"hitchMsPerS"]
                                              peakMemoryBytes:result[@"peakMemoryBytes"]
                                            firstDrawMedianMs:result[@"firstDrawMedianMs"]
                                                   appVersion:result[@"appVersion"]
                                                        build:result[@"build"]
                                                       reason:result[@"reason"]
                                                      message:result[@"message"]];
}

@implementation AstryxDailyMetricsService {
  NSString * (^_namespaceProvider)(void);
}

- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider
{
  if ((self = [super init])) {
    _namespaceProvider = [namespaceProvider copy];
  }
  return self;
}

- (void)getLatest:(AstryxDailyMetricsSeamRequest *)request resolve:(void (^)(AstryxDailyMetricsSeamResult *value))resolve reject:(AstryxSeamReject)reject
{
  NSDictionary *none = @{@"hasPayload" : @NO, @"beganAt" : @0, @"endedAt" : @0, @"appVersion" : @"", @"build" : @""};
  if (![_namespaceProvider() isEqualToString:@"app"]) {
    NSMutableDictionary *refused = [none mutableCopy];
    [refused addEntriesFromDictionary:@{@"status" : @"error", @"reason" : @"not-allowed", @"message" : @"The app's daily metrics are not a Preview project's to read"}];
    return resolve(AstryxDailyMetricsTyped(refused));
  }
  NSURL *file = AstryxDailyMetricsFileURL();
  dispatch_async(AstryxDailyMetricsQueue(), ^{
    NSMutableDictionary *result = [none mutableCopy];
    id record = file != nil ? AstryxDailyMetricsReadRecord(file) : nil;
    if (record == NSNull.null) {
      [result addEntriesFromDictionary:@{@"status" : @"error", @"reason" : @"unavailable", @"message" : @"The kept payload cannot be read"}];
      return resolve(AstryxDailyMetricsTyped(result));
    }
    result[@"status"] = @"ok";
    result[@"reason"] = @"";
    result[@"message"] = @"";
    if ([record isKindOfClass:NSDictionary.class]) {
      NSDictionary *kept = record;
      result[@"hasPayload"] = @YES;
      for (NSString *key in @[ @"beganAt", @"endedAt", @"hitchMsPerS", @"peakMemoryBytes", @"firstDrawMedianMs" ]) {
        if ([kept[key] isKindOfClass:NSNumber.class]) result[key] = kept[key];
      }
      for (NSString *key in @[ @"appVersion", @"build" ]) {
        if ([kept[key] isKindOfClass:NSString.class]) result[key] = kept[key];
      }
    }
    resolve(AstryxDailyMetricsTyped(result));
  });
}

- (AstryxDailyMetricsSeamConstants *)constants
{
  return [[AstryxDailyMetricsSeamConstants alloc] initWithVersion:kModuleVersion];
}

@end
