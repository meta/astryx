// Copyright (c) Meta Platforms, Inc. and affiliates.

// The image view's placeholder decoders (ios/images/AstryxImageHash.h) against platform/test-vectors/image-hash.json,
// which Android's AstryxImageHashTest reads too: both platforms draw the same placeholder from the same hash.
#import <XCTest/XCTest.h>

#import "AstryxImageHash.h"

@interface AstryxImageHashTests : XCTestCase
@end

@implementation AstryxImageHashTests

- (void)testDecodesTheSharedVectors
{
  NSURL *url = [[NSBundle bundleForClass:self.class] URLForResource:@"image-hash" withExtension:@"json"];
  XCTAssertNotNil(url, @"the vectors are in the test bundle (podspec test.resources)");
  if (url == nil) return;
  NSArray<NSDictionary *> *rows = [NSJSONSerialization JSONObjectWithData:[NSData dataWithContentsOfURL:url] options:0 error:nil][@"samples"];
  XCTAssertGreaterThanOrEqual(rows.count, 30UL);
  for (NSDictionary *row in rows) {
    NSInteger width = [row[@"width"] integerValue], height = [row[@"height"] integerValue];
    NSInteger decodedWidth = width, decodedHeight = height;
    NSData *pixels = [row[@"kind"] isEqualToString:@"blurhash"]
                         ? AstryxBlurhashDecode(row[@"hash"], width, height)
                         : AstryxThumbhashDecode([[NSData alloc] initWithBase64EncodedString:row[@"hash"] options:0], &decodedWidth, &decodedHeight);
    XCTAssertNotNil(pixels, @"%@", row[@"hash"]);
    XCTAssertEqual(decodedWidth, width);
    XCTAssertEqual(decodedHeight, height);
    if (pixels == nil) continue;
    const uint8_t *pixel = (const uint8_t *)pixels.bytes + ([row[@"y"] integerValue] * width + [row[@"x"] integerValue]) * 4;
    NSArray<NSNumber *> *expected = row[@"rgba"];
    for (NSUInteger channel = 0; channel < 4; channel++) {
      XCTAssertLessThanOrEqual(abs((int)pixel[channel] - expected[channel].intValue), 1, @"%@ (%@,%@) channel %lu", row[@"hash"], row[@"x"], row[@"y"], (unsigned long)channel);
    }
  }
}

- (void)testRefusesMalformedHashes
{
  XCTAssertNil(AstryxBlurhashDecode(@"short", 32, 32));
  XCTAssertNil(AstryxBlurhashDecode(@"LEHV6nWB2yk8pyo0adR*.7kCMdn", 32, 32), @"one character short");
  XCTAssertNil(AstryxBlurhashDecode(@"LEHV6nWB2yk8pyo0adR*.7kCMd\"j", 32, 32), @"not base 83");
  XCTAssertNil(AstryxThumbhashDecode([NSData dataWithBytes:"\1\2\3" length:3], NULL, NULL));
  XCTAssertNil(AstryxThumbhashDecode([[NSData alloc] initWithBase64EncodedString:@"1QcSHQRnh493V4dI" options:0], NULL, NULL), @"truncated");
}

- (void)testMakesAnImage
{
  NSData *pixels = AstryxBlurhashDecode(@"LEHV6nWB2yk8pyo0adR*.7kCMdnj", 32, 32);
  CGImageRef image = AstryxImageFromRGBA(pixels, 32, 32);
  XCTAssertTrue(image != NULL);
  XCTAssertEqual(CGImageGetWidth(image), 32UL);
  CGImageRelease(image);
}

@end
