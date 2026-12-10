// Copyright (c) Meta Platforms, Inc. and affiliates.

// The photos capability on a simulator's real photo library (ios/photos/): the test seeds the library with three known
// pictures (solid red, green and blue, each its own size, dated after anything else in the library so they list first),
// then checks
//   - listAssets: the seeded ids newest first, with their sizes and dates, paged by the cursor (a page of 2 then the next);
//   - albums: an album of two of them is listed with its title, kind and count and pages alone; asset info names the file;
//   - a Preview project's runtime gets `not-allowed`;
//   - the thumbnail view: mounted in a window with a seeded id, it draws that picture (its pixels are the seeded colour)
//     and reports onThumbnailLoad;
//   - exportAssets: a JPEG bounded by maxPixels and the original, both files in the runtime's AstryxFiles cache, an unknown
//     id failing `missing` without failing the rest; cancelExport answering `not-found` for an id with nothing running.
// Hosted (PhotoKit needs an app process). The host app must already have full photo access: on a fresh simulator grant
// it first (`xcrun simctl privacy <udid> grant photos <the host app's bundle id>`); without it the test is skipped, never
// passed. Seeded pictures stay in the simulator's library (deleting asks the person). Simulator evidence only.
#import <XCTest/XCTest.h>
#import <React/RCTBridgeModule.h>

#import <ImageIO/ImageIO.h>
#import <Photos/Photos.h>
#import <UIKit/UIKit.h>

#import <AstryxPlatform/AstryxStorageNamespace.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#include <react/renderer/core/LayoutMetrics.h>

#import "../../AstryxPhotoLibrary.h"
#import "../../AstryxPhotoThumbnailView.h"

using namespace facebook::react;

@interface AstryxPhotoLibraryHostedTests : XCTestCase
@end

@implementation AstryxPhotoLibraryHostedTests {
  NSArray<NSString *> *_seeded; // newest first: blue, green, red
  UIWindow *_window;
}

/** A solid picture of `color` at `size` pixels. */
static UIImage *AstryxSolidImage(UIColor *color, CGSize size)
{
  UIGraphicsImageRendererFormat *format = [UIGraphicsImageRendererFormat defaultFormat];
  format.scale = 1;
  UIGraphicsImageRenderer *renderer = [[UIGraphicsImageRenderer alloc] initWithSize:size format:format];
  return [renderer imageWithActions:^(UIGraphicsImageRendererContext *context) {
    [color setFill];
    UIRectFill(CGRectMake(0, 0, size.width, size.height));
  }];
}

- (void)spin:(NSTimeInterval)seconds
{
  [NSRunLoop.mainRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:seconds]];
}

/** Waits on the main run loop until `done()` or `timeout`; answers whether it finished. */
- (BOOL)waitFor:(BOOL (^)(void))done timeout:(NSTimeInterval)timeout
{
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:timeout];
  while (!done() && deadline.timeIntervalSinceNow > 0) [self spin:0.05];
  return done();
}

