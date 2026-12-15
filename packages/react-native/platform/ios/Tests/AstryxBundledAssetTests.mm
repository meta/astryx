// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxFiles `readBundledAsset` (version 4; ios/files/AstryxBundledAsset.h): the app's runtime reads its package and
// its file bundle's `assets/` folder and nothing else (a `..` or a symlink cannot leave them); a Preview project reads
// only files it may read (its own cache) and its own sealed files, never the app package (refused before any existence
// check); encodings, a missing file, and a large file read whole. The Android twin is
// android/src/test/java/org/astryx/platform/storage/BundledAssetRouteTest.kt.
#import <XCTest/XCTest.h>

#import "AstryxBundledAsset.h"
#import "AstryxFilesCache.h"

@interface AstryxBundledAssetTests : XCTestCase
@end

@implementation AstryxBundledAssetTests {
  NSURL *_root;
  NSURL *_package;
  NSString *_project;
}

- (void)setUp
{
  [super setUp];
  _root = [[NSURL fileURLWithPath:NSTemporaryDirectory()] URLByAppendingPathComponent:[@"bundled-asset-" stringByAppendingString:NSUUID.UUID.UUIDString] isDirectory:YES];
  _package = [_root URLByAppendingPathComponent:@"App.app" isDirectory:YES];
  [NSFileManager.defaultManager createDirectoryAtURL:[_package URLByAppendingPathComponent:@"assets/src" isDirectory:YES] withIntermediateDirectories:YES attributes:nil error:nil];
  [@"{\"probe\":1}" writeToURL:[_package URLByAppendingPathComponent:@"assets/src/data.json"] atomically:YES encoding:NSUTF8StringEncoding error:nil];
  [@"secret" writeToURL:[_root URLByAppendingPathComponent:@"outside.txt"] atomically:YES encoding:NSUTF8StringEncoding error:nil];
  _project = [@"preview-test" stringByAppendingString:[NSUUID.UUID.UUIDString substringToIndex:8]];
}

- (void)tearDown
{
  [NSFileManager.defaultManager removeItemAtURL:_root error:nil];
  [NSFileManager.defaultManager removeItemAtURL:AstryxFilesCacheDirectoryForNamespace(_project) error:nil];
  [super tearDown];
}

- (NSDictionary *)read:(NSString *)ns uri:(NSString *)uri encoding:(NSString *)encoding bundle:(NSURL *)bundle
{
  return AstryxBundledAssetRead(ns, uri, encoding, _package, bundle, ^NSData *(NSString *owner, NSURL *url) {
    return [owner isEqualToString:self->_project] && [url.path isEqualToString:@"/assets/sealed.json"] ? [@"sealed" dataUsingEncoding:NSUTF8StringEncoding] : nil;
  });
}

- (void)testTheAppReadsAnAssetInItsPackage
{
  NSString *uri = [_package URLByAppendingPathComponent:@"assets/src/data.json"].absoluteString;
  NSDictionary *result = [self read:@"app" uri:uri encoding:@"utf8" bundle:[_package URLByAppendingPathComponent:@"main.jsbundle"]];
  XCTAssertEqualObjects(result[@"status"], @"ok");
  XCTAssertEqualObjects(result[@"data"], @"{\"probe\":1}");
  XCTAssertEqualObjects(result[@"size"], @11);
  // base64 of the same bytes; the default encoding is utf8.
  XCTAssertEqualObjects([self read:@"app" uri:uri encoding:@"base64" bundle:nil][@"data"], @"eyJwcm9iZSI6MX0=");
  XCTAssertEqualObjects([self read:@"app" uri:uri encoding:nil bundle:nil][@"data"], @"{\"probe\":1}");
}

- (void)testTheAppReadsABareNameInItsPackage
{
  XCTAssertEqualObjects([self read:@"app" uri:@"assets/src/data.json" encoding:nil bundle:nil][@"status"], @"ok");
  XCTAssertEqualObjects([self read:@"app" uri:@"../outside.txt" encoding:nil bundle:nil][@"reason"], @"not-allowed");
  XCTAssertEqualObjects([self read:@"app" uri:@"/etc/hosts" encoding:nil bundle:nil][@"reason"], @"not-allowed");
}

