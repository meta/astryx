// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxIcons on iOS: React Native's Turbo Native Module over AstryxIconsWork
// (AstryxIconsWork.mm, the module's behaviour behind its engine-neutral seam protocol). It converts each call to the
// seam's records, forwards it to the work and answers with the same payload; another engine links AstryxIconsWork
// without this file.

#import "AstryxIcons.h"
#import "AstryxIconCache.h"
#import "AstryxIconsModule.h"
#import "../storage/AstryxStorageNamespace.h"
#import "AstryxIconsWork.h"
#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTBundleManager.h>

@interface AstryxIcons () <NativeAstryxIconsSpec>
@end

@implementation AstryxIcons {
  AstryxIconsWork *_work;
}

RCT_EXPORT_MODULE(AstryxIcons)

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
- (AstryxIconsWork *)work
{
  if (_work == nil) {
    _work = [AstryxIconsWork new];
    __weak AstryxIcons *weakSelf = self;
    _work.runtimeNamespace = ^NSString *_Nullable {
      AstryxIcons *module = weakSelf;
      return module != nil ? AstryxStorageNamespaceForModule(module) : nil;
    };
  }
  return _work;
}

- (NSNumber *)isSupported
{
  return @([[self work] isSupported]);
}

- (NSDictionary *)cacheInfo
{
  return @{@"count" : @((NSUInteger)[[self work] cacheInfo].count)};
}

- (void)prefetch:(JS::NativeAstryxIcons::PrefetchRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  // The app's runtime only, decided here before the request reaches the work (which checks again for any engine).
  if (![AstryxStorageNamespaceForModule(self) isEqualToString:@"app"]) {
    resolve(@{@"status" : @"not-allowed", @"loaded" : @0, @"failed" : @0, @"reason" : @"not-allowed", @"message" : @"Icon prefetch runs in the app's runtime only."});
    return;
  }
  NSMutableArray<NSString *> *uris = [NSMutableArray new];
  for (NSString *uri : request.uris()) {
    if ([uri isKindOfClass:[NSString class]]) [uris addObject:uri];
  }
  AstryxIconsSeamPrefetchRequest *seamRequest = [[AstryxIconsSeamPrefetchRequest alloc] initWithUris:uris scale:request.scale()];
  [[self work] prefetch:seamRequest
                resolve:^(AstryxIconsSeamPrefetchResult *result) {
                  resolve(@{@"status" : result.status, @"loaded" : @((NSUInteger)result.loaded), @"failed" : @((NSUInteger)result.failed), @"reason" : result.reason, @"message" : result.message});
                }
                 reject:^(NSString *code, NSString *message) {
                   reject(code, message, nil);
                 }];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxIcons::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxIcons::Constants>)getConstants
{
  return facebook::react::typedConstants<JS::NativeAstryxIcons::Constants>({.version = [[self work] constants].version});
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxIconsSpecJSI>(params);
}

@end