- (void)setUp
{
  [super setUp];
  PHAuthorizationStatus status = [PHPhotoLibrary authorizationStatusForAccessLevel:PHAccessLevelReadWrite];
  if (status == PHAuthorizationStatusNotDetermined) {
    // A simulator grant (simctl privacy) can stay unread by PhotoKit until the app first asks: asking then answers from
    // the grant without a prompt. Without a grant a prompt would wait for a tap: bounded, then skipped.
    __block PHAuthorizationStatus answered = PHAuthorizationStatusNotDetermined;
    __block BOOL done = NO;
    [PHPhotoLibrary requestAuthorizationForAccessLevel:PHAccessLevelReadWrite
                                               handler:^(PHAuthorizationStatus next) {
                                                 answered = next;
                                                 done = YES;
                                               }];
    [self waitFor:^BOOL {
      return done;
    } timeout:15];
    status = done ? answered : [PHPhotoLibrary authorizationStatusForAccessLevel:PHAccessLevelReadWrite];
  }
  if (status != PHAuthorizationStatusAuthorized) {
    XCTSkip(@"The host app has no full photo access (PHAuthorizationStatus %ld): grant it with `xcrun simctl privacy <udid> grant photos <host bundle id>` and run again", (long)status);
  }
  // Dated after anything a person could have taken, later each run: the seeded three are the newest in the library.
  // A thousand seconds per second of wall time: each run's three (0, 60, 120 s apart) sort above every earlier run's.
  NSDate *base = [NSDate dateWithTimeIntervalSince1970:4102444800 + fmod(NSDate.date.timeIntervalSince1970, 1e6) * 1000];
  NSArray *specs = @[
    @[ UIColor.redColor, [NSValue valueWithCGSize:CGSizeMake(300, 200)], @0 ],
    @[ UIColor.greenColor, [NSValue valueWithCGSize:CGSizeMake(200, 300)], @60 ],
    @[ UIColor.blueColor, [NSValue valueWithCGSize:CGSizeMake(400, 400)], @120 ],
  ];
  NSMutableArray<NSString *> *ids = [NSMutableArray array];
  for (NSArray *spec in specs) {
    __block NSString *identifier = nil;
    NSError *error = nil;
    BOOL ok = [PHPhotoLibrary.sharedPhotoLibrary performChangesAndWait:^{
      PHAssetChangeRequest *request = [PHAssetChangeRequest creationRequestForAssetFromImage:AstryxSolidImage(spec[0], [spec[1] CGSizeValue])];
      request.creationDate = [base dateByAddingTimeInterval:[spec[2] doubleValue]];
      identifier = request.placeholderForCreatedAsset.localIdentifier;
    } error:&error];
    XCTAssertTrue(ok, @"seeding failed: %@", error);
    if (identifier != nil) [ids insertObject:identifier atIndex:0];
  }
  _seeded = ids;
}

- (void)tearDown
{
  _window.hidden = YES;
  _window = nil;
  [super tearDown];
}

- (AstryxPhotoLibrary *)moduleInNamespace:(NSString *)ns
{
  AstryxPhotoLibrary *module = [AstryxPhotoLibrary new];
  AstryxSetStorageNamespaceForModule(module, ns);
  return module;
}

- (NSDictionary *)list:(AstryxPhotoLibrary *)module cursor:(NSString *)cursor pageSize:(NSInteger)pageSize
{
  __block NSDictionary *answer = nil;
  JS::NativeAstryxPhotoLibrary::PhotoListRequest request(@{@"cursor" : cursor, @"pageSize" : @(pageSize), @"mediaTypes" : @[ @"image" ]});
  [module listAssets:request
             resolve:^(id result) {
               answer = result;
             }
              reject:^(NSString *code, NSString *message, NSError *error) {
                XCTFail(@"rejected: %@", message);
              }];
  XCTAssertTrue([self waitFor:^BOOL {
    return answer != nil;
  } timeout:20]);
  return answer;
}

/** Lets the library-change notifications of the seeding reach the module (they arrive after performChanges returns). */
- (void)settle:(AstryxPhotoLibrary *)module
{
  [module getAccess:^(id result) {
  }
             reject:^(NSString *code, NSString *message, NSError *error){
             }];
  [self spin:2.5];
}

- (void)testListsTheSeededPicturesNewestFirstPagedByTheCursor
{
  AstryxPhotoLibrary *module = [self moduleInNamespace:@"app"];
  [self settle:module];
  NSDictionary *first = [self list:module cursor:@"" pageSize:2];
  XCTAssertEqualObjects(first[@"status"], @"ok");
  NSArray *assets = first[@"assets"];
  XCTAssertEqual(assets.count, 2u);
  XCTAssertEqualObjects([assets valueForKey:@"id"], (@[ _seeded[0], _seeded[1] ]));
  XCTAssertEqualObjects(assets[0][@"mediaType"], @"image");
  XCTAssertEqualObjects(assets[0][@"width"], @400);
  XCTAssertEqualObjects(assets[0][@"height"], @400);
  XCTAssertEqualObjects(assets[1][@"width"], @200);
  XCTAssertEqualObjects(assets[1][@"height"], @300);
  XCTAssertGreaterThan([assets[0][@"creationDate"] doubleValue], [assets[1][@"creationDate"] doubleValue]);
  XCTAssertEqualObjects(assets[0][@"duration"], @0);
  XCTAssertTrue([first[@"nextCursor"] length] > 0);
  NSDictionary *second = [self list:module cursor:first[@"nextCursor"] pageSize:2];
  XCTAssertEqualObjects(second[@"status"], @"ok");
  XCTAssertEqualObjects([second[@"assets"] firstObject][@"id"], _seeded[2]);
  NSDictionary *bad = [self list:module cursor:@"bogus" pageSize:2];
  XCTAssertEqualObjects(bad[@"reason"], @"invalid-option");
  // A photo added after the first page: its cursor is a position in the old list, so it answers stale-cursor.
  NSError *error = nil;
  XCTAssertTrue([PHPhotoLibrary.sharedPhotoLibrary performChangesAndWait:^{
    [PHAssetChangeRequest creationRequestForAssetFromImage:AstryxSolidImage(UIColor.grayColor, CGSizeMake(50, 50))];
  } error:&error], @"%@", error);
  [self spin:2.5];
  NSDictionary *stale = [self list:module cursor:first[@"nextCursor"] pageSize:2];
  XCTAssertEqualObjects(stale[@"reason"], @"stale-cursor");
  [module invalidate];
}

