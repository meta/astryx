// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxSecureStorage on iOS: React Native's Turbo Native Module over
// AstryxSecureStorageService
// (AstryxSecureStorageService.mm, the module's behaviour behind its engine-neutral seam protocol). It converts each
// call to the seam's records, forwards it to the work and answers with the same payload; another engine links
// AstryxSecureStorageService without this file.

#import "AstryxSecureStorageService.h"
#import "AstryxSecureStorage.h"
#import "AstryxLogRedaction.h"
#import "AstryxStorageNamespace.h"
#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTBundleManager.h>
#import <LocalAuthentication/LocalAuthentication.h>
#import <Security/Security.h>
#import <os/log.h>

static AstryxSeamReject AstryxSecureStorageReject(RCTPromiseRejectBlock reject)
{
  return ^(NSString *code, NSString *message) {
    reject(code, message, nil);
  };
}

static NSDictionary *AstryxSecureWriteDictionary(AstryxSecureStorageSeamSecureWriteResult *result)
{
  return @{@"status" : result.status, @"reason" : result.reason, @"message" : result.message};
}

@interface AstryxSecureStorage () <NativeAstryxSecureStorageSpec>
@end

@implementation AstryxSecureStorage {
  AstryxSecureStorageService *_service;
}

@synthesize bundleManager = _bundleManager;

RCT_EXPORT_MODULE(AstryxSecureStorage)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (dispatch_queue_t)methodQueue
{
  return AstryxSecureQueue();
}

- (AstryxSecureStorageService *)worker
{
  @synchronized(self) {
    if (_service == nil) {
      __weak AstryxSecureStorage *weakSelf = self;
      _service = [[AstryxSecureStorageService alloc] initWithNamespaceProvider:^NSString * {
        AstryxSecureStorage *module = weakSelf;
        return module != nil ? AstryxStorageNamespaceForModule(module) : @"";
      }];
    }
    return _service;
  }
}

- (void)getItem:(JS::NativeAstryxSecureStorage::SecureKeyRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self worker] getItem:[[AstryxSecureStorageSeamSecureKeyRequest alloc] initWithKey:request.key() ?: @"" prompt:request.prompt()]
      resolve:^(AstryxSecureStorageSeamSecureValueResult *result) {
        resolve(@{@"status" : result.status, @"value" : result.value, @"reason" : result.reason, @"message" : result.message});
      }
      reject:AstryxSecureStorageReject(reject)];
}

- (void)setItem:(JS::NativeAstryxSecureStorage::SecureSetRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  NSString *value = request.value();
  if (value == nil) {
    // A missing value is refused before the typed call (the record's value is required).
    resolve(@{@"status" : @"error", @"reason" : @"invalid-key", @"message" : @"A key and a string value are required"});
    return;
  }
  NSNumber *thisDeviceOnly = request.thisDeviceOnly().has_value() ? @(request.thisDeviceOnly().value()) : nil;
  NSNumber *userPresence = request.requireUserPresence().has_value() ? @(request.requireUserPresence().value()) : nil;
  AstryxSecureStorageSeamSecureSetRequest *typed = [[AstryxSecureStorageSeamSecureSetRequest alloc] initWithKey:request.key() ?: @"" value:value accessible:request.accessible() thisDeviceOnly:thisDeviceOnly requireUserPresence:userPresence];
  [[self worker] setItem:typed
      resolve:^(AstryxSecureStorageSeamSecureWriteResult *result) {
        resolve(AstryxSecureWriteDictionary(result));
      }
      reject:AstryxSecureStorageReject(reject)];
}

- (void)removeItem:(JS::NativeAstryxSecureStorage::SecureKeyRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self worker] removeItem:[[AstryxSecureStorageSeamSecureKeyRequest alloc] initWithKey:request.key() ?: @"" prompt:request.prompt()]
      resolve:^(AstryxSecureStorageSeamSecureWriteResult *result) {
        resolve(AstryxSecureWriteDictionary(result));
      }
      reject:AstryxSecureStorageReject(reject)];
}

- (void)getAllKeys:(JS::NativeAstryxSecureStorage::SecureListRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self worker] getAllKeys:[[AstryxSecureStorageSeamSecureListRequest alloc] initWithPrefix:request.prefix()]
      resolve:^(AstryxSecureStorageSeamSecureKeysResult *result) {
        resolve(@{@"status" : result.status, @"keys" : result.keys, @"reason" : result.reason, @"message" : result.message});
      }
      reject:AstryxSecureStorageReject(reject)];
}

- (void)clear:(JS::NativeAstryxSecureStorage::SecureListRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self worker] clear:[[AstryxSecureStorageSeamSecureListRequest alloc] initWithPrefix:request.prefix()]
      resolve:^(AstryxSecureStorageSeamSecureWriteResult *result) {
        resolve(AstryxSecureWriteDictionary(result));
      }
      reject:AstryxSecureStorageReject(reject)];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxSecureStorage::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxSecureStorage::Constants>)getConstants
{
  AstryxSecureStorageSeamConstants *typed = [[self worker] constants];
  std::vector<NSString *> classes;
  for (NSString *name in typed.accessibleClasses) classes.push_back(name);
  return facebook::react::typedConstants<JS::NativeAstryxSecureStorage::Constants>({
      .version = typed.version,
      .isUserPresenceAvailable = typed.isUserPresenceAvailable.boolValue,
      .accessibleClasses = classes,
      .biometry = typed.biometry,
  });
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxSecureStorageSpecJSI>(params);
}

@end