- (void)testTheAppIsRefusedAFileOutsideItsBundle
{
  NSString *outside = [_root URLByAppendingPathComponent:@"outside.txt"].absoluteString;
  XCTAssertEqualObjects([self read:@"app" uri:outside encoding:nil bundle:nil][@"reason"], @"not-allowed");
  // `..` resolved first.
  NSString *traversal = [NSString stringWithFormat:@"%@assets/../../outside.txt", _package.absoluteString];
  XCTAssertEqualObjects([self read:@"app" uri:traversal encoding:nil bundle:nil][@"reason"], @"not-allowed");
  // A symlink inside the package pointing out of it.
  NSURL *link = [_package URLByAppendingPathComponent:@"assets/link.txt"];
  XCTAssertTrue([NSFileManager.defaultManager createSymbolicLinkAtURL:link withDestinationURL:[_root URLByAppendingPathComponent:@"outside.txt"] error:nil]);
  XCTAssertEqualObjects([self read:@"app" uri:link.absoluteString encoding:nil bundle:nil][@"reason"], @"not-allowed");
  // Not a file URL at all (http is JavaScript's fetch route; anything else is refused here).
  XCTAssertEqualObjects([self read:@"app" uri:@"https://example.com/a.json" encoding:nil bundle:nil][@"reason"], @"not-allowed");
  XCTAssertEqualObjects([self read:@"app" uri:@"" encoding:nil bundle:nil][@"reason"], @"invalid-uri");
}

- (void)testTheAppReadsTheAssetsBesideAFileBundleOnly
{
  NSURL *update = [_root URLByAppendingPathComponent:@"update" isDirectory:YES];
  [NSFileManager.defaultManager createDirectoryAtURL:[update URLByAppendingPathComponent:@"assets" isDirectory:YES] withIntermediateDirectories:YES attributes:nil error:nil];
  [@"near" writeToURL:[update URLByAppendingPathComponent:@"assets/near.txt"] atomically:YES encoding:NSUTF8StringEncoding error:nil];
  [@"beside" writeToURL:[update URLByAppendingPathComponent:@"beside.txt"] atomically:YES encoding:NSUTF8StringEncoding error:nil];
  NSURL *bundle = [update URLByAppendingPathComponent:@"main.jsbundle"];
  XCTAssertEqualObjects([self read:@"app" uri:[update URLByAppendingPathComponent:@"assets/near.txt"].absoluteString encoding:nil bundle:bundle][@"data"], @"near");
  XCTAssertEqualObjects([self read:@"app" uri:[update URLByAppendingPathComponent:@"beside.txt"].absoluteString encoding:nil bundle:bundle][@"reason"], @"not-allowed");
  // Without that bundle URL (or with an http one) the folder is not the app's bundle.
  XCTAssertEqualObjects([self read:@"app" uri:[update URLByAppendingPathComponent:@"assets/near.txt"].absoluteString encoding:nil bundle:[NSURL URLWithString:@"http://localhost:8081/index.bundle"]][@"reason"], @"not-allowed");
}

- (void)testAProjectCannotReadTheHostAppsAsset
{
  NSString *uri = [_package URLByAppendingPathComponent:@"assets/src/data.json"].absoluteString;
  XCTAssertEqualObjects([self read:_project uri:uri encoding:nil bundle:nil][@"reason"], @"not-allowed");
  XCTAssertEqualObjects([self read:_project uri:@"assets/src/data.json" encoding:nil bundle:nil][@"reason"], @"not-allowed");
  // The real app package too, and a refusal never reveals whether the file exists.
  XCTAssertEqualObjects([self read:_project uri:[NSBundle.mainBundle.bundleURL URLByAppendingPathComponent:@"Info.plist"].absoluteString encoding:nil bundle:nil][@"reason"], @"not-allowed");
  XCTAssertEqualObjects([self read:_project uri:[_package URLByAppendingPathComponent:@"assets/none.json"].absoluteString encoding:nil bundle:nil][@"reason"], @"not-allowed");
  // Another project's cache is not its own.
  NSURL *other = [AstryxFilesCacheDirectoryForNamespace(@"preview-other") URLByAppendingPathComponent:@"x.json"];
  XCTAssertEqualObjects([self read:_project uri:other.absoluteString encoding:nil bundle:nil][@"reason"], @"not-allowed");
}