/** One promise answer of a module method (resolve only; a reject fails the test). */
- (NSDictionary *)await:(void (^)(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject))call
{
  __block NSDictionary *answer = nil;
  call(
      ^(id result) {
        answer = result;
      },
      ^(NSString *code, NSString *message, NSError *error) {
        XCTFail(@"rejected: %@", message);
      });
  XCTAssertTrue([self waitFor:^BOOL {
    return answer != nil;
  } timeout:20]);
  return answer;
}

- (void)testAnAlbumOfTheSeededPicturesListsAndPagesThemAndAssetInfoNamesTheFile
{
  AstryxPhotoLibrary *module = [self moduleInNamespace:@"app"];
  [self settle:module];
  // An album the test makes, holding two of the seeded three.
  NSString *title = [NSString stringWithFormat:@"Astryx album %u", arc4random()];
  __block NSString *albumId = nil;
  NSError *error = nil;
  NSArray<NSString *> *members = @[ _seeded[0], _seeded[2] ];
  BOOL made = [PHPhotoLibrary.sharedPhotoLibrary performChangesAndWait:^{
    PHAssetCollectionChangeRequest *request = [PHAssetCollectionChangeRequest creationRequestForAssetCollectionWithTitle:title];
    [request addAssets:[PHAsset fetchAssetsWithLocalIdentifiers:members options:nil]];
    albumId = request.placeholderForCreatedAssetCollection.localIdentifier;
  }
                                                                 error:&error];
  XCTAssertTrue(made, @"%@", error);
  [self spin:2.5];
  NSDictionary *albums = [self await:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxPhotoLibrary::PhotoAlbumRequest request(@{@"mediaTypes" : @[ @"image" ]});
    [module listAlbums:request resolve:resolve reject:reject];
  }];
  XCTAssertEqualObjects(albums[@"status"], @"ok");
  NSDictionary *mine = nil;
  for (NSDictionary *album in albums[@"albums"]) {
    if ([album[@"id"] isEqualToString:albumId]) mine = album;
    XCTAssertGreaterThan([album[@"count"] integerValue], 0);
  }
  XCTAssertNotNil(mine, @"the made album is listed");
  XCTAssertEqualObjects(mine[@"title"], title);
  XCTAssertEqualObjects(mine[@"kind"], @"user");
  XCTAssertEqualObjects(mine[@"count"], @2);
  NSDictionary *page = [self await:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxPhotoLibrary::PhotoListRequest request(@{@"cursor" : @"", @"pageSize" : @1, @"mediaTypes" : @[ @"image" ], @"albumId" : albumId});
    [module listAssets:request resolve:resolve reject:reject];
  }];
  XCTAssertEqualObjects([page[@"assets"] valueForKey:@"id"], (@[ _seeded[0] ]));
  NSDictionary *next = [self await:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxPhotoLibrary::PhotoListRequest request(@{@"cursor" : page[@"nextCursor"], @"pageSize" : @1, @"mediaTypes" : @[ @"image" ], @"albumId" : albumId});
    [module listAssets:request resolve:resolve reject:reject];
  }];
  XCTAssertEqualObjects([next[@"assets"] valueForKey:@"id"], (@[ _seeded[2] ]));
  XCTAssertEqualObjects(next[@"nextCursor"], @"");
  NSDictionary *missing = [self await:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxPhotoLibrary::PhotoListRequest request(@{@"cursor" : @"", @"pageSize" : @1, @"mediaTypes" : @[], @"albumId" : @"no-such-album/L0/040"});
    [module listAssets:request resolve:resolve reject:reject];
  }];
  XCTAssertEqualObjects(missing[@"reason"], @"not-found");
  NSDictionary *info = [self await:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxPhotoLibrary::PhotoAssetInfoRequest request(@{@"id" : self->_seeded[1]});
    [module getAssetInfo:request resolve:resolve reject:reject];
  }];
  XCTAssertEqualObjects(info[@"status"], @"ok");
  XCTAssertTrue([info[@"name"] length] > 0);
  XCTAssertTrue([info[@"mimeType"] hasPrefix:@"image/"]);
  XCTAssertEqualObjects(info[@"size"], @(-1));
  NSDictionary *unknown = [self await:^(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    JS::NativeAstryxPhotoLibrary::PhotoAssetInfoRequest request(@{@"id" : @"no-such-asset/L0/001"});
    [module getAssetInfo:request resolve:resolve reject:reject];
  }];
  XCTAssertEqualObjects(unknown[@"reason"], @"not-found");
  [PHPhotoLibrary.sharedPhotoLibrary performChangesAndWait:^{
    [PHAssetCollectionChangeRequest deleteAssetCollections:[PHAssetCollection fetchAssetCollectionsWithLocalIdentifiers:@[ albumId ] options:nil]];
  } error:nil];
  [module invalidate];
}

