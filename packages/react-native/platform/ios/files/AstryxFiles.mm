// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxFiles on iOS: React Native's Turbo Native Module over AstryxFilesService
// (AstryxFilesService.mm, the module's behaviour behind its engine-neutral seam protocol). It converts each call to the
// seam's records, forwards it to the work and answers with the same payload; another engine links AstryxFilesService
// without this file.

#import "AstryxFiles.h"
#import "AstryxFilesService.h"
#import "AstryxBundledAsset.h"
#import "AstryxPlatformRegistry.h"
#import "AstryxFilesCache.h"
#import "AstryxAppRuntimeIdentity.h"
#import "AstryxLogRedaction.h"
#import "AstryxStorageNamespace.h"
#import "AstryxProjectNetworking.h"
#import "AstryxCrossOriginRule.h"
#import "AstryxClientIdentityStore.h"
#import "AstryxSurfacePresenter.h"
#import "AstryxViewControllerBoundary.h"
#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTBundleManager.h>
#import <React/RCTInvalidating.h>
#import <UIKit/UIKit.h>
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>
#import <os/lock.h>
#import <os/log.h>
#import <stdio.h>
#import <type_traits>
#import <unistd.h>

/**
 * React Native's Turbo Native Module: converts each call to the seam's records, forwards it to AstryxFilesService on the
 * module's queue, and turns the service's results and download progress back into the payloads the module always sent.
 */
@interface AstryxFiles () <NativeAstryxFilesSpec, RCTInvalidating, AstryxFilesModuleEvents>
@end

@implementation AstryxFiles {
  AstryxFilesService *_service;
}

@synthesize bundleManager = _bundleManager;
@synthesize viewRegistry_DEPRECATED = _viewRegistry_DEPRECATED;

RCT_EXPORT_MODULE(AstryxFiles)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (dispatch_queue_t)methodQueue
{
  return AstryxFilesCacheQueue();
}

- (instancetype)init
{
  if (self = [super init]) {
    __weak AstryxFiles *weakSelf = self;
    _service = [[AstryxFilesService alloc] initWithNamespaceProvider:^NSString * {
      AstryxFiles *strongSelf = weakSelf;
      return strongSelf != nil ? AstryxStorageNamespaceForModule(strongSelf) : @"";
    }
        bundleURLProvider:^NSURL *_Nullable {
          return weakSelf.bundleManager.bundleURL;
        }
        presenterProvider:^UIViewController *_Nullable(NSNumber *_Nullable rootTag, NSString *ns, UIViewController *_Nullable __autoreleasing *_Nonnull owner) {
          return AstryxPresenterForSurfaceInNamespace(weakSelf.viewRegistry_DEPRECATED, rootTag, ns, owner);
        }];
    _service.eventSink = self;
  }
  return self;
}

static AstryxSeamReject AstryxFilesRejecter(RCTPromiseRejectBlock reject)
{
  return ^(NSString *code, NSString *message) {
    reject(code, message, nil);
  };
}

static NSDictionary *AstryxFilesWritePayload(AstryxFilesSeamCacheWriteResult *r)
{
  return @{@"status" : r.status, @"uri" : r.uri, @"size" : @(r.size), @"reason" : r.reason, @"message" : r.message};
}

static NSDictionary *AstryxFilesTrimPayload(AstryxFilesSeamCacheTrimResult *r)
{
  return @{@"status" : r.status, @"removedCount" : @(r.removedCount), @"removedBytes" : @(r.removedBytes), @"remainingBytes" : @(r.remainingBytes), @"reason" : r.reason, @"message" : r.message};
}

#pragma mark - Cache

- (void)writeCache:(JS::NativeAstryxFiles::CacheWriteRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  AstryxFilesSeamCacheWriteRequest *typed = [[AstryxFilesSeamCacheWriteRequest alloc] initWithName:request.name() ?: @"" data:request.data() ?: @"" encoding:request.encoding()];
  [_service writeCache:typed
               resolve:^(AstryxFilesSeamCacheWriteResult *result) {
                 resolve(AstryxFilesWritePayload(result));
               }
                reject:AstryxFilesRejecter(reject)];
}

