// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxStorage on iOS: React Native's Turbo Native Module over AstryxStorageService
// (AstryxStorageService.mm, the module's behaviour behind its engine-neutral seam protocol). It converts each call to
// the seam's records, forwards it to the work and answers with the same payload; another engine links
// AstryxStorageService without this file.

#import "AstryxStorageService.h"
#import "../AstryxPlatformRegistry.h"
#import "AstryxBackup.h"
#import "AstryxStorage.h"
#import "AstryxLogRedaction.h"
#import "AstryxStorageNamespace.h"
#import "AstryxPlatformRegistry.h"
#import "AstryxProjectNetworking.h"
#import "AstryxClientIdentityStore.h"
#import "AstryxFilesCache.h"
#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <React/RCTBridgeModule.h>
#import <Security/Security.h>
#import <React/RCTBundleManager.h>
#import <os/log.h>

static AstryxStorageSeamWriteResult *AstryxStorageFailure(NSString *reason, NSString *message)
{
  return [[AstryxStorageSeamWriteResult alloc] initWithStatus:@"error" reason:reason message:message ?: @""];
}

static NSDictionary *AstryxStorageWriteDictionary(AstryxStorageSeamWriteResult *result)
{
  return @{@"status" : result.status, @"reason" : result.reason, @"message" : result.message};
}

@interface AstryxStorage () <NativeAstryxStorageSpec>
@end

@implementation AstryxStorage {
  AstryxStorageService *_service;
}

@synthesize bundleManager = _bundleManager;

RCT_EXPORT_MODULE(AstryxStorage)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (dispatch_queue_t)methodQueue
{
  return AstryxStorageQueue();
}

- (AstryxStorageService *)service
{
  @synchronized(self) {
    if (_service == nil) {
      __weak AstryxStorage *weakSelf = self;
      _service = [[AstryxStorageService alloc] initWithNamespaceProvider:^NSString * {
        AstryxStorage *module = weakSelf;
        return module != nil ? AstryxStorageNamespaceForModule(module) : @"";
      }];
    }
    return _service;
  }
}

static AstryxSeamReject AstryxStorageReject(RCTPromiseRejectBlock reject)
{
  return ^(NSString *code, NSString *message) {
    reject(code, message, nil);
  };
}

- (void)getItem:(JS::NativeAstryxStorage::StorageKeyRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self service] getItem:[[AstryxStorageSeamKeyRequest alloc] initWithKey:request.key() ?: @""]
      resolve:^(AstryxStorageSeamValueResult *result) {
        resolve(@{@"status" : result.status, @"value" : result.value, @"reason" : result.reason, @"message" : result.message});
      }
      reject:AstryxStorageReject(reject)];
}

- (void)setItem:(JS::NativeAstryxStorage::StorageSetRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  NSString *value = request.value();
  if (value == nil) {
    // A missing value is refused before the typed call (the record's value is required).
    resolve(AstryxStorageWriteDictionary(AstryxStorageFailure(@"invalid-key", @"A key and a string value are required")));
    return;
  }
  [[self service] setItem:[[AstryxStorageSeamSetRequest alloc] initWithKey:request.key() ?: @"" value:value]
      resolve:^(AstryxStorageSeamWriteResult *result) {
        resolve(AstryxStorageWriteDictionary(result));
      }
      reject:AstryxStorageReject(reject)];
}

- (void)removeItem:(JS::NativeAstryxStorage::StorageKeyRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self service] removeItem:[[AstryxStorageSeamKeyRequest alloc] initWithKey:request.key() ?: @""]
      resolve:^(AstryxStorageSeamWriteResult *result) {
        resolve(AstryxStorageWriteDictionary(result));
      }
      reject:AstryxStorageReject(reject)];
}

- (void)getAllKeys:(JS::NativeAstryxStorage::StorageListRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self service] getAllKeys:[[AstryxStorageSeamListRequest alloc] initWithPrefix:request.prefix()]
      resolve:^(AstryxStorageSeamKeysResult *result) {
        resolve(@{@"status" : result.status, @"keys" : result.keys, @"reason" : result.reason, @"message" : result.message});
      }
      reject:AstryxStorageReject(reject)];
}

- (void)clear:(JS::NativeAstryxStorage::StorageListRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self service] clear:[[AstryxStorageSeamListRequest alloc] initWithPrefix:request.prefix()]
      resolve:^(AstryxStorageSeamWriteResult *result) {
        resolve(AstryxStorageWriteDictionary(result));
      }
      reject:AstryxStorageReject(reject)];
}

- (void)clearProjectData:(JS::NativeAstryxStorage::ProjectDataRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self service] clearProjectData:[[AstryxStorageSeamProjectDataRequest alloc] initWithBundleUrl:request.bundleUrl() ?: @""]
      resolve:^(AstryxStorageSeamProjectDataResult *result) {
        NSMutableDictionary *answer = [@{@"status" : result.status, @"namespace" : result.namespaceField, @"reason" : result.reason, @"message" : result.message} mutableCopy];
        if (result.isWebDataCleared != nil) answer[@"isWebDataCleared"] = @(result.isWebDataCleared.boolValue);
        resolve(answer);
      }
      reject:AstryxStorageReject(reject)];
}

- (void)getInfo:(JS::NativeAstryxStorage::StorageInfoRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  NSNumber *detail = request.detail().has_value() ? @(request.detail().value()) : nil;
  [[self service] getInfo:[[AstryxStorageSeamInfoRequest alloc] initWithDetail:detail]
      resolve:^(AstryxStorageSeamInfoResult *result) {
        resolve(@{
          @"status" : result.status,
          @"namespace" : result.namespaceField,
          @"keyCount" : @(result.keyCount),
          @"usedBytes" : @(result.usedBytes),
          @"availableBytes" : @(result.availableBytes),
          @"reason" : result.reason,
          @"message" : result.message,
        });
      }
      reject:AstryxStorageReject(reject)];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxStorage::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxStorage::Constants>)getConstants
{
  return facebook::react::typedConstants<JS::NativeAstryxStorage::Constants>({.version = [[self service] constants].version});
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxStorageSpecJSI>(params);
}

@end