- (void)testAPreviewProjectIsNotAllowed
{
  AstryxPhotoLibrary *module = [self moduleInNamespace:@"preview-project-test"];
  NSDictionary *answer = [self list:module cursor:@"" pageSize:2];
  XCTAssertEqualObjects(answer[@"status"], @"error");
  XCTAssertEqualObjects(answer[@"reason"], @"not-allowed");
  __block NSDictionary *access = nil;
  [module getAccess:^(id result) {
    access = result;
  }
             reject:^(NSString *code, NSString *message, NSError *error){
             }];
  XCTAssertEqualObjects(access[@"reason"], @"not-allowed");
  [module invalidate];
}

/** As Fabric lays a view out: its frame and its content frame (RCTViewComponentView sizes its content view from them). */
static void AstryxLayOut(UIView *view, CGRect frame)
{
  LayoutMetrics metrics;
  metrics.frame = facebook::react::Rect{facebook::react::Point{(Float)frame.origin.x, (Float)frame.origin.y}, facebook::react::Size{(Float)frame.size.width, (Float)frame.size.height}};
  metrics.displayType = DisplayType::Flex;
  metrics.pointScaleFactor = (Float)UIScreen.mainScreen.scale;
  [(id)view updateLayoutMetrics:metrics oldLayoutMetrics:EmptyLayoutMetrics];
}

/** The RGBA at the centre of `image`. */
static NSArray<NSNumber *> *AstryxCentrePixel(UIImage *image)
{
  CGImageRef cg = image.CGImage;
  size_t width = CGImageGetWidth(cg);
  size_t height = CGImageGetHeight(cg);
  uint8_t pixel[4] = {0, 0, 0, 0};
  CGColorSpaceRef space = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  CGContextRef context = CGBitmapContextCreate(pixel, 1, 1, 8, 4, space, (CGBitmapInfo)kCGImageAlphaPremultipliedLast | kCGBitmapByteOrder32Big);
  CGColorSpaceRelease(space);
  CGContextDrawImage(context, CGRectMake(-(CGFloat)(width / 2), -(CGFloat)(height / 2), width, height), cg);
  CGContextRelease(context);
  return @[ @(pixel[0]), @(pixel[1]), @(pixel[2]), @(pixel[3]) ];
}

