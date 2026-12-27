// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxImageMarkup on iOS: React Native's Turbo Native Module over
// AstryxImageMarkupService
// (AstryxImageMarkupService.mm, the module's behaviour behind its engine-neutral seam protocol). It converts each call
// to the seam's records, forwards it to the work and answers with the same payload; another engine links
// AstryxImageMarkupService without this file.

#import "AstryxImageMarkupService.h"
#import "AstryxImageMarkup.h"
#import "AstryxImageMarkupPresenting.h"
#import "AstryxCapabilityGate.h"
#import "AstryxFilesCache.h"
#import "AstryxProjectNetworking.h"
#import "AstryxStorageNamespace.h"
#import "AstryxSurfacePresenter.h"
#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <React/RCTBridgeModule.h>
#import <UIKit/UIKit.h>
#import <os/log.h>

@interface AstryxImageMarkup () <NativeAstryxImageMarkupSpec>
@end

@implementation AstryxImageMarkup {
  AstryxImageMarkupService *_service;
}

RCT_EXPORT_MODULE(AstryxImageMarkup)

@synthesize viewRegistry_DEPRECATED = _viewRegistry_DEPRECATED;

+ (BOOL)requiresMainQueueSetup
{
  // Nothing UIKit at creation (H10, W2): the presenter is made on first use.
  return NO;
}

- (dispatch_queue_t)methodQueue
{
  return dispatch_get_main_queue();
}

- (AstryxImageMarkupService *)service
{
  @synchronized(self) {
    if (_service == nil) {
      __weak AstryxImageMarkup *weakSelf = self;
      _service = [[AstryxImageMarkupService alloc] initWithNamespaceProvider:^NSString * {
        AstryxImageMarkup *module = weakSelf;
        return module != nil ? AstryxStorageNamespaceForModule(module) : @"";
      }
          presenterProvider:^UIViewController *_Nullable(NSNumber *_Nullable rootTag, NSString *_Nullable ns, UIViewController *_Nullable __autoreleasing *_Nullable owner) {
            return AstryxPresenterForSurfaceInNamespace(weakSelf.viewRegistry_DEPRECATED, rootTag, ns, owner);
          }];
    }
    return _service;
  }
}

- (void)invalidate
{
  // The runtime is going away: close an open flow (its promise answers `cancelled`; nobody reads it).
  [[self service] dismissWithoutSaving];
}

- (void)markup:(JS::NativeAstryxImageMarkup::ImageMarkupRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  std::optional<double> rootTag = request.rootTag();
  [[self service] markup:[[AstryxImageMarkupSeamRequest alloc] initWithUri:request.uri() ?: @"" rootTag:rootTag.has_value() ? @(rootTag.value()) : nil]
      resolve:^(AstryxImageMarkupSeamNativeResult *result) {
        resolve(@{
          @"status" : result.status,
          @"reason" : result.reason,
          @"message" : result.message,
          @"uri" : result.uri,
          @"width" : @(result.width),
          @"height" : @(result.height),
          @"contentType" : result.contentType,
        });
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxImageMarkup::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxImageMarkup::Constants>)getConstants
{
  AstryxImageMarkupSeamConstants *typed = [[self service] constants];
  return facebook::react::typedConstants<JS::NativeAstryxImageMarkup::Constants>({.version = typed.version, .isSupported = typed.isSupported.boolValue});
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxImageMarkupSpecJSI>(params);
}

@end
