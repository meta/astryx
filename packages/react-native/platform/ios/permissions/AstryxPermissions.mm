// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxPermissions on iOS: React Native's Turbo Native Module over
// AstryxPermissionsService
// (AstryxPermissionsService.mm, the module's behaviour behind its engine-neutral seam protocol). It converts each call
// to the seam's records, forwards it to the work and answers with the same payload; another engine links
// AstryxPermissionsService without this file.

#import "AstryxPermissionsService.h"
#import "AstryxPermissions.h"
#import "AstryxCapabilityGate.h"
#import "AstryxStorageNamespace.h"
#import <AVFoundation/AVFoundation.h>
#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTBundleManager.h>

static NSDictionary *AstryxPermissionDictionary(AstryxPermissionsSeamPermissionResult *result)
{
  return @{@"status" : result.status, @"state" : result.state, @"hasHardware" : @(result.hasHardware), @"reason" : result.reason, @"message" : result.message};
}

@interface AstryxPermissions () <NativeAstryxPermissionsSpec>
@end

@implementation AstryxPermissions {
  AstryxPermissionsService *_service;
}

@synthesize bundleManager = _bundleManager;

RCT_EXPORT_MODULE(AstryxPermissions)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (AstryxPermissionsService *)service
{
  @synchronized(self) {
    if (_service == nil) {
      __weak AstryxPermissions *weakSelf = self;
      _service = [[AstryxPermissionsService alloc] initWithNamespaceProvider:^NSString * {
        AstryxPermissions *module = weakSelf;
        return module != nil ? AstryxStorageNamespaceForModule(module) : @"";
      }];
    }
    return _service;
  }
}

- (void)get:(JS::NativeAstryxPermissions::PermissionRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self service] get:[[AstryxPermissionsSeamPermissionRequest alloc] initWithName:request.name() ?: @""]
      resolve:^(AstryxPermissionsSeamPermissionResult *result) {
        resolve(AstryxPermissionDictionary(result));
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (void)request:(JS::NativeAstryxPermissions::PermissionRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self service] request:[[AstryxPermissionsSeamPermissionRequest alloc] initWithName:request.name() ?: @""]
      resolve:^(AstryxPermissionsSeamPermissionResult *result) {
        resolve(AstryxPermissionDictionary(result));
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxPermissions::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxPermissions::Constants>)getConstants
{
  return facebook::react::typedConstants<JS::NativeAstryxPermissions::Constants>({.version = [[self service] constants].version});
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxPermissionsSpecJSI>(params);
}

@end
