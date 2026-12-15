// Copyright (c) Meta Platforms, Inc. and affiliates.

// The Swift bridge: the Objective-C++ side reaches the platform's Swift classes by name through the protocols that
// describe them (AstryxFilePickerPresenting.h, AstryxDatePickerContent.h, AstryxImageMarkupPresenting.h), so no generated -Swift.h crosses a target
// boundary. These tests hold each Swift class to its protocol — every selector and every property the protocol
// declares, class methods included — so a rename on either side fails here, not at a call site; and they exercise the
// bridge end to end: a presenter answers before any picker is up, a content view takes properties and applies them.
#import <XCTest/XCTest.h>
#import <ImageIO/ImageIO.h>
#import <UIKit/UIKit.h>
#import <objc/runtime.h>

#import "AstryxDatePickerContent.h"
#import "AstryxFilePickerPresenting.h"
#import "AstryxImageMarkupPresenting.h"

@interface AstryxSwiftBridgeTests : XCTestCase
@end

@implementation AstryxSwiftBridgeTests

/// Every method a protocol declares (required and optional, instance and class), as the class must answer it.
- (void)assertClass:(Class)cls answers:(Protocol *)protocol
{
  XCTAssertNotNil(cls, @"%s is not linked", protocol_getName(protocol));
  if (cls == nil) return;
  NSUInteger total = 0;
  for (int required = 0; required <= 1; required++) {
    for (int instance = 0; instance <= 1; instance++) {
      unsigned int count = 0;
      struct objc_method_description *methods = protocol_copyMethodDescriptionList(protocol, required == 1, instance == 1, &count);
      for (unsigned int i = 0; i < count; i++) {
        SEL selector = methods[i].name;
        BOOL answers = instance ? [cls instancesRespondToSelector:selector] : [cls respondsToSelector:selector];
        XCTAssertTrue(answers, @"%@ does not answer %c%@ of %s", NSStringFromClass(cls), instance ? '-' : '+', NSStringFromSelector(selector), protocol_getName(protocol));
        total++;
      }
      free(methods);
    }
  }
  // Properties: the accessor selectors are method descriptions too, so the loop above holds them; the names are checked
  // here so a property the protocol declares exists as one on the Swift side (its attributes may differ: Swift's copy of
  // a String is a value, Objective-C's a `copy`).
  unsigned int count = 0;
  objc_property_t *properties = protocol_copyPropertyList(protocol, &count);
  for (unsigned int i = 0; i < count; i++) {
    const char *name = property_getName(properties[i]);
    XCTAssertTrue(class_getProperty(cls, name) != NULL, @"%@ has no property %s of %s", NSStringFromClass(cls), name, protocol_getName(protocol));
  }
  free(properties);
  XCTAssertGreaterThan(total, 0u, @"%s declares nothing to check", protocol_getName(protocol));
}

- (void)testFilePickerPresenterAnswersItsProtocol
{
  Class<AstryxFilePickerPresenting> cls = AstryxFilePickerPresenterClass();
  [self assertClass:(Class)cls answers:@protocol(AstryxFilePickerPresenting)];
  if (cls == nil) return;
  id<AstryxFilePickerPresenting> presenter = [(Class)cls new];
  XCTAssertNotNil(presenter);
  XCTAssertFalse(presenter.isPresenting, @"a new presenter has no picker up");
  // The simulator has no camera, so the refusal names it (an app without NSCameraUsageDescription would be refused too).
  NSString *refusal = [cls cameraSourceRefusal];
  XCTAssertTrue(refusal == nil || refusal.length > 0, @"a refusal is a sentence or nil, not empty");
  XCTAssertNoThrow([cls removeEarlierCopies]);
}

