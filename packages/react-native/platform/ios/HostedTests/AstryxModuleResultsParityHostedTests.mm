// Copyright (c) Meta Platforms, Inc. and affiliates.

// Hosted: what the client identity module resolves with, call by call, in the app's runtime and in a Preview project's
// runtime the app's policy blocks (the photo library's and the web modules' twins sit in their capabilities' hosted tests).
// Each answer is logged as one `M5F-PARITY <call> <json>` line (sorted keys; key material, signatures, PKCE values and
// dates shown only as set or empty), so a run on two revisions can be compared line by line, and the test checks the
// answers' shape.

#import <XCTest/XCTest.h>

#import <AstryxPlatformSpec/AstryxPlatformSpec.h>

#import <AstryxPlatform/AstryxPlatformRegistry.h>
#import <AstryxPlatform/AstryxStorageNamespace.h>

#import "../identity/AstryxClientIdentity.h"

static NSString *const AstryxParityProject = @"preview-0123456789abcdef";

@interface AstryxParityDenyAll : NSObject <AstryxCapabilityPolicy>
@end

@implementation AstryxParityDenyAll
- (AstryxCapabilityDecision)decideCapability:(NSString *)capability namespace:(NSString *)ns
{
  return AstryxCapabilityDecisionDeny;
}

- (void)requestConsentForCapability:(NSString *)capability namespace:(NSString *)ns origin:(NSString *)origin displayName:(NSString *)displayName completion:(void (^)(BOOL))completion
{
  completion(NO);
}
@end

@interface AstryxModuleResultsParityHostedTests : XCTestCase
@end

@implementation AstryxModuleResultsParityHostedTests

/** A volatile value (key material, a signature, a date, a PKCE value) shown only as set or empty. */
static id AstryxParityMasked(id value, NSString *key)
{
  static NSSet<NSString *> *volatileKeys;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    volatileKeys = [NSSet setWithArray:@[ @"publicKey", @"csr", @"signature", @"sha256", @"notBefore", @"notAfter", @"verifier", @"challenge", @"state", @"codeVerifier", @"codeChallenge" ]];
  });
  if ([value isKindOfClass:[NSDictionary class]]) {
    NSMutableDictionary *out = [NSMutableDictionary dictionary];
    [(NSDictionary *)value enumerateKeysAndObjectsUsingBlock:^(id k, id v, BOOL *stop) {
      out[k] = AstryxParityMasked(v, [k description]);
    }];
    return out;
  }
  if ([value isKindOfClass:[NSArray class]]) {
    NSMutableArray *out = [NSMutableArray array];
    for (id item in (NSArray *)value) [out addObject:AstryxParityMasked(item, nil)];
    return out;
  }
  if (key != nil && [volatileKeys containsObject:key]) {
    if ([value isKindOfClass:[NSString class]]) return [(NSString *)value length] == 0 ? @"" : @"<set>";
    if ([value isKindOfClass:[NSNumber class]]) return [(NSNumber *)value doubleValue] < 0 ? @(-1) : @"<set>";
  }
  return value ?: [NSNull null];
}

/** Runs `call` with a recording resolve/reject, waits, logs the answer and returns it (a reject: `{rejected: code}`). */
- (NSDictionary *)record:(NSString *)name call:(void (^)(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject))call
{
  XCTestExpectation *answered = [self expectationWithDescription:name];
  __block NSDictionary *answer = nil;
  call(
      ^(id result) {
        answer = [result isKindOfClass:[NSDictionary class]] ? result : @{@"value" : result ?: [NSNull null]};
        [answered fulfill];
      },
      ^(NSString *code, NSString *message, NSError *error) {
        answer = @{@"rejected" : code ?: @"?"};
        [answered fulfill];
      });
  [self waitForExpectations:@[ answered ] timeout:30];
  id masked = AstryxParityMasked(answer ?: @{}, nil);
  NSData *json = [NSJSONSerialization dataWithJSONObject:masked options:NSJSONWritingSortedKeys | NSJSONWritingFragmentsAllowed error:nil];
  NSLog(@"M5F-PARITY %@ %@", name, json != nil ? [[NSString alloc] initWithData:json encoding:NSUTF8StringEncoding] : [masked description]);
  return answer ?: @{};
}

