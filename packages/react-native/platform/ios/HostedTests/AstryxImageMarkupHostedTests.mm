// Copyright (c) Meta Platforms, Inc. and affiliates.

// The image markup flow in a real window (AstryxImageMarkupPresenter.swift through AstryxImageMarkupPresenting.h, as
// AstryxImageMarkup.mm drives it): a fixture PNG and JPEG open full screen, a programmatic pen stroke goes on the canvas,
// Save writes a new file in the SAME format at the image's own pixel size with ink pixels on the stroke; × with strokes
// shows the discard confirmation (Keep marking up keeps the flow; Discard answers `cancelled`); × with none closes at
// once; a GIF answers `unsupported-format` and a missing file `unreadable` before anything shows. Hosted (presenting and
// PencilKit need an app window). Simulator evidence only.
#import <ImageIO/ImageIO.h>
#import <UIKit/UIKit.h>
#import <XCTest/XCTest.h>

#import "AstryxImageMarkupPresenting.h"

@interface AstryxImageMarkupHostedTests : XCTestCase
@end

@implementation AstryxImageMarkupHostedTests {
  UIWindow *_window;
  UIViewController *_root;
  NSURL *_folder;
  id<AstryxImageMarkupPresenting> _presenter;
}

- (void)setUp
{
  [super setUp];
  UIWindowScene *scene = nil;
  for (UIScene *candidate in UIApplication.sharedApplication.connectedScenes) {
    if ([candidate isKindOfClass:UIWindowScene.class]) scene = (UIWindowScene *)candidate;
  }
  _window = scene != nil ? [[UIWindow alloc] initWithWindowScene:scene] : [[UIWindow alloc] initWithFrame:UIScreen.mainScreen.bounds];
  _root = [UIViewController new];
  _root.view.backgroundColor = UIColor.systemBackgroundColor;
  _window.rootViewController = _root;
  [_window makeKeyAndVisible];
  [self spin:0.3];
  _folder = [NSURL fileURLWithPath:[NSTemporaryDirectory() stringByAppendingPathComponent:[NSString stringWithFormat:@"astryx-markup-tests-%@", NSUUID.UUID.UUIDString]] isDirectory:YES];
  [NSFileManager.defaultManager createDirectoryAtURL:_folder withIntermediateDirectories:YES attributes:nil error:nil];
  Class cls = AstryxImageMarkupPresenterClass();
  XCTAssertNotNil(cls, @"the Swift presenter is linked");
  _presenter = [(Class)cls new];
}

- (void)tearDown
{
  [_presenter dismissWithoutSaving];
  [_root dismissViewControllerAnimated:NO completion:nil];
  [self spin:0.3];
  _window.hidden = YES;
  _window = nil;
  [NSFileManager.defaultManager removeItemAtURL:_folder error:nil];
  [super tearDown];
}

- (void)spin:(NSTimeInterval)seconds
{
  [NSRunLoop.mainRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:seconds]];
}

/** Spins until `condition` holds or `seconds` pass; answers whether it held. */
- (BOOL)waitFor:(BOOL (^)(void))condition seconds:(NSTimeInterval)seconds
{
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:seconds];
  while (!condition() && deadline.timeIntervalSinceNow > 0) [self spin:0.05];
  return condition();
}

/** A plain white fixture of `size` pixels (a blue band at the top so the image is not uniform), written as `type`. */
- (NSURL *)fixtureNamed:(NSString *)name size:(CGSize)size type:(CFStringRef)type
{
  UIGraphicsImageRendererFormat *format = [UIGraphicsImageRendererFormat preferredFormat];
  format.scale = 1;
  format.opaque = YES;
  UIImage *image = [[[UIGraphicsImageRenderer alloc] initWithSize:size format:format] imageWithActions:^(UIGraphicsImageRendererContext *context) {
    [UIColor.whiteColor setFill];
    [context fillRect:CGRectMake(0, 0, size.width, size.height)];
    [UIColor.blueColor setFill];
    [context fillRect:CGRectMake(0, 0, size.width, size.height / 10)];
  }];
  NSURL *url = [_folder URLByAppendingPathComponent:name];
  CGImageDestinationRef destination = CGImageDestinationCreateWithURL((__bridge CFURLRef)url, type, 1, NULL);
  CGImageDestinationAddImage(destination, image.CGImage, NULL);
  XCTAssertTrue(CGImageDestinationFinalize(destination));
  CFRelease(destination);
  return url;
}