- (void)testThePhotoWriteStepIsUprightWithNoLocationAndKeepsTheDateTaken
{
  Class<AstryxFilePickerPresenting> cls = AstryxFilePickerPresenterClass();
  if (cls == nil) return;
  // A 40 × 20 JPEG whose EXIF says "rotate 90°", taken 2026:11:03 14:05:09, with a GPS position.
  NSURL *folder = [NSURL fileURLWithPath:[NSTemporaryDirectory() stringByAppendingPathComponent:NSUUID.UUID.UUIDString] isDirectory:YES];
  [NSFileManager.defaultManager createDirectoryAtURL:folder withIntermediateDirectories:YES attributes:nil error:nil];
  NSURL *source = [folder URLByAppendingPathComponent:@"IMG_0042.jpeg"];
  UIGraphicsImageRendererFormat *format = [UIGraphicsImageRendererFormat preferredFormat];
  format.scale = 1; // pixels, not points: the image is 40 × 20 pixels whatever the screen's scale
  UIGraphicsImageRenderer *renderer = [[UIGraphicsImageRenderer alloc] initWithSize:CGSizeMake(40, 20) format:format];
  UIImage *pixels = [renderer imageWithActions:^(UIGraphicsImageRendererContext *context) {
    [UIColor.redColor setFill];
    UIRectFill(CGRectMake(0, 0, 40, 20));
  }];
  CGImageDestinationRef destination = CGImageDestinationCreateWithURL((__bridge CFURLRef)source, CFSTR("public.jpeg"), 1, NULL);
  NSDictionary *metadata = @{
    (NSString *)kCGImagePropertyOrientation : @6,
    (NSString *)kCGImagePropertyExifDictionary : @{(NSString *)kCGImagePropertyExifDateTimeOriginal : @"2026:11:03 14:05:09"},
    (NSString *)kCGImagePropertyGPSDictionary : @{(NSString *)kCGImagePropertyGPSLatitude : @37.48, (NSString *)kCGImagePropertyGPSLatitudeRef : @"N", (NSString *)kCGImagePropertyGPSLongitude : @122.15, (NSString *)kCGImagePropertyGPSLongitudeRef : @"W"},
  };
  CGImageDestinationAddImage(destination, pixels.CGImage, (__bridge CFDictionaryRef)metadata);
  XCTAssertTrue(CGImageDestinationFinalize(destination));
  CFRelease(destination);
  NSDictionary *written = [cls photoForSharingAtURL:source];
  XCTAssertEqualObjects(written[@"name"], @"IMG_0042.jpg");
  XCTAssertEqualObjects(written[@"type"], @"image/jpeg");
  XCTAssertEqualObjects(written[@"width"], @20, @"the orientation is applied: upright");
  XCTAssertEqualObjects(written[@"height"], @40);
  XCTAssertEqualObjects(written[@"duration"], @0);
  XCTAssertNotNil(written[@"creationDate"], @"the date taken is read before the metadata is dropped");
  NSURL *url = [NSURL URLWithString:written[@"uri"]];
  XCTAssertFalse([NSFileManager.defaultManager fileExistsAtPath:source.path], @"the copy with metadata is gone");
  CGImageSourceRef read = CGImageSourceCreateWithURL((__bridge CFURLRef)url, NULL);
  XCTAssertTrue(read != NULL);
  NSDictionary *properties = CFBridgingRelease(CGImageSourceCopyPropertiesAtIndex(read, 0, NULL));
  CFRelease(read);
  XCTAssertNil(properties[(NSString *)kCGImagePropertyGPSDictionary], @"no location in the written file");
  XCTAssertNil(properties[(NSString *)kCGImagePropertyExifDictionary][(NSString *)kCGImagePropertyExifDateTimeOriginal]);
  XCTAssertTrue(properties[(NSString *)kCGImagePropertyOrientation] == nil || [properties[(NSString *)kCGImagePropertyOrientation] integerValue] == 1);
  [NSFileManager.defaultManager removeItemAtURL:folder error:nil];
}

- (void)testImageMarkupPresenterAnswersItsProtocol
{
  Class<AstryxImageMarkupPresenting> cls = AstryxImageMarkupPresenterClass();
  [self assertClass:(Class)cls answers:@protocol(AstryxImageMarkupPresenting)];
  if (cls == nil) return;
  id<AstryxImageMarkupPresenting> presenter = [(Class)cls new];
  XCTAssertNotNil(presenter);
  XCTAssertFalse(presenter.isPresenting, @"a new presenter has no flow up");
  XCTAssertEqual(presenter.strokeCount, 0);
  XCTAssertFalse(presenter.canSave);
  XCTAssertFalse(presenter.isConfirmingDiscard);
  XCTAssertFalse([presenter drawStrokeFrom:CGPointZero to:CGPointMake(1, 1)], @"no canvas without a flow");
  XCTAssertNoThrow([presenter pressClose]);
  XCTAssertNoThrow([presenter pressSave]);
  XCTAssertNoThrow([presenter dismissWithoutSaving]);
}

- (void)testDatePickerContentViewAnswersItsProtocol
{
  Class cls = AstryxDatePickerContentViewClass();
  [self assertClass:cls answers:@protocol(AstryxDatePickerContent)];
  if (cls == nil) return;
  XCTAssertTrue([cls isSubclassOfClass:UIView.class], @"the content is a view the component installs");
  UIView<AstryxDatePickerContent> *content = [[cls alloc] initWithFrame:CGRectMake(0, 0, 320, 44)];
  XCTAssertNotNil(content);
  __block NSString *changed = nil;
  content.onValueChange = ^(NSString *value) {
    changed = value;
  };
  content.mode = @"date";
  content.pickerStyle = @"compact";
  content.value = @"2026-11-10";
  content.minimumValue = @"";
  content.maximumValue = @"";
  content.localeIdentifier = @"en_US";
  content.firstWeekday = 1;
  content.minuteInterval = 5;
  content.hourCycle = @"";
  content.pillTitle = @"";
  content.pillIsPlaceholder = NO;
  content.pickerEnabled = YES;
  content.pickerTint = UIColor.systemBlueColor;
  content.colorScheme = @"light";
  content.pickerAccessibilityLabel = @"Date";
  content.pickerAccessibilityHint = @"";
  XCTAssertNoThrow([content apply]);
  XCTAssertEqualObjects(content.value, @"2026-11-10");
  XCTAssertEqual(content.minuteInterval, 5);
  XCTAssertNil(changed, @"applying props is not a user change");
  XCTAssertNoThrow([content reset]);
  // A reset view keeps answering: the component sets its props again on the next mount.
  content.value = @"2026-01-01";
  XCTAssertNoThrow([content apply]);
}

@end
