// Copyright (c) Meta Platforms, Inc. and affiliates.

// The photo library's add-only save on a simulator (ios/photos/AstryxPhotoLibraryWork.mm `saveToLibrary`):
//   - a hosted project's runtime gets `not-allowed`;
//   - a host without NSPhotoLibraryAddUsageDescription (CocoaPods' generated host has none) answers `not-declared` for
//     every request and never shows a prompt; a host with it refuses a non-file URI (`invalid-option`), a missing file
//     (`not-found`) and a text file (`unsupported-type`) before any prompt;
//   - with the add purpose string and add-only access already granted (`xcrun simctl privacy <udid> grant photos-add
//     <host bundle id>`), a PNG the test writes is added and the answer names its new asset (found by id when the host
//     can also read). Without them that case is skipped, never passed.
// Hosted (PhotoKit needs an app process). A saved picture stays in the simulator's library. Simulator evidence only.
#import <XCTest/XCTest.h>
#import <React/RCTBridgeModule.h>

#import <Photos/Photos.h>
#import <UIKit/UIKit.h>

#import <AstryxPlatform/AstryxStorageNamespace.h>

#import "../../AstryxPhotoLibrary.h"
#import "../../AstryxPhotoSaveRules.h"

@interface AstryxPhotoSaveHostedTests : XCTestCase
@end

@implementation AstryxPhotoSaveHostedTests {
  NSURL *_scratch;
}

- (void)setUp
{
  [super setUp];
  _scratch = [NSFileManager.defaultManager.temporaryDirectory URLByAppendingPathComponent:[NSString stringWithFormat:@"astryx-photo-save-%@", NSUUID.UUID.UUIDString] isDirectory:YES];
  [NSFileManager.defaultManager createDirectoryAtURL:_scratch withIntermediateDirectories:YES attributes:nil error:nil];
}

- (void)tearDown
{
  [NSFileManager.defaultManager removeItemAtURL:_scratch error:nil];
  [super tearDown];
}

- (BOOL)waitFor:(BOOL (^)(void))done timeout:(NSTimeInterval)timeout
{
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:timeout];
  while (!done() && deadline.timeIntervalSinceNow > 0) [NSRunLoop.mainRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.05]];
  return done();
}

- (AstryxPhotoLibrary *)moduleInNamespace:(NSString *)ns
{
  AstryxPhotoLibrary *module = [AstryxPhotoLibrary new];
  AstryxSetStorageNamespaceForModule(module, ns);
  return module;
}

- (NSDictionary *)save:(AstryxPhotoLibrary *)module uri:(NSString *)uri mediaType:(NSString *)mediaType
{
  __block NSDictionary *answer = nil;
  JS::NativeAstryxPhotoLibrary::PhotoSaveRequest request(@{@"uri" : uri, @"mediaType" : mediaType});
  [module saveToLibrary:request
                resolve:^(id result) {
                  answer = result;
                }
                 reject:^(NSString *code, NSString *message, NSError *error) {
                   XCTFail(@"rejected: %@", message);
                 }];
  XCTAssertTrue([self waitFor:^BOOL {
    return answer != nil;
  } timeout:30]);
  return answer;
}

- (NSURL *)writeFile:(NSString *)name data:(NSData *)data
{
  NSURL *url = [_scratch URLByAppendingPathComponent:name];
  XCTAssertTrue([data writeToURL:url atomically:YES]);
  return url;
}

- (NSURL *)writePicture
{
  UIGraphicsImageRendererFormat *format = [UIGraphicsImageRendererFormat defaultFormat];
  format.scale = 1;
  UIGraphicsImageRenderer *renderer = [[UIGraphicsImageRenderer alloc] initWithSize:CGSizeMake(64, 48) format:format];
  NSData *png = [renderer PNGDataWithActions:^(UIGraphicsImageRendererContext *context) {
    [UIColor.orangeColor setFill];
    UIRectFill(CGRectMake(0, 0, 64, 48));
  }];
  return [self writeFile:@"saved.png" data:png];
}