- (void)testTheThumbnailViewDrawsTheSeededPicture
{
  UIWindowScene *scene = nil;
  for (UIScene *candidate in UIApplication.sharedApplication.connectedScenes) {
    if ([candidate isKindOfClass:UIWindowScene.class]) scene = (UIWindowScene *)candidate;
  }
  _window = scene != nil ? [[UIWindow alloc] initWithWindowScene:scene] : [[UIWindow alloc] initWithFrame:UIScreen.mainScreen.bounds];
  _window.rootViewController = [UIViewController new];
  [_window makeKeyAndVisible];
  AstryxPhotoThumbnailView *view = [[AstryxPhotoThumbnailView alloc] initWithFrame:CGRectMake(20, 120, 120, 120)];
  auto props = std::make_shared<AstryxPhotoThumbnailViewProps>();
  props->assetId = std::string(_seeded[1].UTF8String); // green
  static const auto defaults = std::make_shared<const AstryxPhotoThumbnailViewProps>();
  [view updateProps:props oldProps:defaults];
  [_window.rootViewController.view addSubview:view];
  AstryxLayOut(view, CGRectMake(20, 120, 120, 120));
  [view layoutIfNeeded];
  UIImageView *imageView = (UIImageView *)view.contentView;
  XCTAssertTrue([imageView isKindOfClass:UIImageView.class]);
  XCTAssertTrue([self waitFor:^BOOL {
    return imageView.image != nil;
  } timeout:20], @"the thumbnail never drew");
  NSArray<NSNumber *> *rgba = AstryxCentrePixel(imageView.image);
  XCTAssertLessThan(rgba[0].intValue, 60);
  XCTAssertGreaterThan(rgba[1].intValue, 180);
  XCTAssertLessThan(rgba[2].intValue, 60);
  // The picture is decoded for the cell, not at the photo's full size: at most the cell's pixels on its longest side.
  CGFloat scale = _window.screen.scale;
  XCTAssertLessThanOrEqual(MAX(CGImageGetWidth(imageView.image.CGImage), CGImageGetHeight(imageView.image.CGImage)), (size_t)ceil(120 * scale * 1.5));
  // A row of the three seeded pictures as a grid draws them (cover), kept as the run's evidence frame.
  NSMutableArray<AstryxPhotoThumbnailView *> *cells = [NSMutableArray array];
  for (NSUInteger i = 0; i < _seeded.count; i++) {
    AstryxPhotoThumbnailView *cell = [[AstryxPhotoThumbnailView alloc] initWithFrame:CGRectMake(20 + 122 * (CGFloat)i, 260, 120, 120)];
    auto cellProps = std::make_shared<AstryxPhotoThumbnailViewProps>();
    cellProps->assetId = std::string(_seeded[i].UTF8String);
    [cell updateProps:cellProps oldProps:defaults];
    [_window.rootViewController.view addSubview:cell];
    AstryxLayOut(cell, CGRectMake(20 + 122 * (CGFloat)i, 260, 120, 120));
    [cell layoutIfNeeded];
    [cells addObject:cell];
  }
  XCTAssertTrue([self waitFor:^BOOL {
    for (AstryxPhotoThumbnailView *cell in cells) {
      if (((UIImageView *)cell.contentView).image == nil) return NO;
    }
    return YES;
  } timeout:20], @"a grid cell never drew");
  // The pictures the cells hold, drawn at their cells' frames (a window snapshot of the headless simulator comes back
  // empty for PhotoKit's IOSurface-backed images): what each cell shows, cover-cropped as the cell crops it.
  UIGraphicsImageRenderer *renderer = [[UIGraphicsImageRenderer alloc] initWithSize:CGSizeMake(20 + 122 * cells.count, 400)];
  UIImage *frame = [renderer imageWithActions:^(UIGraphicsImageRendererContext *context) {
    [UIColor.whiteColor setFill];
    UIRectFill(CGRectMake(0, 0, 20 + 122 * cells.count, 400));
    for (AstryxPhotoThumbnailView *cell in cells) {
      UIImage *picture = ((UIImageView *)cell.contentView).image;
      CGRect slot = CGRectMake(cell.frame.origin.x, cell.frame.origin.y - 120, cell.frame.size.width, cell.frame.size.height);
      CGFloat fill = MAX(slot.size.width / picture.size.width, slot.size.height / picture.size.height);
      CGSize drawn = CGSizeMake(picture.size.width * fill, picture.size.height * fill);
      CGContextSaveGState(context.CGContext);
      UIRectClip(slot);
      [picture drawInRect:CGRectMake(CGRectGetMidX(slot) - drawn.width / 2, CGRectGetMidY(slot) - drawn.height / 2, drawn.width, drawn.height)];
      CGContextRestoreGState(context.CGContext);
    }
  }];
  XCTAttachment *attachment = [XCTAttachment attachmentWithImage:frame];
  attachment.name = @"photo-thumbnails";
  attachment.lifetime = XCTAttachmentLifetimeKeepAlways;
  [self addAttachment:attachment];
  for (AstryxPhotoThumbnailView *cell in cells) [cell removeFromSuperview];
  [view removeFromSuperview];
}

