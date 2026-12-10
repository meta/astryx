// Copyright (c) Meta Platforms, Inc. and affiliates.

// Hosted: what the photo library module resolves with, call by call, in the app's runtime and in a Preview project's
// runtime (HostedTests/AstryxModuleResultsParityHostedTests.mm has the client identity twin). It runs before
// AstryxPhotoLibraryHostedTests (class order), so it reads the access a fresh simulator gives.
// Each answer is logged as one `M5F-PARITY <call> <json>` line (sorted keys; key material, signatures, PKCE values and
// dates shown only as set or empty), so a run on two revisions can be compared line by line, and the test checks the
// answers' shape.

#import <XCTest/XCTest.h>

#import <AstryxPlatformSpec/AstryxPlatformSpec.h>

#import <AstryxPlatform/AstryxStorageNamespace.h>

#import "../../AstryxPhotoLibrary.h"

static NSString *const AstryxParityProject = @"preview-0123456789abcdef";

@interface AstryxPhotoLibraryAnswersParityHostedTests : XCTestCase
@end

@implementation AstryxPhotoLibraryAnswersParityHostedTests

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

- (void)testPhotoLibraryAnswers
{
  AstryxPhotoLibrary *module = [AstryxPhotoLibrary new];
  [self record:@"ph.getAccess" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    [module getAccess:resolve reject:reject];
  }];
  [self record:@"ph.listAssets.badPage" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxPhotoLibrary::PhotoListRequest request(@{@"cursor" : @"", @"pageSize" : @0, @"mediaTypes" : @[]});
    [module listAssets:request resolve:resolve reject:reject];
  }];
  [self record:@"ph.listAssets" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxPhotoLibrary::PhotoListRequest request(@{@"cursor" : @"", @"pageSize" : @5, @"mediaTypes" : @[ @"image" ]});
    [module listAssets:request resolve:resolve reject:reject];
  }];
  [self record:@"ph.listAssets.badAlbum" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxPhotoLibrary::PhotoListRequest request(@{@"cursor" : @"", @"pageSize" : @5, @"mediaTypes" : @[], @"albumId" : @"not-an-album"});
    [module listAssets:request resolve:resolve reject:reject];
  }];
  [self record:@"ph.listAlbums" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxPhotoLibrary::PhotoAlbumRequest request(@{@"mediaTypes" : @[ @"image", @"video" ]});
    [module listAlbums:request resolve:resolve reject:reject];
  }];
  [self record:@"ph.listAlbums.badType" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxPhotoLibrary::PhotoAlbumRequest request(@{@"mediaTypes" : @[ @"gif" ]});
    [module listAlbums:request resolve:resolve reject:reject];
  }];
  [self record:@"ph.getAssetInfo.unknown" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxPhotoLibrary::PhotoAssetInfoRequest request(@{@"id" : @"m5f-none"});
    [module getAssetInfo:request resolve:resolve reject:reject];
  }];
  [self record:@"ph.exportAssets.noId" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxPhotoLibrary::PhotoExportRequest request(@{@"requestId" : @"", @"ids" : @[], @"format" : @"jpeg", @"maxPixels" : @0, @"quality" : @0.8, @"allowNetwork" : @NO});
    [module exportAssets:request resolve:resolve reject:reject];
  }];
  [self record:@"ph.exportAssets.badFormat" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxPhotoLibrary::PhotoExportRequest request(@{@"requestId" : @"r1", @"ids" : @[ @"m5f-none" ], @"format" : @"gif", @"maxPixels" : @0, @"quality" : @0.8, @"allowNetwork" : @NO});
    [module exportAssets:request resolve:resolve reject:reject];
  }];
  [self record:@"ph.cancelExport" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxPhotoLibrary::PhotoCancelExportRequest request(@{@"requestId" : @"m5f-none"});
    [module cancelExport:request resolve:resolve reject:reject];
  }];
  AstryxPhotoLibrary *project = [AstryxPhotoLibrary new];
  AstryxSetStorageNamespaceForModule(project, AstryxParityProject);
  NSDictionary *refused = [self record:@"ph.project.getAccess" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    [project getAccess:resolve reject:reject];
  }];
  XCTAssertEqualObjects(refused[@"reason"], @"not-allowed");
  [self record:@"ph.project.listAssets" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxPhotoLibrary::PhotoListRequest request(@{@"cursor" : @"", @"pageSize" : @5, @"mediaTypes" : @[]});
    [project listAssets:request resolve:resolve reject:reject];
  }];
  [self record:@"ph.project.listAlbums" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxPhotoLibrary::PhotoAlbumRequest request(@{@"mediaTypes" : @[]});
    [project listAlbums:request resolve:resolve reject:reject];
  }];
  [self record:@"ph.project.getAssetInfo" call:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxPhotoLibrary::PhotoAssetInfoRequest request(@{@"id" : @"m5f-none"});
    [project getAssetInfo:request resolve:resolve reject:reject];
  }];
  [module invalidate];
  [project invalidate];
}

@end
