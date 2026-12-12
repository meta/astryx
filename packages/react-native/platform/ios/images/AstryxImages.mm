// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxImages: the image view's caches from JavaScript (spec src/specs/NativeAstryxImages.ts). The work sits behind the
// generated seam in AstryxImagesWork (React-free); this Turbo Native Module turns React Native's values into the seam's
// records and forwards.
#import "AstryxImages.h"

#import "AstryxImagesModule.h"
#import "AstryxImagesWork.h"
#import "../storage/AstryxStorageNamespace.h"
#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTBundleManager.h>

@interface AstryxImages () <NativeAstryxImagesSpec>
@end

@implementation AstryxImages {
  AstryxImagesWork *_work;
}

RCT_EXPORT_MODULE(AstryxImages)

@synthesize bundleManager = _bundleManager;

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (dispatch_queue_t)methodQueue
{
  return dispatch_get_main_queue();
}

/** The seam's work object, which reads this module's runtime namespace (its bundle manager's). */
- (AstryxImagesWork *)work
{
  if (_work == nil) {
    _work = [AstryxImagesWork new];
    __weak AstryxImages *weakSelf = self;
    _work.runtimeNamespace = ^NSString *_Nullable {
      AstryxImages *module = weakSelf;
      return module != nil ? AstryxStorageNamespaceForModule(module) : nil;
    };
  }
  return _work;
}

- (void)prefetch:(JS::NativeAstryxImages::ImagesPrefetchRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  NSMutableArray<NSString *> *uris = [NSMutableArray new];
  for (NSString *uri : request.uris()) {
    if ([uri isKindOfClass:[NSString class]]) [uris addObject:uri];
  }
  AstryxImagesSeamPrefetchRequest *seamRequest = [[AstryxImagesSeamPrefetchRequest alloc] initWithUris:uris cachePolicy:request.cachePolicy() ?: @"memoryDisk"];
  [[self work] prefetch:seamRequest
                resolve:^(AstryxImagesSeamPrefetchResult *result) {
                  resolve(@{@"status" : result.status, @"loaded" : @((NSUInteger)result.loaded), @"failed" : @((NSUInteger)result.failed), @"reason" : result.reason, @"message" : result.message});
                }
                 reject:^(NSString *code, NSString *message) {
                   reject(code, message, nil);
                 }];
}

- (void)clearCache:(JS::NativeAstryxImages::ImagesClearRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  AstryxImagesSeamClearRequest *seamRequest = [[AstryxImagesSeamClearRequest alloc] initWithMemory:request.memory() disk:request.disk()];
  [[self work] clearCache:seamRequest
                  resolve:^(AstryxImagesSeamClearResult *result) {
                    resolve(@{@"status" : result.status, @"reason" : result.reason, @"message" : result.message});
                  }
                   reject:^(NSString *code, NSString *message) {
                     reject(code, message, nil);
                   }];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxImages::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxImages::Constants>)getConstants
{
  return facebook::react::typedConstants<JS::NativeAstryxImages::Constants>({.version = [[self work] constants].version});
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxImagesSpecJSI>(params);
}

@end