- (void)testAHostedProjectIsNotAllowedToSave
{
  AstryxPhotoLibrary *module = [self moduleInNamespace:@"preview-project-test"];
  NSDictionary *answer = [self save:module uri:[self writePicture].absoluteString mediaType:@""];
  XCTAssertEqualObjects(answer[@"status"], @"error");
  XCTAssertEqualObjects(answer[@"reason"], @"not-allowed");
  XCTAssertEqualObjects(answer[@"id"], @"");
  [module invalidate];
}

- (void)testRequestsAreRefusedBeforeAnyPrompt
{
  AstryxPhotoLibrary *module = [self moduleInNamespace:@"app"];
  NSString *picture = [self writePicture].absoluteString;
  NSString *text = [self writeFile:@"notes.txt" data:[@"not a picture" dataUsingEncoding:NSUTF8StringEncoding]].absoluteString;
  NSString *missing = [_scratch URLByAppendingPathComponent:@"missing.jpg"].absoluteString;
  if (!AstryxPhotoSaveDeclared(NSBundle.mainBundle.infoDictionary)) {
    // Without the opt-in nothing is checked further, nothing prompts and nothing is written.
    for (NSString *uri in @[ picture, text, missing, @"https://example.com/a.jpg" ]) {
      NSDictionary *answer = [self save:module uri:uri mediaType:@""];
      XCTAssertEqualObjects(answer[@"reason"], @"not-declared", @"%@", uri);
    }
  } else {
    XCTAssertEqualObjects([self save:module uri:@"https://example.com/a.jpg" mediaType:@""][@"reason"], @"invalid-option");
    XCTAssertEqualObjects([self save:module uri:picture mediaType:@"audio"][@"reason"], @"invalid-option");
    XCTAssertEqualObjects([self save:module uri:missing mediaType:@""][@"reason"], @"not-found");
    XCTAssertEqualObjects([self save:module uri:text mediaType:@""][@"reason"], @"unsupported-type");
  }
  [module invalidate];
}

- (void)testSavesAPictureWithAddOnlyAccess
{
  if (!AstryxPhotoSaveDeclared(NSBundle.mainBundle.infoDictionary)) {
    XCTSkip(@"The host app has no NSPhotoLibraryAddUsageDescription (an app adds it with the config plugin's photos option saveToLibrary)");
  }
  if ([PHPhotoLibrary authorizationStatusForAccessLevel:PHAccessLevelAddOnly] != PHAuthorizationStatusAuthorized) {
    XCTSkip(@"The host app has no add-only photo access: grant it with `xcrun simctl privacy <udid> grant photos-add <host bundle id>` and run again");
  }
  AstryxPhotoLibrary *module = [self moduleInNamespace:@"app"];
  NSURL *picture = [self writePicture];
  NSDictionary *answer = [self save:module uri:picture.absoluteString mediaType:@""];
  XCTAssertEqualObjects(answer[@"status"], @"ok", @"%@", answer[@"message"]);
  XCTAssertEqualObjects(answer[@"mediaType"], @"image");
  NSString *identifier = answer[@"id"];
  XCTAssertGreaterThan(identifier.length, 0u);
  // The file was copied, never moved: the app's own file is still there.
  XCTAssertTrue([NSFileManager.defaultManager fileExistsAtPath:picture.path]);
  if ([PHPhotoLibrary authorizationStatusForAccessLevel:PHAccessLevelReadWrite] == PHAuthorizationStatusAuthorized) {
    PHAsset *asset = [PHAsset fetchAssetsWithLocalIdentifiers:@[ identifier ] options:nil].firstObject;
    XCTAssertNotNil(asset);
    XCTAssertEqual(asset.pixelWidth, 64u);
    XCTAssertEqual(asset.pixelHeight, 48u);
  }
  [module invalidate];
}

@end
