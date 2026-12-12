// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxDailyMetrics on iOS: React Native's Turbo Native Module over
// AstryxDailyMetricsService
// (AstryxDailyMetricsService.mm, the module's behaviour behind its engine-neutral seam protocol). It converts each call
// to the seam's records, forwards it to the work and answers with the same payload; another engine links
// AstryxDailyMetricsService without this file.

#import "AstryxDailyMetricsService.h"
#import "AstryxDailyMetrics.h"
#import "AstryxStorageNamespace.h"
#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <MetricKit/MetricKit.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTBundleManager.h>

@interface AstryxDailyMetrics () <NativeAstryxDailyMetricsSpec>
@end

@implementation AstryxDailyMetrics {
  AstryxDailyMetricsService *_service;
}

@synthesize bundleManager = _bundleManager;

RCT_EXPORT_MODULE(AstryxDailyMetrics)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (AstryxDailyMetricsService *)service
{
  @synchronized(self) {
    if (_service == nil) {
      __weak AstryxDailyMetrics *weakSelf = self;
      _service = [[AstryxDailyMetricsService alloc] initWithNamespaceProvider:^NSString * {
        AstryxDailyMetrics *module = weakSelf;
        return module != nil ? AstryxStorageNamespaceForModule(module) : @"";
      }];
    }
    return _service;
  }
}

- (void)getLatest:(JS::NativeAstryxDailyMetrics::DailyMetricsRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  NSNumber *detail = request.detail().has_value() ? @(request.detail().value()) : nil;
  [[self service] getLatest:[[AstryxDailyMetricsSeamRequest alloc] initWithDetail:detail]
      resolve:^(AstryxDailyMetricsSeamResult *result) {
        NSMutableDictionary *answer = [@{
          @"status" : result.status,
          @"hasPayload" : @(result.hasPayload),
          @"beganAt" : @(result.beganAt),
          @"endedAt" : @(result.endedAt),
          @"appVersion" : result.appVersion,
          @"build" : result.build,
          @"reason" : result.reason,
          @"message" : result.message,
        } mutableCopy];
        if (result.hitchMsPerS != nil) answer[@"hitchMsPerS"] = result.hitchMsPerS;
        if (result.peakMemoryBytes != nil) answer[@"peakMemoryBytes"] = result.peakMemoryBytes;
        if (result.firstDrawMedianMs != nil) answer[@"firstDrawMedianMs"] = result.firstDrawMedianMs;
        resolve(answer);
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxDailyMetrics::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxDailyMetrics::Constants>)getConstants
{
  return facebook::react::typedConstants<JS::NativeAstryxDailyMetrics::Constants>({.version = [[self service] constants].version});
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxDailyMetricsSpecJSI>(params);
}

@end
