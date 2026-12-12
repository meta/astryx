// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxWebSessions on iOS: React Native's Turbo Native Module over
// AstryxWebSessionsService
// (AstryxWebSessionsService.mm, the module's behaviour behind its engine-neutral seam protocol). It converts each call
// to the seam's records, forwards it to the work and answers with the same payload; another engine links
// AstryxWebSessionsService without this file.

#import "AstryxWebSessionsService.h"
#import "AstryxWebSessions.h"
#import <AstryxPlatform/AstryxCookieRules.h>
#import <AstryxPlatform/AstryxStorageNamespace.h>
#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTBundleManager.h>
#import <Security/Security.h>

@interface AstryxWebSessions () <NativeAstryxWebSessionsSpec>
@end

@implementation AstryxWebSessions {
  AstryxWebSessionsService *_service;
}

@synthesize bundleManager = _bundleManager;

RCT_EXPORT_MODULE(AstryxWebSessions)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (AstryxWebSessionsService *)service
{
  @synchronized(self) {
    if (_service == nil) {
      __weak AstryxWebSessions *weakSelf = self;
      _service = [[AstryxWebSessionsService alloc] initWithNamespaceProvider:^NSString * {
        AstryxWebSessions *module = weakSelf;
        return module != nil ? AstryxStorageNamespaceForModule(module) : @"";
      }];
    }
    return _service;
  }
}

- (void)create:(JS::NativeAstryxWebSessions::WebSessionCreateRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  NSMutableArray<AstryxWebSessionsSeamWebSessionCookieInput *> *cookies = nil;
  if (request.cookies().has_value()) {
    cookies = [NSMutableArray array];
    auto list = request.cookies().value();
    for (size_t index = 0; index < list.size(); index++) {
      auto cookie = list[index];
      [cookies addObject:[[AstryxWebSessionsSeamWebSessionCookieInput alloc] initWithName:cookie.name() value:cookie.value() domain:cookie.domain() path:cookie.path()]];
    }
  }
  AstryxWebSessionsSeamWebSessionCreateRequest *typed = [[AstryxWebSessionsSeamWebSessionCreateRequest alloc] initWithCookies:cookies
                                                                                                                    isEphemeral:request.isEphemeral().has_value() ? @(request.isEphemeral().value()) : nil
                                                                                                              allowsPageStorage:request.allowsPageStorage().has_value() ? @(request.allowsPageStorage().value()) : nil
                                                                                                                   pinnedOrigin:request.pinnedOrigin()
                                                                                                               pinnedPathPrefix:request.pinnedPathPrefix()];
  [[self service] create:typed
      resolve:^(AstryxWebSessionsSeamWebSessionCreateResult *result) {
        resolve(@{@"status" : result.status, @"sessionId" : result.sessionId, @"reason" : result.reason, @"message" : result.message});
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (void)remove:(JS::NativeAstryxWebSessions::WebSessionRemoveRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self service] remove:[[AstryxWebSessionsSeamWebSessionRemoveRequest alloc] initWithSessionId:request.sessionId()]
      resolve:^(AstryxWebSessionsSeamWebSessionRemoveResult *result) {
        resolve(@{@"status" : result.status, @"reason" : result.reason, @"message" : result.message});
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxWebSessions::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxWebSessions::Constants>)getConstants
{
  return facebook::react::typedConstants<JS::NativeAstryxWebSessions::Constants>({.version = [[self service] constants].version});
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxWebSessionsSpecJSI>(params);
}

@end