- (NSDictionary *)export:(AstryxPhotoLibrary *)module ids:(NSArray<NSString *> *)ids format:(NSString *)format maxPixels:(NSInteger)maxPixels
{
  __block NSDictionary *answer = nil;
  JS::NativeAstryxPhotoLibrary::PhotoExportRequest request(@{
    @"requestId" : NSUUID.UUID.UUIDString,
    @"ids" : ids,
    @"format" : format,
    @"maxPixels" : @(maxPixels),
    @"quality" : @0.8,
    @"allowNetwork" : @YES,
  });
  [module exportAssets:request
               resolve:^(id result) {
                 answer = result;
               }
                reject:^(NSString *code, NSString *message, NSError *error) {
                  XCTFail(@"rejected: %@", message);
                }];
  XCTAssertTrue([self waitFor:^BOOL {
    return answer != nil;
  } timeout:60]);
  return answer;
}

- (void)testExportWritesFilesAndAnUnknownIdFailsAlone
{
  AstryxPhotoLibrary *module = [self moduleInNamespace:@"app"];
  NSDictionary *answer = [self export:module ids:@[ _seeded[0], @"no-such-asset/L0/001", _seeded[2] ] format:@"jpeg" maxPixels:100];
  XCTAssertEqualObjects(answer[@"status"], @"ok");
  NSArray *files = answer[@"files"];
  XCTAssertEqual(files.count, 2u);
  XCTAssertEqualObjects([files valueForKey:@"id"], (@[ _seeded[0], _seeded[2] ]));
  for (NSDictionary *file in files) {
    NSURL *url = [NSURL URLWithString:file[@"uri"]];
    XCTAssertTrue([NSFileManager.defaultManager fileExistsAtPath:url.path], @"no file at %@", url.path);
    XCTAssertEqualObjects(file[@"mimeType"], @"image/jpeg");
    XCTAssertTrue([file[@"name"] hasPrefix:@"photo-"] && [file[@"name"] hasSuffix:@".jpg"]);
    XCTAssertLessThanOrEqual(MAX([file[@"width"] integerValue], [file[@"height"] integerValue]), 100);
    XCTAssertGreaterThan([file[@"size"] integerValue], 0);
    CGImageSourceRef source = CGImageSourceCreateWithURL((__bridge CFURLRef)url, NULL);
    XCTAssertTrue(source != NULL);
    if (source != NULL) {
      XCTAssertEqualObjects((__bridge NSString *)CGImageSourceGetType(source), @"public.jpeg");
      CFRelease(source);
    }
  }
  XCTAssertEqualObjects(files[0][@"width"], @100); // 400 × 400 bounded at 100
  XCTAssertEqualObjects(files[1][@"width"], @100); // 300 × 200 bounded at 100, aspect kept
  XCTAssertTrue([files[1][@"height"] integerValue] == 66 || [files[1][@"height"] integerValue] == 67);
  NSArray *failures = answer[@"failures"];
  XCTAssertEqual(failures.count, 1u);
  XCTAssertEqualObjects(failures[0][@"reason"], @"missing");

  NSDictionary *original = [self export:module ids:@[ _seeded[1] ] format:@"original" maxPixels:0];
  XCTAssertEqualObjects(original[@"status"], @"ok");
  NSDictionary *file = [original[@"files"] firstObject];
  XCTAssertTrue([NSFileManager.defaultManager fileExistsAtPath:[NSURL URLWithString:file[@"uri"]].path]);
  XCTAssertEqualObjects(file[@"width"], @200);
  XCTAssertEqualObjects(file[@"height"], @300);

  __block NSDictionary *cancel = nil;
  JS::NativeAstryxPhotoLibrary::PhotoCancelExportRequest cancelRequest(@{@"requestId" : @"nothing-running"});
  [module cancelExport:cancelRequest
               resolve:^(id result) {
                 cancel = result;
               }
                reject:^(NSString *code, NSString *message, NSError *error){
                }];
  XCTAssertEqualObjects(cancel[@"reason"], @"not-found");
  [module invalidate];
}

@end