/** A fixture drawn by `draw` at `size` pixels (opaque or not), written as `type` with `properties` (EXIF orientation). */
- (NSURL *)fixtureNamed:(NSString *)name size:(CGSize)size opaque:(BOOL)opaque type:(CFStringRef)type properties:(NSDictionary *)properties draw:(void (^)(CGSize size))draw
{
  UIGraphicsImageRendererFormat *format = [UIGraphicsImageRendererFormat preferredFormat];
  format.scale = 1;
  format.opaque = opaque;
  UIImage *image = [[[UIGraphicsImageRenderer alloc] initWithSize:size format:format] imageWithActions:^(UIGraphicsImageRendererContext *context) {
    draw(size);
  }];
  NSURL *url = [_folder URLByAppendingPathComponent:name];
  CGImageDestinationRef destination = CGImageDestinationCreateWithURL((__bridge CFURLRef)url, type, 1, NULL);
  CGImageDestinationAddImage(destination, image.CGImage, (__bridge CFDictionaryRef)properties);
  XCTAssertTrue(CGImageDestinationFinalize(destination));
  CFRelease(destination);
  return url;
}

/** Opens `url`, draws one horizontal stroke at height `y` (unit), saves; answers the result once the flow closed. */
- (NSDictionary *)saveStrokeAt:(CGFloat)y on:(NSURL *)url
{
  NSMutableArray<NSDictionary *> *results = [self open:url];
  XCTAssertTrue([self waitFor:^BOOL { return self->_root.presentedViewController != nil; } seconds:5], @"the flow is up");
  [self spin:0.6];
  XCTAssertTrue([_presenter drawStrokeFrom:CGPointMake(0.1, y) to:CGPointMake(0.9, y)]);
  [_presenter pressSave];
  XCTAssertTrue([self waitFor:^BOOL { return results.count == 1; } seconds:20], @"Save settles");
  XCTAssertTrue([self waitFor:^BOOL { return self->_root.presentedViewController == nil; } seconds:5]);
  return results.firstObject;
}

/** Attaches a frame of the window (the flow as shown) to the test result, kept, named `name` (simulator frames evidence). */
- (void)attachFrame:(NSString *)name
{
  UIWindow *window = _root.presentedViewController.view.window ?: _window;
  UIGraphicsImageRenderer *renderer = [[UIGraphicsImageRenderer alloc] initWithBounds:window.bounds];
  UIImage *frame = [renderer imageWithActions:^(UIGraphicsImageRendererContext *context) {
    [window drawViewHierarchyInRect:window.bounds afterScreenUpdates:YES];
  }];
  XCTAttachment *attachment = [XCTAttachment attachmentWithImage:frame];
  attachment.name = name;
  attachment.lifetime = XCTAttachmentLifetimeKeepAlways;
  [self addAttachment:attachment];
}

- (AstryxImageMarkupWriter)writer
{
  NSURL *folder = _folder;
  return ^NSURL *(NSData *bytes, NSString *fileExtension) {
    NSURL *url = [folder URLByAppendingPathComponent:[NSString stringWithFormat:@"markup-%@.%@", NSUUID.UUID.UUIDString, fileExtension]];
    return [bytes writeToURL:url atomically:YES] ? url : nil;
  };
}

/** Opens the flow on `url`; the completion's result lands in the returned box when it runs. */
- (NSMutableArray<NSDictionary *> *)open:(NSURL *)url
{
  NSMutableArray<NSDictionary *> *results = [NSMutableArray array];
  [_presenter presentWithFileURL:url
                            from:_root
                           write:[self writer]
                      completion:^(NSDictionary<NSString *, id> *result) {
                        [results addObject:result];
                      }];
  return results;
}

