// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxFilesService driven directly, the way another engine binds it: no React Native module, bridge or codegen type.
// This file is plain Objective-C and imports only the service's public header, the cache header and UIKit, so it also
// proves the engine-neutral header compiles without React Native's headers.
#import <AstryxPlatform/AstryxFilesCache.h>
#import <AstryxPlatform/AstryxFilesService.h>
#import <AstryxPlatform/AstryxStorageNamespace.h>
#import <UIKit/UIKit.h>
#import <XCTest/XCTest.h>

#if defined(RCT_EXTERN) || defined(RCT_EXPORT_MODULE) || defined(__cplusplus)
#error "AstryxFilesService.h must compile as plain Objective-C, without React Native's headers"
#endif

@interface AstryxFilesServiceTests : XCTestCase
@end

@implementation AstryxFilesServiceTests {
  NSString *_ns;
  NSURL *_directory;
  AstryxFilesService *_service;
}

- (void)setUp
{
  [super setUp];
  // A namespace of this test's own, so the app's cache folder is never touched.
  _ns = [AstryxProjectNamespacePrefix stringByAppendingString:[[NSUUID.UUID.UUIDString stringByReplacingOccurrencesOfString:@"-" withString:@""] substringToIndex:16].lowercaseString];
  _directory = AstryxFilesCacheDirectoryForNamespace(_ns);
  NSString *ns = _ns;
  _service = [[AstryxFilesService alloc] initWithNamespaceProvider:^NSString * {
    return ns;
  }
                                                bundleURLProvider:nil
                                                presenterProvider:nil];
}

- (void)tearDown
{
  [NSFileManager.defaultManager removeItemAtURL:_directory error:nil];
  [super tearDown];
}

- (void)testConstantsCarryTheModuleVersion
{
  XCTAssertEqual([_service constants].version, 1.0);
}

- (void)testReadsAndListsTheCacheWithoutReactNative
{
  XCTAssertTrue([NSFileManager.defaultManager createDirectoryAtURL:_directory withIntermediateDirectories:YES attributes:nil error:nil]);
  NSURL *file = [_directory URLByAppendingPathComponent:@"note.txt" isDirectory:NO];
  XCTAssertTrue([[@"hello from the seam" dataUsingEncoding:NSUTF8StringEncoding] writeToURL:file atomically:YES]);
  // Hidden names are the module's in-progress downloads: a listing skips them.
  XCTAssertTrue([[NSData dataWithBytes:"x" length:1] writeToURL:[_directory URLByAppendingPathComponent:@".partial.download" isDirectory:NO] atomically:YES]);

  __block AstryxFilesSeamCacheReadResult *read = nil;
  __block AstryxFilesSeamCacheListResult *list = nil;
  XCTestExpectation *readDone = [self expectationWithDescription:@"readCache settles"];
  XCTestExpectation *listDone = [self expectationWithDescription:@"listCache settles"];
  AstryxFilesService *service = _service;
  // Calls arrive on the module's queue, as the service's contract asks.
  dispatch_async(AstryxFilesCacheQueue(), ^{
    [service readCache:[[AstryxFilesSeamCacheNameRequest alloc] initWithName:@"note.txt" encoding:nil]
        resolve:^(AstryxFilesSeamCacheReadResult *value) {
          read = value;
          [readDone fulfill];
        }
        reject:^(NSString *code, NSString *message) {
          XCTFail(@"readCache rejected: %@ %@", code, message);
          [readDone fulfill];
        }];
    [service listCache:[[AstryxFilesSeamCacheListRequest alloc] initWithPrefix:nil]
        resolve:^(AstryxFilesSeamCacheListResult *value) {
          list = value;
          [listDone fulfill];
        }
        reject:^(NSString *code, NSString *message) {
          XCTFail(@"listCache rejected: %@ %@", code, message);
          [listDone fulfill];
        }];
  });
  [self waitForExpectations:@[ readDone, listDone ] timeout:10 enforceOrder:YES];

  XCTAssertEqualObjects(read.status, @"found");
  XCTAssertEqualObjects(read.data, @"hello from the seam");
  XCTAssertEqualObjects(read.uri, file.absoluteString);
  XCTAssertEqualObjects(read.reason, @"");

  XCTAssertEqualObjects(list.status, @"ok");
  XCTAssertEqualObjects(list.directory, _directory.absoluteString);
  XCTAssertEqual(list.entries.count, (NSUInteger)1);
  XCTAssertEqualObjects(list.entries.firstObject.name, @"note.txt");
  XCTAssertEqual(list.entries.firstObject.size, 19.0);
  XCTAssertEqual(list.totalBytes, 19.0);
  XCTAssertGreaterThan(list.entries.firstObject.usedAt, 0.0);
}

- (void)testRefusesANameWithAPath
{
  __block AstryxFilesSeamCacheReadResult *read = nil;
  XCTestExpectation *done = [self expectationWithDescription:@"readCache settles"];
  AstryxFilesService *service = _service;
  dispatch_async(AstryxFilesCacheQueue(), ^{
    [service readCache:[[AstryxFilesSeamCacheNameRequest alloc] initWithName:@"../app/secret" encoding:nil]
        resolve:^(AstryxFilesSeamCacheReadResult *value) {
          read = value;
          [done fulfill];
        }
        reject:^(NSString *code, NSString *message) {
          [done fulfill];
        }];
  });
  [self waitForExpectations:@[ done ] timeout:10];
  XCTAssertEqualObjects(read.status, @"error");
  XCTAssertEqualObjects(read.reason, @"invalid-name");
}

@end
