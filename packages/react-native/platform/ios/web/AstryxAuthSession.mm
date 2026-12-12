// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxAuthSession on iOS: React Native's Turbo Native Module over
// AstryxAuthSessionService
// (AstryxAuthSessionService.mm: web sign-in behind the module's engine-neutral seam protocol). One service per module
// instance, so the callback still goes only to the runtime that started the sign-in. It converts each call to the
// seam's records, forwards it and answers with the same payload; another engine links AstryxAuthSessionService without
// this file.
#import "AstryxAuthSession.h"
#import "AstryxAuthSessionService.h"
#import <AstryxPlatform/AstryxStorageNamespace.h>
#import <AstryxPlatform/AstryxSurfacePresenter.h>

#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTBundleManager.h>
#import <React/RCTInvalidating.h>
#import <React/RCTUtils.h>

@interface AstryxAuthSession () <NativeAstryxAuthSessionSpec, RCTInvalidating>
@end

@implementation AstryxAuthSession {
  AstryxAuthSessionService *_service;
}

RCT_EXPORT_MODULE(AstryxAuthSession)

@synthesize viewRegistry_DEPRECATED = _viewRegistry_DEPRECATED;
@synthesize bundleManager = _bundleManager;

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (dispatch_queue_t)methodQueue
{
  return dispatch_get_main_queue();
}

- (AstryxAuthSessionService *)service
{
  @synchronized(self) {
    if (_service == nil) {
      __weak AstryxAuthSession *weakSelf = self;
      _service = [[AstryxAuthSessionService alloc] initWithNamespaceProvider:^NSString * {
        AstryxAuthSession *module = weakSelf;
        return module != nil ? AstryxStorageNamespaceForModule(module) : @"";
      }
          presenterProvider:^UIViewController *_Nullable(NSNumber *_Nullable rootTag, NSString *_Nullable ns, UIViewController *_Nullable __autoreleasing *_Nullable owner) {
            return AstryxPresenterForSurfaceInNamespace(weakSelf.viewRegistry_DEPRECATED, rootTag, ns, owner);
          }
          keyWindowProvider:^UIWindow *_Nullable {
            return RCTKeyWindow();
          }];
    }
    return _service;
  }
}

- (NSNumber *)isSupported
{
  return @([[self service] isSupported]);
}

- (void)start:(JS::NativeAstryxAuthSession::AuthStartRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  AstryxAuthSessionSeamAuthStartRequest *typed =
      [[AstryxAuthSessionSeamAuthStartRequest alloc] initWithUrl:request.url()
                                                  callbackScheme:request.callbackScheme()
                                                       presenter:request.presenter()
                                                    callbackHost:request.callbackHost()
                                                    callbackPath:request.callbackPath()
                                                  stateParameter:request.stateParameter()
                                                       stateless:request.stateless().has_value() ? @(request.stateless().value()) : nil
                                                prefersEphemeral:request.prefersEphemeral().has_value() ? @(request.prefersEphemeral().value()) : nil
                                            followUpCallbackHost:request.followUpCallbackHost()
                                               followUpStateless:request.followUpStateless().has_value() ? @(request.followUpStateless().value()) : nil
                                                     followUpURL:request.followUpURL()
                                                         rootTag:request.rootTag().has_value() ? @(request.rootTag().value()) : nil];
  [[self service] start:typed
      resolve:^(AstryxAuthSessionSeamAuthStartResult *result) {
        resolve(@{@"status" : result.status, @"url" : result.url, @"reason" : result.reason, @"message" : result.message});
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (void)cancel
{
  [[self service] cancel];
}

- (void)invalidate
{
  [[self service] invalidate];
}

- (void)getRedirectUri:(JS::NativeAstryxAuthSession::AuthRedirectRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self service] getRedirectUri:[[AstryxAuthSessionSeamAuthRedirectRequest alloc] initWithCallbackScheme:request.callbackScheme() path:request.path()]
      resolve:^(AstryxAuthSessionSeamAuthRedirectResult *result) {
        resolve(@{@"status" : result.status, @"uri" : result.uri, @"namespace" : result.namespaceField, @"reason" : result.reason, @"message" : result.message});
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (void)createPkce:(JS::NativeAstryxAuthSession::AuthPkceRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self service] createPkce:[[AstryxAuthSessionSeamAuthPkceRequest alloc] initWithDetail:request.detail().has_value() ? @(request.detail().value()) : nil]
      resolve:^(AstryxAuthSessionSeamAuthPkceResult *result) {
        resolve(@{@"status" : result.status, @"verifier" : result.verifier, @"challenge" : result.challenge, @"method" : result.method, @"state" : result.state, @"reason" : result.reason, @"message" : result.message});
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

+ (BOOL)handleOpenURL:(NSURL *)url sourceApplication:(nullable NSString *)sourceApplication
{
  return [AstryxAuthSessionService handleOpenURL:url sourceApplication:sourceApplication];
}

+ (nullable NSNumber *)astryx_handleOpenURL:(NSURL *)url sourceApplication:(nullable NSString *)sourceApplication
{
  return @([AstryxAuthSessionService handleOpenURL:url sourceApplication:sourceApplication]);
}

- (facebook::react::ModuleConstants<JS::NativeAstryxAuthSession::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxAuthSession::Constants>)getConstants
{
  return facebook::react::typedConstants<JS::NativeAstryxAuthSession::Constants>({.version = [[self service] constants].version});
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxAuthSessionSpecJSI>(params);
}

@end
