// Copyright (c) Meta Platforms, Inc. and affiliates.

// The app's iOS backup policy (ios/storage/AstryxBackup.mm; docs/architecture/web-storage-policy.md §2.4): under `none`
// the container's `Documents` and `Library` (and `Library`'s children but `Caches`) carry NSURLIsExcludedFromBackupKey
// after the start pass, a container the platform makes carries it at once, and a file made later under a marked folder
// is covered by the folder; under `system` (the default, the absent key, any other value) nothing is marked.
#import <XCTest/XCTest.h>

#import "AstryxBackup.h"

@interface AstryxBackupTests : XCTestCase
@end

@implementation AstryxBackupTests {
  NSURL *_container;
}

- (void)setUp
{
  _container = [[NSURL fileURLWithPath:NSTemporaryDirectory() isDirectory:YES] URLByAppendingPathComponent:[@"astryx-backup-" stringByAppendingString:NSUUID.UUID.UUIDString] isDirectory:YES];
  NSFileManager *files = NSFileManager.defaultManager;
  for (NSString *path in @[ @"Documents", @"Library/Caches/AstryxFiles", @"Library/Application Support/AstryxStorage/app", @"Library/Preferences" ]) {
    XCTAssertTrue([files createDirectoryAtURL:[_container URLByAppendingPathComponent:path isDirectory:YES] withIntermediateDirectories:YES attributes:nil error:nil]);
  }
  XCTAssertTrue([[@"v" dataUsingEncoding:NSUTF8StringEncoding] writeToURL:[_container URLByAppendingPathComponent:@"Library/Application Support/AstryxStorage/app/k.value"] atomically:YES]);
}

- (void)tearDown
{
  [NSFileManager.defaultManager removeItemAtURL:_container error:nil];
}

- (NSURL *)at:(NSString *)path
{
  return [_container URLByAppendingPathComponent:path];
}

- (void)testThePlistValueParsesToNoneOrSystem
{
  XCTAssertEqual(AstryxBackupPolicyFromPlistValue(@"none"), AstryxBackupPolicyNone);
  XCTAssertEqual(AstryxBackupPolicyFromPlistValue(@"NONE"), AstryxBackupPolicyNone);
  XCTAssertEqual(AstryxBackupPolicyFromPlistValue(@"system"), AstryxBackupPolicySystem);
  XCTAssertEqual(AstryxBackupPolicyFromPlistValue(nil), AstryxBackupPolicySystem, @"absent: the default");
  XCTAssertEqual(AstryxBackupPolicyFromPlistValue(@YES), AstryxBackupPolicySystem, @"not a string: the default");
  XCTAssertEqual(AstryxBackupPolicyFromPlistValue(@"nothing"), AstryxBackupPolicySystem);
}

- (void)testNoneMarksDocumentsAndLibraryAndLibrarysChildrenButCaches
{
  NSArray<NSURL *> *marked = AstryxBackupApplyPolicy(AstryxBackupPolicyNone, _container);
  NSMutableSet<NSString *> *names = [NSMutableSet set];
  for (NSURL *url in marked) [names addObject:[url.path substringFromIndex:_container.path.length + 1]];
  XCTAssertEqualObjects(names, ([NSSet setWithArray:@[ @"Documents", @"Library", @"Library/Application Support", @"Library/Preferences" ]]));
  XCTAssertTrue(AstryxBackupIsExcluded([self at:@"Documents"]));
  XCTAssertTrue(AstryxBackupIsExcluded([self at:@"Library"]));
  XCTAssertTrue(AstryxBackupIsExcluded([self at:@"Library/Application Support"]));
  XCTAssertTrue(AstryxBackupIsExcluded([self at:@"Library/Preferences"]));
  XCTAssertFalse(AstryxBackupIsExcluded([self at:@"Library/Caches"]), @"Caches is never backed up: left alone");
  // The pass is idempotent.
  XCTAssertEqual(AstryxBackupApplyPolicy(AstryxBackupPolicyNone, _container).count, 4u);
}

- (void)testSystemMarksNothing
{
  XCTAssertEqual(AstryxBackupApplyPolicy(AstryxBackupPolicySystem, _container).count, 0u);
  XCTAssertFalse(AstryxBackupIsExcluded([self at:@"Documents"]));
  XCTAssertFalse(AstryxBackupIsExcluded([self at:@"Library"]));
  XCTAssertFalse(AstryxBackupIsExcluded([self at:@"Library/Application Support"]));
  XCTAssertFalse(AstryxBackupMarkExcluded([self at:@"Library/Application Support/AstryxStorage"], AstryxBackupPolicySystem));
  XCTAssertFalse(AstryxBackupIsExcluded([self at:@"Library/Application Support/AstryxStorage"]));
}

- (void)testAContainerThePlatformMakesIsMarkedAtOnceUnderNoneAndAMissingOneIsNot
{
  XCTAssertTrue(AstryxBackupMarkExcluded([self at:@"Library/Application Support/AstryxStorage"], AstryxBackupPolicyNone));
  XCTAssertTrue(AstryxBackupIsExcluded([self at:@"Library/Application Support/AstryxStorage"]));
  XCTAssertFalse(AstryxBackupMarkExcluded([self at:@"Library/Application Support/Nowhere"], AstryxBackupPolicyNone), @"nothing to mark");
  XCTAssertFalse(AstryxBackupIsExcluded([self at:@"Library/Application Support/Nowhere"]));
  // A file inside a marked folder reads as not marked itself: the folder's key covers it (Apple's rule), which is why
  // the pass marks folders, not files.
  XCTAssertFalse(AstryxBackupIsExcluded([self at:@"Library/Application Support/AstryxStorage/app/k.value"]));
}

@end
