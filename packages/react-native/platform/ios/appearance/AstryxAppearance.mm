// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxAppearance on iOS: React Native's Turbo Native Module over
// AstryxAppearanceService
// (AstryxAppearanceService.mm, the module's behaviour behind its engine-neutral seam protocol). It converts each call
// to the seam's records, forwards it to the work and answers with the same payload; another engine links
// AstryxAppearanceService without this file.

#import "AstryxAppearanceService.h"
#import "AstryxAppearance.h"
#import "AstryxBackup.h"
#import "AstryxSceneWindows.h"
#import "AstryxStorageNamespace.h"
#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTBundleManager.h>
#import <React/RCTUtils.h>
#import <os/lock.h>

@interface AstryxAppearance () <NativeAstryxAppearanceSpec, RCTBridgeModule>
@end

@implementation AstryxAppearance {
  AstryxAppearanceService *_service;
}

@synthesize bundleManager = _bundleManager;

RCT_EXPORT_MODULE(AstryxAppearance)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (AstryxAppearanceService *)service
{
  @synchronized(self) {
    if (_service == nil) {
      __weak AstryxAppearance *weakSelf = self;
      _service = [[AstryxAppearanceService alloc] initWithNamespaceProvider:^NSString * {
        AstryxAppearance *module = weakSelf;
        return module != nil ? AstryxStorageNamespaceForModule(module) : @"";
      }];
    }
    return _service;
  }
}

- (void)setOverride:(JS::NativeAstryxAppearance::AppearanceOverrideRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  NSNumber *persist = request.persist().has_value() ? @(request.persist().value()) : nil;
  AstryxAppearanceSeamOverrideRequest *typed = [[AstryxAppearanceSeamOverrideRequest alloc] initWithOverride:request.override() ?: @"" persist:persist];
  [[self service] setOverride:typed
      resolve:^(AstryxAppearanceSeamOverrideResult *result) {
        resolve(@{@"status" : result.status, @"reason" : result.reason, @"message" : result.message, @"override" : result.override});
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (NSString *)getRunOverride
{
  return [[self service] getRunOverride];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxAppearance::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxAppearance::Constants>)getConstants
{
  AstryxAppearanceSeamConstants *constants = [[self service] constants];
  return facebook::react::typedConstants<JS::NativeAstryxAppearance::Constants>({.version = constants.version, .initialOverride = constants.initialOverride});
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxAppearanceSpecJSI>(params);
}

@end