- (void)testAProjectReadsItsOwnFiles
{
  NSURL *directory = AstryxFilesCacheDirectoryForNamespace(_project);
  [NSFileManager.defaultManager createDirectoryAtURL:directory withIntermediateDirectories:YES attributes:nil error:nil];
  NSURL *own = [directory URLByAppendingPathComponent:@"own.json"];
  [@"mine" writeToURL:own atomically:YES encoding:NSUTF8StringEncoding error:nil];
  XCTAssertEqualObjects([self read:_project uri:own.absoluteString encoding:nil bundle:nil][@"data"], @"mine");
  XCTAssertEqualObjects([self read:_project uri:[directory URLByAppendingPathComponent:@"none.json"].absoluteString encoding:nil bundle:nil][@"reason"], @"missing-file");
  // Its sealed files from its own table; the app runtime and another project get none.
  XCTAssertEqualObjects([self read:_project uri:@"astryx-sealed://project/assets/sealed.json" encoding:nil bundle:nil][@"data"], @"sealed");
  XCTAssertEqualObjects([self read:@"preview-other" uri:@"astryx-sealed://project/assets/sealed.json" encoding:nil bundle:nil][@"reason"], @"missing-file");
  XCTAssertEqualObjects([self read:@"app" uri:@"astryx-sealed://project/assets/sealed.json" encoding:nil bundle:nil][@"reason"], @"not-allowed");
}

- (void)testEncodingsAndFailures
{
  NSString *uri = [_package URLByAppendingPathComponent:@"assets/src/data.json"].absoluteString;
  XCTAssertEqualObjects([self read:@"app" uri:uri encoding:@"latin1" bundle:nil][@"reason"], @"invalid-option");
  NSURL *binary = [_package URLByAppendingPathComponent:@"assets/b.bin"];
  const uint8_t bytes[] = {0xff, 0xfe, 0x00};
  [[NSData dataWithBytes:bytes length:3] writeToURL:binary atomically:YES];
  XCTAssertEqualObjects([self read:@"app" uri:binary.absoluteString encoding:@"utf8" bundle:nil][@"reason"], @"invalid-data");
  XCTAssertEqualObjects([self read:@"app" uri:binary.absoluteString encoding:@"base64" bundle:nil][@"data"], @"//4A");
  XCTAssertEqualObjects([self read:@"app" uri:[_package URLByAppendingPathComponent:@"assets/none.json"].absoluteString encoding:nil bundle:nil][@"reason"], @"missing-file");
  XCTAssertEqualObjects([self read:@"app" uri:[_package URLByAppendingPathComponent:@"assets" isDirectory:YES].absoluteString encoding:nil bundle:nil][@"reason"], @"missing-file");
}

- (void)testALargeAssetIsReadWhole
{
  // Larger than the read chunk many times over (no size limit).
  NSMutableData *big = [NSMutableData dataWithLength:5 * 1024 * 1024 + 7];
  memset(big.mutableBytes, 'a', big.length);
  NSURL *file = [_package URLByAppendingPathComponent:@"assets/big.jsbundle"];
  [big writeToURL:file atomically:YES];
  NSDictionary *result = [self read:@"app" uri:file.absoluteString encoding:nil bundle:nil];
  XCTAssertEqualObjects(result[@"status"], @"ok");
  XCTAssertEqual([result[@"data"] length], big.length);
  XCTAssertEqualObjects(result[@"size"], @(big.length));
}

@end