/** The RGBA of pixel (x, y) of the image file at `url` (8-bit sRGB), and its pixel size. */
- (void)readPixelOf:(NSURL *)url x:(size_t)x y:(size_t)y rgba:(uint8_t[4])rgba size:(CGSize *)size type:(NSString **)type
{
  CGImageSourceRef source = CGImageSourceCreateWithURL((__bridge CFURLRef)url, NULL);
  XCTAssertTrue(source != NULL);
  if (source == NULL) return;
  *type = (__bridge NSString *)CGImageSourceGetType(source);
  CGImageRef image = CGImageSourceCreateImageAtIndex(source, 0, NULL);
  size_t width = CGImageGetWidth(image), height = CGImageGetHeight(image);
  *size = CGSizeMake(width, height);
  uint8_t *pixels = (uint8_t *)calloc(width * height * 4, 1);
  CGColorSpaceRef space = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  CGContextRef context = CGBitmapContextCreate(pixels, width, height, 8, width * 4, space, (CGBitmapInfo)kCGImageAlphaPremultipliedLast);
  CGContextDrawImage(context, CGRectMake(0, 0, width, height), image);
  // Bitmap rows run top to bottom in memory.
  memcpy(rgba, pixels + (y * width + x) * 4, 4);
  CGContextRelease(context);
  CGColorSpaceRelease(space);
  CGImageRelease(image);
  CFRelease(source);
  free(pixels);
}

- (void)assertSaveKeepsFormatFor:(NSString *)name type:(CFStringRef)type size:(CGSize)size contentType:(NSString *)contentType extension:(NSString *)extension
{
  NSURL *fixture = [self fixtureNamed:name size:size type:type];
  NSMutableArray<NSDictionary *> *results = [self open:fixture];
  XCTAssertTrue([self waitFor:^BOOL { return self->_presenter.isPresenting && self->_root.presentedViewController != nil; } seconds:5], @"the flow is up");
  [self spin:0.6];
  XCTAssertEqual(_presenter.strokeCount, 0);
  XCTAssertFalse(_presenter.canSave, @"Save is off until something is drawn");
  XCTAssertEqual(_root.presentedViewController.modalPresentationStyle, UIModalPresentationFullScreen, @"presented full screen, as the reference's full-screen cover");
  XCTAssertTrue([_presenter drawStrokeFrom:CGPointMake(0.1, 0.5) to:CGPointMake(0.9, 0.5)]);
  XCTAssertEqual(_presenter.strokeCount, 1);
  XCTAssertTrue(_presenter.canSave);
  [self spin:0.3];
  [self attachFrame:[NSString stringWithFormat:@"markup-%@-stroke", extension]];
  [_presenter pressSave];
  XCTAssertTrue([self waitFor:^BOOL { return results.count == 1; } seconds:20], @"Save settles");
  XCTAssertTrue([self waitFor:^BOOL { return self->_root.presentedViewController == nil; } seconds:5], @"the flow closed");
  NSDictionary *result = results.firstObject;
  XCTAssertEqualObjects(result[@"status"], @"ok");
  XCTAssertEqualObjects(result[@"contentType"], contentType);
  XCTAssertEqualObjects(result[@"width"], @((NSInteger)size.width));
  XCTAssertEqualObjects(result[@"height"], @((NSInteger)size.height));
  NSURL *saved = [NSURL URLWithString:result[@"uri"]];
  XCTAssertTrue(saved.isFileURL);
  XCTAssertEqualObjects(saved.pathExtension, extension);
  XCTAssertTrue([NSFileManager.defaultManager fileExistsAtPath:saved.path], @"the new file exists");
  XCTAssertTrue([NSFileManager.defaultManager fileExistsAtPath:fixture.path], @"the source is left as it was");
  uint8_t ink[4] = {0};
  uint8_t paper[4] = {0};
  CGSize pixels = CGSizeZero;
  NSString *fileType = nil;
  [self readPixelOf:saved x:(size_t)(size.width / 2) y:(size_t)(size.height / 2) rgba:ink size:&pixels type:&fileType];
  XCTAssertEqualObjects(fileType, (__bridge NSString *)type, @"the new file is in the source's format");
  XCTAssertEqual(pixels.width, size.width, @"the image's own pixel width");
  XCTAssertEqual(pixels.height, size.height, @"the image's own pixel height");
  XCTAssertGreaterThan(ink[0], 150, @"red ink on the stroke (r %d g %d b %d)", ink[0], ink[1], ink[2]);
  XCTAssertLessThan(ink[1], 110, @"red ink on the stroke (r %d g %d b %d)", ink[0], ink[1], ink[2]);
  [self readPixelOf:saved x:(size_t)(size.width / 2) y:(size_t)(size.height * 0.8) rgba:paper size:&pixels type:&fileType];
  XCTAssertGreaterThan(paper[1], 230, @"the image itself away from the stroke (white)");
}

