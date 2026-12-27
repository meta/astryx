// Copyright (c) Meta Platforms, Inc. and affiliates.

// The image view's pipeline (ios/images/AstryxImagePipeline.h): CSS object-fit / object-position frames, the decode size
// a view needs, data: and file loads decoded at that size, the memory cache serving a smaller view and refusing a
// larger one, the cache policy, and the clears. The Android twin of the pure parts is
// android/src/test/java/org/astryx/platform/images/AstryxImageLayoutTest.kt.
#import <XCTest/XCTest.h>

#import "AstryxImagePipeline.h"

@interface AstryxImagePipelineTests : XCTestCase
@end

@implementation AstryxImagePipelineTests

/** A `width` × `height` PNG as a data: URL (unique per call: `salt` changes one pixel). */
- (NSURL *)pngURLWidth:(CGFloat)width height:(CGFloat)height salt:(NSUInteger)salt
{
  UIGraphicsImageRendererFormat *format = [UIGraphicsImageRendererFormat preferredFormat];
  format.scale = 1;
  UIImage *image = [[[UIGraphicsImageRenderer alloc] initWithSize:CGSizeMake(width, height) format:format] imageWithActions:^(UIGraphicsImageRendererContext *context) {
    [UIColor.systemTealColor setFill];
    UIRectFill(CGRectMake(0, 0, width, height));
    [[UIColor colorWithWhite:(CGFloat)(salt % 255) / 255 alpha:1] setFill];
    UIRectFill(CGRectMake(0, 0, 1, 1));
  }];
  NSString *base64 = [UIImagePNGRepresentation(image) base64EncodedStringWithOptions:0];
  return [NSURL URLWithString:[@"data:image/png;base64," stringByAppendingString:base64]];
}

- (AstryxImageResult *)load:(NSURL *)url pixelSize:(CGSize)size caches:(AstryxImageCaches)caches reason:(NSString **)reason
{
  XCTestExpectation *done = [self expectationWithDescription:@"load"];
  __block AstryxImageResult *answer = nil;
  __block NSString *failure = nil;
  [AstryxImagePipeline.shared loadURL:url pixelSize:size fit:AstryxImageDecodeFitCover caches:caches priority:0.5 animated:YES completion:^(AstryxImageResult *result, NSString *why, NSString *message) {
    answer = result;
    failure = why;
    [done fulfill];
  }];
  [self waitForExpectations:@[ done ] timeout:10];
  if (reason != NULL) *reason = failure;
  return answer;
}

- (void)testFramesFollowObjectFitAndPosition
{
  CGSize natural = CGSizeMake(200, 100);
  CGRect bounds = CGRectMake(0, 0, 100, 100);
  XCTAssertTrue(CGRectEqualToRect(AstryxImageFrame(natural, bounds, AstryxImageDecodeFitCover, 0.5, 0.5), CGRectMake(-50, 0, 200, 100)));
  XCTAssertTrue(CGRectEqualToRect(AstryxImageFrame(natural, bounds, AstryxImageDecodeFitContain, 0.5, 0.5), CGRectMake(0, 25, 100, 50)));
  XCTAssertTrue(CGRectEqualToRect(AstryxImageFrame(natural, bounds, AstryxImageDecodeFitFill, 0, 0), bounds));
  XCTAssertTrue(CGRectEqualToRect(AstryxImageFrame(natural, bounds, AstryxImageDecodeFitNone, 0, 1), CGRectMake(0, 0, 200, 100)));
  XCTAssertTrue(CGRectEqualToRect(AstryxImageFrame(CGSizeMake(20, 10), bounds, AstryxImageDecodeFitScaleDown, 0.5, 0.5), CGRectMake(40, 45, 20, 10)));
  XCTAssertTrue(CGRectEqualToRect(AstryxImageFrame(natural, bounds, AstryxImageDecodeFitCover, 1, 0.5), CGRectMake(-100, 0, 200, 100)));
  XCTAssertTrue(CGRectEqualToRect(AstryxImageFrame(natural, bounds, AstryxImageDecodeFitContain, 0.5, 2), CGRectMake(0, 50, 100, 50)));
}

- (void)testDecodeSizeNeverUpscales
{
  XCTAssertEqual(AstryxImageDecodeMaxPixel(CGSizeMake(2000, 1000), CGSizeMake(100, 100), AstryxImageDecodeFitCover), 200);
  XCTAssertEqual(AstryxImageDecodeMaxPixel(CGSizeMake(2000, 1000), CGSizeMake(100, 100), AstryxImageDecodeFitContain), 100);
  XCTAssertEqual(AstryxImageDecodeMaxPixel(CGSizeMake(50, 50), CGSizeMake(100, 100), AstryxImageDecodeFitCover), 0);
  XCTAssertEqual(AstryxImageDecodeMaxPixel(CGSizeMake(2000, 1000), CGSizeMake(100, 100), AstryxImageDecodeFitNone), 0);
  XCTAssertEqual(AstryxImageDecodeMaxPixel(CGSizeMake(2000, 1000), CGSizeZero, AstryxImageDecodeFitCover), 0);
}

