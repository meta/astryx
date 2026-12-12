// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxClientIdentity on iOS: React Native's Turbo Native Module over
// AstryxClientIdentityService
// (AstryxClientIdentityService.mm: TLS client identities for the calling runtime's namespace, behind the module's
// engine-neutral seam protocol). One service per module instance, its namespace from the runtime's bundle URL
// (AstryxStorageNamespace), never from JavaScript. It converts each call to the seam's records, forwards it on the
// identity queue and answers with the same payload; another engine links AstryxClientIdentityService without this file.
#import "AstryxClientIdentity.h"
#import "AstryxClientIdentityService.h"
#import "AstryxStorageNamespace.h"

#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTBundleManager.h>

@interface AstryxClientIdentity () <NativeAstryxClientIdentitySpec>
@end

static NSDictionary *AstryxCIInfoPayload(AstryxClientIdentitySeamIdentityInfo *info)
{
  NSMutableDictionary *payload = [@{
    @"label" : info.label, @"hasCertificate" : @(info.hasCertificate), @"hardware" : @(info.hardware), @"subject" : info.subject,
    @"notBefore" : @(info.notBefore), @"notAfter" : @(info.notAfter), @"sha256" : info.sha256, @"hosts" : info.hosts,
  } mutableCopy];
  if (info.system != nil) payload[@"system"] = info.system;
  return payload;
}

static NSDictionary *AstryxCIWritePayload(AstryxClientIdentitySeamIdentityWriteResult *result)
{
  return @{@"status" : result.status, @"reason" : result.reason, @"message" : result.message};
}

static AstryxSeamReject AstryxCIReject(RCTPromiseRejectBlock reject)
{
  return ^(NSString *code, NSString *message) {
    reject(code, message, nil);
  };
}

@implementation AstryxClientIdentity {
  AstryxClientIdentityService *_service;
}

@synthesize bundleManager = _bundleManager;

RCT_EXPORT_MODULE(AstryxClientIdentity)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (dispatch_queue_t)methodQueue
{
  return AstryxClientIdentityQueue();
}

- (AstryxClientIdentityService *)service
{
  @synchronized(self) {
    if (_service == nil) {
      __weak AstryxClientIdentity *weakSelf = self;
      _service = [[AstryxClientIdentityService alloc] initWithNamespaceProvider:^NSString * {
        AstryxClientIdentity *module = weakSelf;
        return module != nil ? AstryxStorageNamespaceForModule(module) : @"";
      }];
    }
    return _service;
  }
}

- (void)createKey:(JS::NativeAstryxClientIdentity::IdentityKeyRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  AstryxClientIdentitySeamIdentityKeyRequest *typed =
      [[AstryxClientIdentitySeamIdentityKeyRequest alloc] initWithLabel:request.label() ?: @""
                                                          allowSoftware:request.allowSoftware().has_value() ? @(request.allowSoftware().value()) : nil];
  [[self service] createKey:typed
      resolve:^(AstryxClientIdentitySeamIdentityKeyResult *result) {
        NSMutableDictionary *payload = [@{@"status" : result.status, @"label" : result.label, @"publicKey" : result.publicKey, @"hardware" : @(result.hardware), @"reason" : result.reason, @"message" : result.message} mutableCopy];
        if (result.simulator != nil) payload[@"simulator"] = result.simulator;
        resolve(payload);
      }
      reject:AstryxCIReject(reject)];
}

- (void)createCsr:(JS::NativeAstryxClientIdentity::IdentityCsrRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  NSMutableArray<AstryxClientIdentitySeamIdentityNameField *> *subject = [NSMutableArray array];
  auto fields = request.subject();
  for (size_t i = 0; i < fields.size(); i++) [subject addObject:[[AstryxClientIdentitySeamIdentityNameField alloc] initWithType:fields[i].type() ?: @"" value:fields[i].value() ?: @""]];
  NSMutableArray<AstryxClientIdentitySeamIdentityAltName *> *altNames = nil;
  if (request.altNames().has_value()) {
    altNames = [NSMutableArray array];
    auto names = request.altNames().value();
    for (size_t i = 0; i < names.size(); i++) [altNames addObject:[[AstryxClientIdentitySeamIdentityAltName alloc] initWithType:names[i].type() ?: @"" value:names[i].value() ?: @""]];
  }
  [[self service] createCsr:[[AstryxClientIdentitySeamIdentityCsrRequest alloc] initWithLabel:request.label() ?: @"" subject:subject altNames:altNames]
      resolve:^(AstryxClientIdentitySeamIdentityCsrResult *result) {
        resolve(@{@"status" : result.status, @"csr" : result.csr, @"reason" : result.reason, @"message" : result.message});
      }
      reject:AstryxCIReject(reject)];
}

