// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxWebBundles on iOS: React Native's Turbo Native Module over AstryxWebBundlesWork
// (AstryxWebBundlesWork.mm, the module's behaviour behind its engine-neutral seam protocol). It converts each call to
// the seam's records, forwards it to the work and answers with the same payload; another engine links
// AstryxWebBundlesWork without this file.

#import "AstryxWebBundles.h"
#import "AstryxWebBundlesWork.h"
#import "AstryxWebWarmPool.h"
#import <AstryxPlatform/AstryxStorageNamespace.h>
#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTBundleManager.h>
#import <React/RCTInvalidating.h>
#import <Security/Security.h>
#import <math.h>
#import <os/log.h>

/** The Turbo Native Module: forwards each call to its AstryxWebBundlesWork and sends the work's `onRequest` through the generated base class. */
@interface AstryxWebBundles : NativeAstryxWebBundlesSpecBase <NativeAstryxWebBundlesSpec, RCTInvalidating, AstryxWebBundlesModuleEvents>
@end

@implementation AstryxWebBundles {
  AstryxWebBundlesWork *_work;
}

@synthesize bundleManager = _bundleManager;

RCT_EXPORT_MODULE(AstryxWebBundles)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (instancetype)init
{
  if (self = [super init]) {
    __weak AstryxWebBundles *weakSelf = self;
    _work = [[AstryxWebBundlesWork alloc] initWithStorageNamespace:^NSString * {
      AstryxWebBundles *strongSelf = weakSelf;
      return strongSelf != nil ? AstryxStorageNamespaceForModule(strongSelf) : @"app";
    }];
    _work.eventSink = self;
  }
  return self;
}

/** The work's request event, as the module's `onRequest` (the same payload as ever). Main thread. */
- (void)onRequest:(NSString *)requestId name:(NSString *)name path:(NSString *)path query:(NSString *)query hasRange:(BOOL)hasRange rangeStart:(double)rangeStart rangeEnd:(double)rangeEnd
{
  [self emitOnRequest:@{
    @"requestId" : requestId,
    @"name" : name,
    @"path" : path,
    @"query" : query,
    @"hasRange" : @(hasRange),
    @"rangeStart" : @(rangeStart),
    @"rangeEnd" : @(rangeEnd),
  }];
}

static NSDictionary<NSString *, id> *AstryxBundleAnswer(AstryxWebBundlesSeamWebBundleResult *result)
{
  return @{@"status" : result.status, @"reason" : result.reason, @"message" : result.message};
}

- (void)register:(JS::NativeAstryxWebBundles::WebBundleRegisterRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  AstryxWebBundlesSeamWebBundleRegisterRequest *typed = [[AstryxWebBundlesSeamWebBundleRegisterRequest alloc] initWithName:request.name() ?: @"" resource:request.resource() ?: @""];
  [_work register:typed
      resolve:^(AstryxWebBundlesSeamWebBundleRegisterResult *result) {
        resolve(@{@"status" : result.status, @"origin" : result.origin, @"isReplaced" : @(result.isReplaced), @"reason" : result.reason, @"message" : result.message});
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (void)remove:(JS::NativeAstryxWebBundles::WebBundleNameRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  AstryxWebBundlesSeamWebBundleNameRequest *typed = [[AstryxWebBundlesSeamWebBundleNameRequest alloc] initWithName:request.name() ?: @""];
  [_work remove:typed
      resolve:^(AstryxWebBundlesSeamWebBundleResult *result) {
        resolve(AstryxBundleAnswer(result));
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (void)respond:(JS::NativeAstryxWebBundles::WebBundleRespondRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  AstryxWebBundlesSeamWebBundleRespondRequest *typed = [[AstryxWebBundlesSeamWebBundleRespondRequest alloc]
      initWithRequestId:request.requestId() ?: @""
                 status:request.status().has_value() ? @(request.status().value()) : nil
            contentType:request.contentType() ?: @""
                   text:request.text()
                 base64:request.base64()
                   file:request.file()
               isStream:request.isStream().has_value() ? @(request.isStream().value()) : nil
      contentRangeStart:request.contentRangeStart().has_value() ? @(request.contentRangeStart().value()) : nil
        contentRangeEnd:request.contentRangeEnd().has_value() ? @(request.contentRangeEnd().value()) : nil
      contentRangeTotal:request.contentRangeTotal().has_value() ? @(request.contentRangeTotal().value()) : nil
              errorCode:request.errorCode()];
  [_work respond:typed
      resolve:^(AstryxWebBundlesSeamWebBundleResult *result) {
        resolve(AstryxBundleAnswer(result));
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (void)write:(JS::NativeAstryxWebBundles::WebBundleWriteRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  AstryxWebBundlesSeamWebBundleWriteRequest *typed = [[AstryxWebBundlesSeamWebBundleWriteRequest alloc] initWithRequestId:request.requestId() ?: @"" base64:request.base64() ?: @""];
  [_work write:typed
      resolve:^(AstryxWebBundlesSeamWebBundleResult *result) {
        resolve(AstryxBundleAnswer(result));
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (void)end:(JS::NativeAstryxWebBundles::WebBundleRequestIdRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  AstryxWebBundlesSeamWebBundleRequestIdRequest *typed = [[AstryxWebBundlesSeamWebBundleRequestIdRequest alloc] initWithRequestId:request.requestId() ?: @""];
  [_work end:typed
      resolve:^(AstryxWebBundlesSeamWebBundleResult *result) {
        resolve(AstryxBundleAnswer(result));
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (void)prewarm:(JS::NativeAstryxWebBundles::WebBundlePrewarmRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  AstryxWebBundlesSeamWebBundlePrewarmRequest *typed = [[AstryxWebBundlesSeamWebBundlePrewarmRequest alloc] initWithName:request.name() ?: @"" path:request.path() ?: @"" count:request.count()];
  [_work prewarm:typed
      resolve:^(AstryxWebBundlesSeamWebBundlePrewarmResult *result) {
        resolve(@{@"status" : result.status, @"poolId" : result.poolId, @"reason" : result.reason, @"message" : result.message});
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

/** Version 3: the runtime goes (a reload): its warm pools go too. */
- (void)invalidate
{
  [_work invalidate];
}

- (void)releaseWarm:(JS::NativeAstryxWebBundles::WebBundleReleaseWarmRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  AstryxWebBundlesSeamWebBundleReleaseWarmRequest *typed = [[AstryxWebBundlesSeamWebBundleReleaseWarmRequest alloc] initWithPoolId:request.poolId() ?: @""];
  [_work releaseWarm:typed
      resolve:^(AstryxWebBundlesSeamWebBundleResult *result) {
        resolve(AstryxBundleAnswer(result));
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxWebBundles::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxWebBundles::Constants>)getConstants
{
  return facebook::react::typedConstants<JS::NativeAstryxWebBundles::Constants>({.version = [_work constants].version});
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxWebBundlesSpecJSI>(params);
}

@end