- (void)readCache:(JS::NativeAstryxFiles::CacheNameRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  AstryxFilesSeamCacheNameRequest *typed = [[AstryxFilesSeamCacheNameRequest alloc] initWithName:request.name() ?: @"" encoding:request.encoding()];
  [_service readCache:typed
              resolve:^(AstryxFilesSeamCacheReadResult *result) {
                resolve(@{@"status" : result.status, @"data" : result.data, @"uri" : result.uri, @"reason" : result.reason, @"message" : result.message});
              }
               reject:AstryxFilesRejecter(reject)];
}

- (void)readBundledAsset:(JS::NativeAstryxFiles::BundledAssetRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  AstryxFilesSeamBundledAssetRequest *typed = [[AstryxFilesSeamBundledAssetRequest alloc] initWithUri:request.uri() ?: @"" encoding:request.encoding()];
  [_service readBundledAsset:typed
                     resolve:^(AstryxFilesSeamBundledAssetResult *result) {
                       resolve(@{@"status" : result.status, @"data" : result.data, @"size" : @(result.size), @"reason" : result.reason, @"message" : result.message});
                     }
                      reject:AstryxFilesRejecter(reject)];
}

- (void)removeCache:(JS::NativeAstryxFiles::CacheNameRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  AstryxFilesSeamCacheNameRequest *typed = [[AstryxFilesSeamCacheNameRequest alloc] initWithName:request.name() ?: @"" encoding:request.encoding()];
  [_service removeCache:typed
                resolve:^(AstryxFilesSeamCacheWriteResult *result) {
                  resolve(AstryxFilesWritePayload(result));
                }
                 reject:AstryxFilesRejecter(reject)];
}

#pragma mark - Cache directory (version 2)

- (void)downloadToCache:(JS::NativeAstryxFiles::DownloadRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  NSMutableArray<AstryxFilesSeamDownloadHeader *> *headers = nil;
  if (request.headers().has_value()) {
    auto list = request.headers().value();
    headers = [NSMutableArray new];
    // The codegen vector's own index type (an int): no 64-to-32 narrowing.
    const auto count = list.size();
    for (std::remove_const_t<decltype(count)> index = 0; index < count; index++) {
      auto header = list[index];
      [headers addObject:[[AstryxFilesSeamDownloadHeader alloc] initWithName:header.name() ?: @"" value:header.value() ?: @""]];
    }
  }
  std::optional<double> timeoutMs = request.timeoutMs();
  std::optional<bool> reportsProgress = request.reportsProgress();
  AstryxFilesSeamDownloadRequest *typed = [[AstryxFilesSeamDownloadRequest alloc] initWithUrl:request.url() ?: @""
                                                                                        name:request.name()
                                                                                     headers:headers
                                                                                    redirect:request.redirect()
                                                                                 credentials:request.credentials()
                                                                                   timeoutMs:timeoutMs.has_value() ? @(timeoutMs.value()) : nil
                                                                                  downloadId:request.downloadId()
                                                                             reportsProgress:reportsProgress.has_value() ? @(reportsProgress.value()) : nil];
  [_service downloadToCache:typed
                    resolve:^(AstryxFilesSeamDownloadResult *r) {
                      resolve(@{@"status" : r.status, @"uri" : r.uri, @"name" : r.name, @"size" : @(r.size), @"mimeType" : r.mimeType, @"httpStatus" : @(r.httpStatus), @"reason" : r.reason, @"message" : r.message});
                    }
                     reject:AstryxFilesRejecter(reject)];
}

- (void)cancelDownload:(JS::NativeAstryxFiles::CancelDownloadRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [_service cancelDownload:[[AstryxFilesSeamCancelDownloadRequest alloc] initWithDownloadId:request.downloadId() ?: @""]
                   resolve:^(AstryxFilesSeamCancelDownloadResult *r) {
                     resolve(@{@"status" : r.status, @"reason" : r.reason, @"message" : r.message});
                   }
                    reject:AstryxFilesRejecter(reject)];
}

