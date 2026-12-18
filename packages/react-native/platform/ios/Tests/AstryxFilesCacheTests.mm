// Copyright (c) Meta Platforms, Inc. and affiliates.

// The AstryxFiles cache clear generation (ios/files/AstryxFilesCache.h): a commit with the job's start generation lands, a
// clear (bump) during the job refuses it and deletes the temporary file, namespaces count apart, the temporary file is
// hidden inside the namespace's cache folder, and a commit replaces a file of the same name. The Android twin is
// android/src/test/java/org/astryx/platform/storage/AstryxFilesGenerationTest.kt.
#import <XCTest/XCTest.h>

#import "AstryxFilesCache.h"

@interface AstryxFilesCacheTests : XCTestCase
@end

@implementation AstryxFilesCacheTests

- (NSString *)freshNamespace:(NSString *)tag
{
  return [NSString stringWithFormat:@"test-%@-%@", tag, NSUUID.UUID.UUIDString];
}

- (void)tearDown
{
  // The test namespaces' folders only.
  NSURL *root = [AstryxFilesCacheDirectoryForNamespace(@"x") URLByDeletingLastPathComponent];
  for (NSURL *url in [NSFileManager.defaultManager contentsOfDirectoryAtURL:root includingPropertiesForKeys:nil options:0 error:nil]) {
    if ([url.lastPathComponent hasPrefix:@"test-"]) [NSFileManager.defaultManager removeItemAtURL:url error:nil];
  }
  [super tearDown];
}

- (void)testACommitWithTheStartGenerationLands
{
  NSString *ns = [self freshNamespace:@"lands"];
  uint64_t start = AstryxFilesCacheGeneration(ns);
  NSURL *temporary = AstryxFilesTemporaryURLForName(ns, @"page-snapshot-a.png");
  XCTAssertNotNil(temporary);
  XCTAssertTrue([[@"picture" dataUsingEncoding:NSUTF8StringEncoding] writeToURL:temporary atomically:NO]);
  NSURL *committed = AstryxFilesCommitIfGeneration(ns, start, temporary, @"page-snapshot-a.png");
  XCTAssertNotNil(committed);
  XCTAssertEqualObjects(committed.lastPathComponent, @"page-snapshot-a.png");
  XCTAssertEqualObjects([NSString stringWithContentsOfURL:committed encoding:NSUTF8StringEncoding error:nil], @"picture");
  XCTAssertFalse([NSFileManager.defaultManager fileExistsAtPath:temporary.path]);
}

- (void)testAClearDuringTheJobDropsTheResult
{
  NSString *ns = [self freshNamespace:@"cleared"];
  uint64_t start = AstryxFilesCacheGeneration(ns);
  NSURL *temporary = AstryxFilesTemporaryURLForName(ns, @"page-snapshot-b.png");
  XCTAssertTrue([[@"picture" dataUsingEncoding:NSUTF8StringEncoding] writeToURL:temporary atomically:NO]);
  AstryxFilesBumpCacheGeneration(ns);
  XCTAssertNil(AstryxFilesCommitIfGeneration(ns, start, temporary, @"page-snapshot-b.png"));
  XCTAssertFalse([NSFileManager.defaultManager fileExistsAtPath:temporary.path]);
  NSURL *destination = [AstryxFilesCacheDirectoryForNamespace(ns) URLByAppendingPathComponent:@"page-snapshot-b.png"];
  XCTAssertFalse([NSFileManager.defaultManager fileExistsAtPath:destination.path]);
  XCTAssertEqual(AstryxFilesCacheGeneration(ns), start + 1);
}

- (void)testNamespacesCountApart
{
  NSString *a = [self freshNamespace:@"a"];
  NSString *b = [self freshNamespace:@"b"];
  uint64_t startB = AstryxFilesCacheGeneration(b);
  AstryxFilesBumpCacheGeneration(a);
  XCTAssertEqual(AstryxFilesCacheGeneration(b), startB);
  NSURL *temporary = AstryxFilesTemporaryURLForName(b, @"x.png");
  XCTAssertTrue([[@"x" dataUsingEncoding:NSUTF8StringEncoding] writeToURL:temporary atomically:NO]);
  XCTAssertNotNil(AstryxFilesCommitIfGeneration(b, startB, temporary, @"x.png"));
}

- (void)testTheTemporaryFileIsHiddenInTheFolderAndACommitReplaces
{
  NSString *ns = [self freshNamespace:@"replace"];
  NSURL *temporary = AstryxFilesTemporaryURLForName(ns, @"page-snapshot-c.png");
  NSURL *folder = AstryxFilesCacheDirectoryForNamespace(ns);
  BOOL isDirectory = NO;
  XCTAssertTrue([NSFileManager.defaultManager fileExistsAtPath:folder.path isDirectory:&isDirectory] && isDirectory);
  XCTAssertEqualObjects(temporary.URLByDeletingLastPathComponent.standardizedURL.path, folder.standardizedURL.path);
  XCTAssertTrue([temporary.lastPathComponent hasPrefix:@".page-snapshot-c.png.tmp-"]);
  NSURL *destination = [folder URLByAppendingPathComponent:@"page-snapshot-c.png"];
  XCTAssertTrue([[@"old" dataUsingEncoding:NSUTF8StringEncoding] writeToURL:destination atomically:NO]);
  XCTAssertTrue([[@"new" dataUsingEncoding:NSUTF8StringEncoding] writeToURL:temporary atomically:NO]);
  XCTAssertNotNil(AstryxFilesCommitIfGeneration(ns, AstryxFilesCacheGeneration(ns), temporary, @"page-snapshot-c.png"));
  XCTAssertEqualObjects([NSString stringWithContentsOfURL:destination encoding:NSUTF8StringEncoding error:nil], @"new");
}

@end