- (void)testPngSavesAsPngAtItsPixelSizeWithInk
{
  [self assertSaveKeepsFormatFor:@"fixture.png" type:CFSTR("public.png") size:CGSizeMake(1200, 800) contentType:@"image/png" extension:@"png"];
}

- (void)testJpegSavesAsJpegAtItsPixelSizeWithInk
{
  [self assertSaveKeepsFormatFor:@"fixture.jpg" type:CFSTR("public.jpeg") size:CGSizeMake(900, 1600) contentType:@"image/jpeg" extension:@"jpg"];
}

- (void)testCameraOrientedJpegComesOutUprightWithTheStrokeWhereDrawn
{
  // Stored 800 × 600 with a blue band along the stored top; EXIF orientation 6 shows it 600 × 800, the band on the right.
  NSURL *fixture = [self fixtureNamed:@"camera.jpg" size:CGSizeMake(800, 600) opaque:YES type:CFSTR("public.jpeg")
                           properties:@{(__bridge NSString *)kCGImagePropertyOrientation : @6}
                                 draw:^(CGSize size) {
                                   [UIColor.whiteColor setFill];
                                   UIRectFill(CGRectMake(0, 0, size.width, size.height));
                                   [UIColor.blueColor setFill];
                                   UIRectFill(CGRectMake(0, 0, size.width, 60));
                                 }];
  NSDictionary *result = [self saveStrokeAt:0.5 on:fixture];
  XCTAssertEqualObjects(result[@"status"], @"ok");
  XCTAssertEqualObjects(result[@"width"], @600, @"the shown (oriented) width");
  XCTAssertEqualObjects(result[@"height"], @800);
  NSURL *saved = [NSURL URLWithString:result[@"uri"]];
  uint8_t pixel[4] = {0};
  CGSize pixels = CGSizeZero;
  NSString *type = nil;
  [self readPixelOf:saved x:300 y:400 rgba:pixel size:&pixels type:&type];
  XCTAssertEqual(pixels.width, 600, @"upright pixels: no orientation tag left to apply");
  XCTAssertGreaterThan(pixel[0], 150, @"the stroke where it was drawn (r %d g %d b %d)", pixel[0], pixel[1], pixel[2]);
  XCTAssertLessThan(pixel[1], 110);
  [self readPixelOf:saved x:590 y:700 rgba:pixel size:&pixels type:&type];
  XCTAssertGreaterThan(pixel[2], 180, @"the band on the right, as shown (r %d g %d b %d)", pixel[0], pixel[1], pixel[2]);
  XCTAssertLessThan(pixel[0], 80);
}

- (void)testTransparentPngKeepsItsAlpha
{
  NSURL *fixture = [self fixtureNamed:@"clear.png" size:CGSizeMake(800, 800) opaque:NO type:CFSTR("public.png") properties:@{}
                                 draw:^(CGSize size) {
                                   [UIColor.whiteColor setFill];
                                   UIRectFill(CGRectMake(0, 0, size.width, size.height / 2));
                                 }];
  NSDictionary *result = [self saveStrokeAt:0.25 on:fixture];
  XCTAssertEqualObjects(result[@"contentType"], @"image/png");
  NSURL *saved = [NSURL URLWithString:result[@"uri"]];
  uint8_t pixel[4] = {0};
  CGSize pixels = CGSizeZero;
  NSString *type = nil;
  [self readPixelOf:saved x:400 y:640 rgba:pixel size:&pixels type:&type];
  XCTAssertEqual(pixel[3], 0, @"the transparent half stays transparent");
  [self readPixelOf:saved x:400 y:200 rgba:pixel size:&pixels type:&type];
  XCTAssertEqual(pixel[3], 255);
  XCTAssertGreaterThan(pixel[0], 150, @"ink on the stroke");
  XCTAssertLessThan(pixel[1], 110);
}

