// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxNetwork on iOS: React Native's Turbo Native Module over AstryxNetworkService
// (AstryxNetworkService.mm, the module's behaviour behind its engine-neutral seam protocol). It converts each call to
// the seam's records, forwards it to the work and answers with the same payload; another engine links
// AstryxNetworkService without this file.

#import "AstryxNetworkService.h"
#import "AstryxNetwork.h"
#import "AstryxCookieRules.h"
#import "AstryxPublicSuffix.h"
#import "AstryxProjectNetworking.h"
#import "AstryxUntrustedFetch.h"
#import "AstryxStorageNamespace.h"
#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <Network/Network.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTBundleManager.h>
#import <React/RCTInvalidating.h>

static AstryxSeamReject AstryxNetworkReject(RCTPromiseRejectBlock reject)
{
  return ^(NSString *code, NSString *message) {
    reject(code, message, nil);
  };
}

static NSDictionary *AstryxCookiesDictionary(AstryxNetworkSeamCookiesResult *result)
{
  return @{@"status" : result.status, @"names" : result.names, @"removed" : @(result.removed), @"namespace" : result.namespaceField, @"reason" : result.reason, @"message" : result.message};
}

static NSDictionary *AstryxCookieWriteDictionary(AstryxNetworkSeamCookieWriteResult *result)
{
  return @{@"status" : result.status, @"removed" : @(result.removed), @"namespace" : result.namespaceField, @"reason" : result.reason, @"message" : result.message};
}

// The generated base class carries the change event's emitter (`emitOnNetworkChange:`).
@interface AstryxNetwork : NativeAstryxNetworkSpecBase <NativeAstryxNetworkSpec, RCTInvalidating, AstryxNetworkModuleEvents>
@end

@implementation AstryxNetwork {
  AstryxNetworkService *_service;
}

RCT_EXPORT_MODULE(AstryxNetwork)

@synthesize bundleManager = _bundleManager;

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (AstryxNetworkService *)service
{
  @synchronized(self) {
    if (_service == nil) {
      __weak AstryxNetwork *weakSelf = self;
      _service = [[AstryxNetworkService alloc] initWithNamespaceProvider:^NSString * {
        AstryxNetwork *module = weakSelf;
        return module != nil ? AstryxStorageNamespaceForModule(module) : @"";
      }];
      _service.eventSink = self;
    }
    return _service;
  }
}

// AstryxNetworkModuleEvents: the service's change, as React Native's event.
- (void)onNetworkChange:(BOOL)connected type:(NSString *)type expensive:(BOOL)expensive constrained:(BOOL)constrained
{
  [self emitOnNetworkChange:@{@"connected" : @(connected), @"type" : type, @"expensive" : @(expensive), @"constrained" : @(constrained)}];
}

- (void)getState:(JS::NativeAstryxNetwork::NetworkStateRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  NSNumber *detail = request.detail().has_value() ? @(request.detail().value()) : nil;
  [[self service] getState:[[AstryxNetworkSeamStateRequest alloc] initWithDetail:detail]
      resolve:^(AstryxNetworkSeamStateResult *result) {
        resolve(@{
          @"status" : result.status,
          @"connected" : @(result.connected),
          @"type" : result.type,
          @"expensive" : @(result.expensive),
          @"constrained" : @(result.constrained),
          @"reason" : result.reason,
          @"message" : result.message,
        });
      }
      reject:AstryxNetworkReject(reject)];
}

- (void)getCookies:(JS::NativeAstryxNetwork::CookiesRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self service] getCookies:[[AstryxNetworkSeamCookiesRequest alloc] initWithUrl:request.url()]
      resolve:^(AstryxNetworkSeamCookiesResult *result) {
        resolve(AstryxCookiesDictionary(result));
      }
      reject:AstryxNetworkReject(reject)];
}

- (void)clearCookies:(JS::NativeAstryxNetwork::CookiesRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self service] clearCookies:[[AstryxNetworkSeamCookiesRequest alloc] initWithUrl:request.url()]
      resolve:^(AstryxNetworkSeamCookiesResult *result) {
        resolve(AstryxCookiesDictionary(result));
      }
      reject:AstryxNetworkReject(reject)];
}

- (void)getDomainInfo:(JS::NativeAstryxNetwork::DomainInfoRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self service] getDomainInfo:[[AstryxNetworkSeamDomainInfoRequest alloc] initWithHost:request.host() ?: @""]
      resolve:^(AstryxNetworkSeamDomainInfoResult *result) {
        resolve(@{
          @"status" : result.status,
          @"publicSuffix" : result.publicSuffix,
          @"registrableDomain" : result.registrableDomain,
          @"isPublicSuffix" : @(result.isPublicSuffix),
          @"listVersion" : result.listVersion,
          @"reason" : result.reason,
          @"message" : result.message,
        });
      }
      reject:AstryxNetworkReject(reject)];
}