- (void)testClientIdentityAnswers
{
  id<NativeAstryxClientIdentitySpec> module = (id<NativeAstryxClientIdentitySpec>)[AstryxClientIdentity new];
  NSString *label = @"m5f-parity";
  [self record:@"ci.remove.before" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxClientIdentity::IdentityInfoRequest request(@{@"label" : label});
    [module remove:request resolve:resolve reject:reject];
  }];
  NSDictionary *created = [self record:@"ci.createKey" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxClientIdentity::IdentityKeyRequest request(@{@"label" : label, @"allowSoftware" : @YES});
    [module createKey:request resolve:resolve reject:reject];
  }];
  XCTAssertNotNil(created[@"status"]);
  [self record:@"ci.createKey.exists" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxClientIdentity::IdentityKeyRequest request(@{@"label" : label, @"allowSoftware" : @YES});
    [module createKey:request resolve:resolve reject:reject];
  }];
  [self record:@"ci.createKey.invalid" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxClientIdentity::IdentityKeyRequest request(@{@"label" : @""});
    [module createKey:request resolve:resolve reject:reject];
  }];
  [self record:@"ci.getInfo" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxClientIdentity::IdentityInfoRequest request(@{@"label" : label});
    [module getInfo:request resolve:resolve reject:reject];
  }];
  [self record:@"ci.list" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxClientIdentity::IdentityListRequest request(@{});
    [module list:request resolve:resolve reject:reject];
  }];
  [self record:@"ci.createCsr" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxClientIdentity::IdentityCsrRequest request(@{@"label" : label, @"subject" : @[ @{@"type" : @"CN", @"value" : @"parity"} ]});
    [module createCsr:request resolve:resolve reject:reject];
  }];
  [self record:@"ci.createCsr.nokey" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxClientIdentity::IdentityCsrRequest request(@{@"label" : @"m5f-none", @"subject" : @[ @{@"type" : @"CN", @"value" : @"parity"} ]});
    [module createCsr:request resolve:resolve reject:reject];
  }];
  uint8_t bytes[32];
  for (int i = 0; i < 32; i++) bytes[i] = (uint8_t)i;
  NSString *digest = [[NSData dataWithBytes:bytes length:32] base64EncodedStringWithOptions:0];
  [self record:@"ci.sign.digest" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxClientIdentity::IdentitySignRequest request(@{@"label" : label, @"data" : digest, @"input" : @"digest"});
    [module sign:request resolve:resolve reject:reject];
  }];
  [self record:@"ci.sign.bad" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxClientIdentity::IdentitySignRequest request(@{@"label" : label, @"data" : @"AAAA", @"input" : @"digest"});
    [module sign:request resolve:resolve reject:reject];
  }];
  [self record:@"ci.storeCertificate.invalid" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxClientIdentity::IdentityStoreRequest request(@{@"label" : label, @"certificates" : @[ @"not a pem" ]});
    [module storeCertificate:request resolve:resolve reject:reject];
  }];
  [self record:@"ci.bindToHosts" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxClientIdentity::IdentityHostsRequest request(@{@"label" : label, @"hosts" : @[ @"api.example.com" ]});
    [module bindToHosts:request resolve:resolve reject:reject];
  }];
  [self record:@"ci.useSystemIdentity" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxClientIdentity::IdentitySystemRequest request(@{@"label" : @"m5f-system", @"hosts" : @[ @"api.example.com" ]});
    [module useSystemIdentity:request resolve:resolve reject:reject];
  }];
  [self record:@"ci.remove" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxClientIdentity::IdentityInfoRequest request(@{@"label" : label});
    [module remove:request resolve:resolve reject:reject];
  }];
  NSDictionary *missing = [self record:@"ci.getInfo.missing" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxClientIdentity::IdentityInfoRequest request(@{@"label" : label});
    [module getInfo:request resolve:resolve reject:reject];
  }];
  XCTAssertEqualObjects(missing[@"status"], @"missing");
}

- (void)testClientIdentityRefusesABlockedProject
{
  AstryxPlatformRegistry *registry = AstryxPlatformRegistry.shared;
  id<AstryxCapabilityPolicy> before = registry.capabilityPolicy;
  registry.capabilityPolicy = [AstryxParityDenyAll new];
  AstryxClientIdentity *instance = [AstryxClientIdentity new];
  AstryxSetStorageNamespaceForModule(instance, AstryxParityProject);
  id<NativeAstryxClientIdentitySpec> module = (id<NativeAstryxClientIdentitySpec>)instance;
  NSDictionary *refused = [self record:@"ci.project.createKey" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxClientIdentity::IdentityKeyRequest request(@{@"label" : @"m5f-parity", @"allowSoftware" : @YES});
    [module createKey:request resolve:resolve reject:reject];
  }];
  XCTAssertEqualObjects(refused[@"reason"], @"not-allowed");
  [self record:@"ci.project.getInfo" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxClientIdentity::IdentityInfoRequest request(@{@"label" : @"m5f-parity"});
    [module getInfo:request resolve:resolve reject:reject];
  }];
  [self record:@"ci.project.list" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxClientIdentity::IdentityListRequest request(@{});
    [module list:request resolve:resolve reject:reject];
  }];
  [self record:@"ci.project.bindToHosts" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxClientIdentity::IdentityHostsRequest request(@{@"label" : @"m5f-parity", @"hosts" : @[ @"api.example.com" ]});
    [module bindToHosts:request resolve:resolve reject:reject];
  }];
  [self record:@"ci.project.useSystemIdentity" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxClientIdentity::IdentitySystemRequest request(@{@"label" : @"m5f-system", @"hosts" : @[ @"api.example.com" ]});
    [module useSystemIdentity:request resolve:resolve reject:reject];
  }];
  registry.capabilityPolicy = before;
}

@end