- (void)testSourcesItLoads
{
  XCTAssertTrue([AstryxImagePipeline canLoadURL:[NSURL URLWithString:@"https://example.com/a.jpg"]]);
  XCTAssertTrue([AstryxImagePipeline canLoadURL:[AstryxImagePipeline URLForURI:@"/var/a.png"]]);
  XCTAssertTrue([AstryxImagePipeline canLoadURL:[NSURL URLWithString:@"data:image/png;base64,AA=="]]);
  XCTAssertFalse([AstryxImagePipeline canLoadURL:[NSURL URLWithString:@"astryx-sealed://project/a.png"]]);
  XCTAssertNil([AstryxImagePipeline URLForURI:@""]);
}

- (void)testDecodesAtTheViewSizeAndServesSmallerViewsFromMemory
{
  NSURL *url = [self pngURLWidth:400 height:200 salt:1];
  AstryxImageResult *first = [self load:url pixelSize:CGSizeMake(100, 100) caches:AstryxImageCachesMemory | AstryxImageCachesDisk reason:NULL];
  XCTAssertNotNil(first);
  XCTAssertEqual(first.naturalSize.width, 400);
  XCTAssertEqual(first.naturalSize.height, 200);
  XCTAssertEqual(first.image.size.width, 200, @"cover of a 100 px square needs 200 px on the long side");
  XCTAssertEqual(first.cacheType, AstryxImageCacheTypeDisk, @"a data: URL is local");
  XCTAssertFalse(first.isAnimated);
  AstryxImageResult *smaller = [AstryxImagePipeline.shared memoryResultForURL:url pixelSize:CGSizeMake(50, 50) fit:AstryxImageDecodeFitCover animated:YES];
  XCTAssertEqual(smaller.cacheType, AstryxImageCacheTypeMemory);
  XCTAssertNil([AstryxImagePipeline.shared memoryResultForURL:url pixelSize:CGSizeMake(300, 300) fit:AstryxImageDecodeFitCover animated:YES], @"a larger view needs a new decode");
  [AstryxImagePipeline.shared clearMemory];
  XCTAssertNil([AstryxImagePipeline.shared memoryResultForURL:url pixelSize:CGSizeMake(50, 50) fit:AstryxImageDecodeFitCover animated:YES]);
}

- (void)testDiskOnlyPolicyKeepsNothingDecoded
{
  NSURL *url = [self pngURLWidth:40 height:40 salt:2];
  XCTAssertNotNil([self load:url pixelSize:CGSizeMake(40, 40) caches:AstryxImageCachesDisk reason:NULL]);
  XCTAssertNil([AstryxImagePipeline.shared memoryResultForURL:url pixelSize:CGSizeMake(40, 40) fit:AstryxImageDecodeFitCover animated:YES]);
}

- (void)testUnreadableAndUnsupportedSourcesFailWithAReason
{
  NSString *reason = nil;
  XCTAssertNil([self load:[NSURL URLWithString:@"data:text/plain;base64,aGVsbG8="] pixelSize:CGSizeMake(10, 10) caches:AstryxImageCachesNone reason:&reason]);
  XCTAssertEqualObjects(reason, @"unreadable");
  XCTAssertNil([self load:[NSURL URLWithString:@"ftp://example.com/a.png"] pixelSize:CGSizeMake(10, 10) caches:AstryxImageCachesNone reason:&reason]);
  XCTAssertEqualObjects(reason, @"unsupported-source");
}

- (void)testAnimatedGifKeepsItsBytesForPlayback
{
  NSMutableData *gif = [NSMutableData data];
  CGImageDestinationRef destination = CGImageDestinationCreateWithData((__bridge CFMutableDataRef)gif, (__bridge CFStringRef) @"com.compuserve.gif", 2, NULL);
  for (UIColor *colour in @[ UIColor.redColor, UIColor.blueColor ]) {
    UIImage *frame = [[[UIGraphicsImageRenderer alloc] initWithSize:CGSizeMake(8, 8)] imageWithActions:^(UIGraphicsImageRendererContext *context) {
      [colour setFill];
      UIRectFill(CGRectMake(0, 0, 8, 8));
    }];
    CGImageDestinationAddImage(destination, frame.CGImage, NULL);
  }
  XCTAssertTrue(CGImageDestinationFinalize(destination));
  CFRelease(destination);
  NSURL *url = [NSURL URLWithString:[@"data:image/gif;base64," stringByAppendingString:[gif base64EncodedStringWithOptions:0]]];
  AstryxImageResult *result = [self load:url pixelSize:CGSizeMake(8, 8) caches:AstryxImageCachesMemory reason:NULL];
  XCTAssertTrue(result.isAnimated);
  XCTAssertNotNil(result.animatedData);
}

@end
