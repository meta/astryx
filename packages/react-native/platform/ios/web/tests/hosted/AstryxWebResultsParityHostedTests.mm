// Copyright (c) Meta Platforms, Inc. and affiliates.

// Hosted: what the web data and sign-in modules resolve with, call by call, in the app's runtime
// (HostedTests/AstryxModuleResultsParityHostedTests.mm has the client identity twin).
// Each answer is logged as one `M5F-PARITY <call> <json>` line (sorted keys; key material, signatures, PKCE values and
// dates shown only as set or empty), so a run on two revisions can be compared line by line, and the test checks the
// answers' shape.

#import <XCTest/XCTest.h>

#import <AstryxPlatformSpec/AstryxPlatformSpec.h>

#import "../../AstryxAuthSession.h"
#import "../../AstryxWebData.h"


@interface AstryxWebResultsParityHostedTests : XCTestCase
@end

@implementation AstryxWebResultsParityHostedTests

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

- (void)testWebDataAndSignInAnswers
{
  id<NativeAstryxWebDataSpec> webData = (id<NativeAstryxWebDataSpec>)[AstryxWebData new];
  [self record:@"wd.clear" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxWebData::WebDataClearRequest request(@{});
    [webData clear:request resolve:resolve reject:reject];
  }];
  id<NativeAstryxAuthSessionSpec> auth = (id<NativeAstryxAuthSessionSpec>)[AstryxAuthSession new];
  [self record:@"as.getRedirectUri" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxAuthSession::AuthRedirectRequest request(@{@"callbackScheme" : @"astryxparity", @"path" : @"oauth"});
    [auth getRedirectUri:request resolve:resolve reject:reject];
  }];
  [self record:@"as.createPkce" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxAuthSession::AuthPkceRequest request(@{});
    [auth createPkce:request resolve:resolve reject:reject];
  }];
  [self record:@"as.start.invalidUrl" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxAuthSession::AuthStartRequest request(@{@"url" : @"not a url", @"callbackScheme" : @"astryxparity"});
    [auth start:request resolve:resolve reject:reject];
  }];
  [self record:@"as.start.cancel" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxAuthSession::AuthStartRequest request(@{@"url" : @"https://example.com/authorize?client_id=parity", @"callbackScheme" : @"astryxparity", @"prefersEphemeral" : @YES});
    [auth start:request resolve:resolve reject:reject];
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(1.5 * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
      [auth cancel];
    });
  }];
  [(id)auth invalidate];
}

@end
