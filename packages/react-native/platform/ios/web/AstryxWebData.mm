// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxWebData on iOS: React Native's Turbo Native Module over AstryxWebDataService
// (AstryxWebDataService.mm: the runtime's shared web data, its lifetime rule and the start sweep, behind the module's
// engine-neutral seam protocol). It converts each call to the seam's records, forwards it and answers with the same
// payload; another engine links AstryxWebDataService without this file.
#import "AstryxWebData.h"
#import "AstryxWebDataService.h"
#import <AstryxPlatform/AstryxStorageNamespace.h>

#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <React/RCTBridgeModule.h>

@interface AstryxWebData () <NativeAstryxWebDataSpec>
@end

@implementation AstryxWebData {
  AstryxWebDataService *_service;
}

@synthesize moduleRegistry = _moduleRegistry;

RCT_EXPORT_MODULE(AstryxWebData)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (AstryxWebDataService *)service
{
  @synchronized(self) {
    if (_service == nil) {
      __weak AstryxWebData *weakSelf = self;
      _service = [[AstryxWebDataService alloc]
          initWithNamespaceProvider:^NSString * {
            AstryxWebData *module = weakSelf;
            return module != nil ? AstryxStorageNamespaceForModule(module) : @"";
          }
          imageLoaderProvider:^id _Nullable {
            // React Native's decoded-image memory cache (the ImageLoader module's `imageCache`).
            AstryxWebData *module = weakSelf;
            return module != nil ? [module->_moduleRegistry moduleForName:"ImageLoader"] : nil;
          }];
    }
    return _service;
  }
}

static NSDictionary *AstryxWebDataPayload(AstryxWebDataSeamResult *result)
{
  NSMutableDictionary *payload = [@{@"status" : result.status, @"reason" : result.reason, @"message" : result.message} mutableCopy];
  if (result.isHttpCacheCleared != nil) payload[@"isHttpCacheCleared"] = result.isHttpCacheCleared;
  if (result.isImageCacheCleared != nil) payload[@"isImageCacheCleared"] = result.isImageCacheCleared;
  return payload;
}

- (void)clear:(JS::NativeAstryxWebData::WebDataClearRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self service] clear:[[AstryxWebDataSeamClearRequest alloc] initWithDetail:request.detail().has_value() ? @(request.detail().value()) : nil]
      resolve:^(AstryxWebDataSeamResult *result) {
        resolve(AstryxWebDataPayload(result));
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (void)setPolicy:(JS::NativeAstryxWebData::WebDataPolicyRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self service] setPolicy:[[AstryxWebDataSeamPolicyRequest alloc] initWithClearsWhenLastViewCloses:request.clearsWhenLastViewCloses()]
      resolve:^(AstryxWebDataSeamResult *result) {
        resolve(AstryxWebDataPayload(result));
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxWebData::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxWebData::Constants>)getConstants
{
  return facebook::react::typedConstants<JS::NativeAstryxWebData::Constants>({.version = [[self service] constants].version});
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxWebDataSpecJSI>(params);
}

@end