- (void)listCache:(JS::NativeAstryxFiles::CacheListRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [_service listCache:[[AstryxFilesSeamCacheListRequest alloc] initWithPrefix:request.prefix()]
              resolve:^(AstryxFilesSeamCacheListResult *r) {
                NSMutableArray<NSDictionary *> *entries = [NSMutableArray arrayWithCapacity:r.entries.count];
                for (AstryxFilesSeamCacheEntry *entry in r.entries) {
                  [entries addObject:@{@"name" : entry.name, @"uri" : entry.uri, @"size" : @(entry.size), @"usedAt" : @(entry.usedAt)}];
                }
                resolve(@{@"status" : r.status, @"directory" : r.directory, @"entries" : entries, @"totalBytes" : @(r.totalBytes), @"reason" : r.reason, @"message" : r.message});
              }
               reject:AstryxFilesRejecter(reject)];
}

- (void)trimCache:(JS::NativeAstryxFiles::CacheTrimRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  std::optional<double> maxBytes = request.maxBytes();
  std::optional<double> maxAgeMs = request.maxAgeMs();
  AstryxFilesSeamCacheTrimRequest *typed = [[AstryxFilesSeamCacheTrimRequest alloc] initWithMaxBytes:maxBytes.has_value() ? @(maxBytes.value()) : nil
                                                                                            maxAgeMs:maxAgeMs.has_value() ? @(maxAgeMs.value()) : nil];
  [_service trimCache:typed
              resolve:^(AstryxFilesSeamCacheTrimResult *r) {
                resolve(AstryxFilesTrimPayload(r));
              }
               reject:AstryxFilesRejecter(reject)];
}

- (void)clearCache:(JS::NativeAstryxFiles::CacheClearRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [_service clearCache:[[AstryxFilesSeamCacheClearRequest alloc] initWithPrefix:request.prefix()]
               resolve:^(AstryxFilesSeamCacheTrimResult *r) {
                 resolve(AstryxFilesTrimPayload(r));
               }
                reject:AstryxFilesRejecter(reject)];
}

#pragma mark - Export

- (void)exportFile:(JS::NativeAstryxFiles::ExportRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  std::optional<double> rootTag = request.rootTag();
  AstryxFilesSeamExportRequest *typed = [[AstryxFilesSeamExportRequest alloc] initWithUri:request.uri() ?: @""
                                                                                    mode:request.mode() ?: @""
                                                                                    name:request.name()
                                                                                mimeType:request.mimeType()
                                                                                 rootTag:rootTag.has_value() ? @(rootTag.value()) : nil];
  [_service exportFile:typed
               resolve:^(AstryxFilesSeamExportResult *r) {
                 NSMutableDictionary *payload = [@{@"status" : r.status, @"uri" : r.uri, @"reason" : r.reason, @"message" : r.message} mutableCopy];
                 // Only when iOS saw a share complete; its absence reads as "unknown" in JavaScript.
                 if (r.isCompleted != nil) payload[@"isCompleted"] = r.isCompleted;
                 resolve(payload);
               }
                reject:AstryxFilesRejecter(reject)];
}

- (void)invalidate
{
  [_service invalidate];
}

#pragma mark - Events (AstryxFilesModuleEvents)

- (void)onDownloadProgress:(NSString *)downloadId receivedBytes:(double)receivedBytes totalBytes:(double)totalBytes
{
  [self emitOnDownloadProgress:@{@"downloadId" : downloadId, @"receivedBytes" : @(receivedBytes), @"totalBytes" : @(totalBytes)}];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxFiles::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxFiles::Constants>)getConstants
{
  return facebook::react::typedConstants<JS::NativeAstryxFiles::Constants>({.version = [_service constants].version});
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxFilesSpecJSI>(params);
}

@end