- (void)sign:(JS::NativeAstryxClientIdentity::IdentitySignRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self service] sign:[[AstryxClientIdentitySeamIdentitySignRequest alloc] initWithLabel:request.label() ?: @"" data:request.data() ?: @"" input:request.input()]
      resolve:^(AstryxClientIdentitySeamIdentitySignResult *result) {
        resolve(@{@"status" : result.status, @"signature" : result.signature, @"reason" : result.reason, @"message" : result.message});
      }
      reject:AstryxCIReject(reject)];
}

- (void)storeCertificate:(JS::NativeAstryxClientIdentity::IdentityStoreRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  NSMutableArray<NSString *> *certificates = [NSMutableArray array];
  auto pems = request.certificates();
  for (size_t i = 0; i < pems.size(); i++) [certificates addObject:pems[i] ?: @""];
  [[self service] storeCertificate:[[AstryxClientIdentitySeamIdentityStoreRequest alloc] initWithLabel:request.label() ?: @"" certificates:certificates]
      resolve:^(AstryxClientIdentitySeamIdentityWriteResult *result) {
        resolve(AstryxCIWritePayload(result));
      }
      reject:AstryxCIReject(reject)];
}

- (void)getInfo:(JS::NativeAstryxClientIdentity::IdentityInfoRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self service] getInfo:[[AstryxClientIdentitySeamIdentityInfoRequest alloc] initWithLabel:request.label() ?: @""]
      resolve:^(AstryxClientIdentitySeamIdentityInfoResult *result) {
        resolve(@{@"status" : result.status, @"info" : AstryxCIInfoPayload(result.info), @"reason" : result.reason, @"message" : result.message});
      }
      reject:AstryxCIReject(reject)];
}

- (void)list:(JS::NativeAstryxClientIdentity::IdentityListRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self service] list:[[AstryxClientIdentitySeamIdentityListRequest alloc] initWithDetail:request.detail().has_value() ? @(request.detail().value()) : nil]
      resolve:^(AstryxClientIdentitySeamIdentityListResult *result) {
        NSMutableArray *identities = [NSMutableArray array];
        for (AstryxClientIdentitySeamIdentityInfo *info in result.identities) [identities addObject:AstryxCIInfoPayload(info)];
        resolve(@{@"status" : result.status, @"identities" : identities, @"namespace" : result.namespaceField, @"reason" : result.reason, @"message" : result.message});
      }
      reject:AstryxCIReject(reject)];
}

- (void)bindToHosts:(JS::NativeAstryxClientIdentity::IdentityHostsRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  NSMutableArray<NSString *> *hosts = [NSMutableArray array];
  auto requested = request.hosts();
  for (size_t i = 0; i < requested.size(); i++) [hosts addObject:requested[i] ?: @""];
  [[self service] bindToHosts:[[AstryxClientIdentitySeamIdentityHostsRequest alloc] initWithLabel:request.label() ?: @"" hosts:hosts]
      resolve:^(AstryxClientIdentitySeamIdentityWriteResult *result) {
        resolve(AstryxCIWritePayload(result));
      }
      reject:AstryxCIReject(reject)];
}

- (void)remove:(JS::NativeAstryxClientIdentity::IdentityInfoRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self service] remove:[[AstryxClientIdentitySeamIdentityInfoRequest alloc] initWithLabel:request.label() ?: @""]
      resolve:^(AstryxClientIdentitySeamIdentityWriteResult *result) {
        resolve(AstryxCIWritePayload(result));
      }
      reject:AstryxCIReject(reject)];
}

- (void)useSystemIdentity:(JS::NativeAstryxClientIdentity::IdentitySystemRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  NSMutableArray<NSString *> *hosts = [NSMutableArray array];
  auto requested = request.hosts();
  for (size_t i = 0; i < requested.size(); i++) [hosts addObject:requested[i] ?: @""];
  [[self service] useSystemIdentity:[[AstryxClientIdentitySeamIdentitySystemRequest alloc] initWithLabel:request.label() ?: @"" hosts:hosts alias:request.alias()]
      resolve:^(AstryxClientIdentitySeamIdentitySystemResult *result) {
        resolve(@{@"status" : result.status, @"label" : result.label, @"alias" : result.alias, @"subject" : result.subject, @"reason" : result.reason, @"message" : result.message});
      }
      reject:AstryxCIReject(reject)];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxClientIdentity::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxClientIdentity::Constants>)getConstants
{
  AstryxClientIdentitySeamConstants *constants = [[self service] constants];
  return facebook::react::typedConstants<JS::NativeAstryxClientIdentity::Constants>({.version = constants.version, .simulator = constants.simulator.boolValue});
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxClientIdentitySpecJSI>(params);
}

@end
