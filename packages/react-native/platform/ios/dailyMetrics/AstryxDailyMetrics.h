// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The daily metrics TurboModule: the system's last day of measurements of this app
// (MetricKit), kept on the device (src/specs/NativeAstryxDailyMetrics.ts). See AstryxDailyMetrics.mm.
#import <Foundation/Foundation.h>

#import "AstryxDailyMetricsModule.h"
#import "AstryxDailyMetricsService.h"

NS_ASSUME_NONNULL_BEGIN

/**
 * Whether a value read from the Info.plist key `AstryxDailyMetrics` opts the app in: a true Bool only (`<true/>`); a
 * string or a number that merely reads as true does not. Exposed for the XCTest.
 */
FOUNDATION_EXPORT BOOL AstryxDailyMetricsOptInValueEnables(id _Nullable value);

/** Whether this app declared Info.plist `AstryxDailyMetrics` = YES (read once per process). */
FOUNDATION_EXPORT BOOL AstryxDailyMetricsEnabled(void);

/**
 * The launch start: with the opt-in (AstryxDailyMetricsEnabled), adds the platform's own MetricKit subscriber to
 * `MXMetricManager` once per process (idempotent, any thread); without it, nothing. It never removes or replaces a subscriber the app added: MetricKit delivers every payload to each. Core runs
 * it on the main queue's first turn (AstryxCoreRegistrations.mm), so it is in place before MetricKit delivers the
 * payloads waiting at launch.
 */
FOUNDATION_EXPORT void AstryxDailyMetricsStartSubscriber(void);

/**
 * The median of a histogram given as `[start, end, count]` rows in milliseconds: the middle of the bucket that holds the
 * median count (rows in any order; negative counts read as 0), as a native reference app's DailyMetrics.median does.
 * -1 for an empty histogram.
 */
FOUNDATION_EXPORT double AstryxDailyMetricsHistogramMedian(NSArray<NSArray<NSNumber *> *> *buckets);

/**
 * Keeps `record` (a payload as the module stores it: `beganAt`, `endedAt` and the measures) in `file` when no record is
 * kept there or the kept one's range ends no later than `record`'s: the latest day wins, whatever order MetricKit
 * delivers in. Returns whether it was written. Exposed for the XCTest; the subscriber calls it on its serial queue.
 */
FOUNDATION_EXPORT BOOL AstryxDailyMetricsKeepRecord(NSDictionary<NSString *, id> *record, NSURL *file);

/** The record kept in `file`: nil when there is none; NSNull when the file is there but cannot be read as a record. */
FOUNDATION_EXPORT id _Nullable AstryxDailyMetricsReadRecord(NSURL *file);

/** Where the platform keeps the latest payload: `Application Support/AstryxDailyMetrics/latest.json`; nil without Application Support. */
FOUNDATION_EXPORT NSURL *_Nullable AstryxDailyMetricsFileURL(void);

@interface AstryxDailyMetrics : NSObject
@end

NS_ASSUME_NONNULL_END