- (void)testCloseWithStrokesAsksFirst
{
  NSMutableArray<NSDictionary *> *results = [self open:[self fixtureNamed:@"ask.png" size:CGSizeMake(600, 400) type:CFSTR("public.png")]];
  XCTAssertTrue([self waitFor:^BOOL { return self->_root.presentedViewController != nil; } seconds:5]);
  [self spin:0.6];
  XCTAssertTrue([_presenter drawStrokeFrom:CGPointMake(0.2, 0.2) to:CGPointMake(0.8, 0.8)]);
  [_presenter pressClose];
  XCTAssertTrue([self waitFor:^BOOL { return self->_presenter.isConfirmingDiscard; } seconds:5], @"× with strokes shows the confirmation");
  [self spin:0.5];
  [self attachFrame:@"markup-discard-confirmation"];
  XCTAssertEqual(results.count, 0u);
  [_presenter answerDiscard:NO];
  XCTAssertTrue([self waitFor:^BOOL { return !self->_presenter.isConfirmingDiscard; } seconds:5]);
  XCTAssertTrue(_presenter.isPresenting, @"Keep marking up keeps the flow");
  XCTAssertEqual(_presenter.strokeCount, 1, @"and the strokes");
  [_presenter pressClose];
  XCTAssertTrue([self waitFor:^BOOL { return self->_presenter.isConfirmingDiscard; } seconds:5]);
  [_presenter answerDiscard:YES];
  XCTAssertTrue([self waitFor:^BOOL { return results.count == 1; } seconds:5]);
  XCTAssertEqualObjects(results.firstObject[@"status"], @"cancelled");
  XCTAssertTrue([self waitFor:^BOOL { return self->_root.presentedViewController == nil; } seconds:5], @"Discard closes the flow");
}

- (void)testCloseWithoutStrokesClosesAtOnce
{
  NSMutableArray<NSDictionary *> *results = [self open:[self fixtureNamed:@"plain.jpg" size:CGSizeMake(640, 480) type:CFSTR("public.jpeg")]];
  XCTAssertTrue([self waitFor:^BOOL { return self->_root.presentedViewController != nil; } seconds:5]);
  [self spin:0.6];
  [_presenter pressClose];
  XCTAssertFalse(_presenter.isConfirmingDiscard, @"no confirmation without strokes");
  XCTAssertTrue([self waitFor:^BOOL { return results.count == 1; } seconds:5]);
  XCTAssertEqualObjects(results.firstObject[@"status"], @"cancelled");
  XCTAssertTrue([self waitFor:^BOOL { return self->_root.presentedViewController == nil; } seconds:5]);
}

- (void)testOtherFormatsAndMissingFilesAreRefusedBeforeAnythingShows
{
  NSMutableArray<NSDictionary *> *gif = [self open:[self fixtureNamed:@"a.gif" size:CGSizeMake(10, 10) type:CFSTR("com.compuserve.gif")]];
  XCTAssertTrue([self waitFor:^BOOL { return gif.count == 1; } seconds:5], @"answered without presenting");
  XCTAssertEqualObjects(gif.firstObject[@"reason"], @"unsupported-format");
  NSMutableArray<NSDictionary *> *missing = [self open:[_folder URLByAppendingPathComponent:@"nothing.png"]];
  XCTAssertTrue([self waitFor:^BOOL { return missing.count == 1; } seconds:5]);
  XCTAssertEqualObjects(missing.firstObject[@"reason"], @"unreadable");
  XCTAssertNil(_root.presentedViewController);
  XCTAssertFalse(_presenter.isPresenting);
}

@end