- (void)setCookie:(JS::NativeAstryxNetwork::SetCookieRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  AstryxNetworkSeamSetCookieRequest *typed = [[AstryxNetworkSeamSetCookieRequest alloc] initWithUrl:request.url()
                                                                                              name:request.name()
                                                                                             value:request.value()
                                                                                              path:request.path()
                                                                                            domain:request.domain() ?: @""
                                                                                            secure:request.secure()
                                                                                          httpOnly:request.httpOnly()
                                                                                          sameSite:request.sameSite()
                                                                                           expires:request.expires()];
  [[self service] setCookie:typed
      resolve:^(AstryxNetworkSeamCookieWriteResult *result) {
        resolve(AstryxCookieWriteDictionary(result));
      }
      reject:AstryxNetworkReject(reject)];
}

- (NSNumber *)redirectModes
{
  return @([[self service] redirectModes]);
}

- (void)listCookies:(JS::NativeAstryxNetwork::CookiesRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self service] listCookies:[[AstryxNetworkSeamCookiesRequest alloc] initWithUrl:request.url()]
      resolve:^(AstryxNetworkSeamCookieListResult *result) {
        NSMutableArray *rows = [NSMutableArray arrayWithCapacity:result.cookies.count];
        for (AstryxNetworkSeamCookieRow *cookie in result.cookies) {
          [rows addObject:@{
            @"name" : cookie.name,
            @"value" : cookie.value,
            @"domain" : cookie.domain,
            @"path" : cookie.path,
            @"secure" : @(cookie.secure),
            @"httpOnly" : @(cookie.httpOnly),
            @"sameSite" : cookie.sameSite,
            @"expires" : @(cookie.expires),
          }];
        }
        resolve(@{@"status" : result.status, @"cookies" : rows, @"namespace" : result.namespaceField, @"reason" : result.reason, @"message" : result.message});
      }
      reject:AstryxNetworkReject(reject)];
}

- (void)fetchUntrusted:(JS::NativeAstryxNetwork::UntrustedFetchRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  NSMutableArray<AstryxNetworkSeamUntrustedFetchHeader *> *headers = nil;
  // headers() returns its optional by value: hold it for the loop, so the range does not refer into a temporary.
  if (const auto requested = request.headers(); requested.has_value()) {
    headers = [NSMutableArray array];
    for (const auto &header : requested.value()) {
      NSString *name = header.name();
      NSString *value = header.value();
      if (name != nil && value != nil) [headers addObject:[[AstryxNetworkSeamUntrustedFetchHeader alloc] initWithName:name value:value]];
    }
  }
  AstryxNetworkSeamUntrustedFetchRequest *typed = [[AstryxNetworkSeamUntrustedFetchRequest alloc] initWithUrl:request.url()
                                                                                                      method:request.method()
                                                                                                     headers:headers
                                                                                            connectTimeoutMs:request.connectTimeoutMs().has_value() ? @(request.connectTimeoutMs().value()) : nil
                                                                                              totalTimeoutMs:request.totalTimeoutMs().has_value() ? @(request.totalTimeoutMs().value()) : nil
                                                                                                    maxBytes:request.maxBytes().has_value() ? @(request.maxBytes().value()) : nil];
  [[self service] fetchUntrusted:typed
      resolve:^(AstryxNetworkSeamUntrustedFetchResult *result) {
        NSMutableArray *answered = [NSMutableArray arrayWithCapacity:result.headers.count];
        for (AstryxNetworkSeamUntrustedFetchHeader *header in result.headers) [answered addObject:@{@"name" : header.name, @"value" : header.value}];
        resolve(@{
          @"status" : result.status,
          @"reason" : result.reason,
          @"message" : result.message,
          @"httpStatus" : @(result.httpStatus),
          @"statusText" : result.statusText,
          @"headers" : answered,
          @"url" : result.url,
          @"bodyBase64" : result.bodyBase64,
          @"bytes" : @(result.bytes),
        });
      }
      reject:AstryxNetworkReject(reject)];
}

- (void)removeCookie:(JS::NativeAstryxNetwork::RemoveCookieRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self service] removeCookie:[[AstryxNetworkSeamRemoveCookieRequest alloc] initWithUrl:request.url() name:request.name()]
      resolve:^(AstryxNetworkSeamCookieWriteResult *result) {
        resolve(AstryxCookieWriteDictionary(result));
      }
      reject:AstryxNetworkReject(reject)];
}

- (void)invalidate
{
  [[self service] invalidate];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxNetwork::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxNetwork::Constants>)getConstants
{
  return facebook::react::typedConstants<JS::NativeAstryxNetwork::Constants>({.version = [[self service] constants].version});
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxNetworkSpecJSI>(params);
}

@end
