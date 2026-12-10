// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxBarcode: codes in a still image on iOS through Vision (src/specs/NativeAstryxBarcode.ts has the contract).
// The image is read with ImageIO from a file URL; Vision runs on a utility queue with the image's EXIF orientation, so
// boxes come back upright. Where the current revision cannot run (no Neural Engine: the simulator), revision 1 does. Vision's boxes are normalized with the origin at the bottom left; they are turned into
// upright pixels with the origin at the top left. Codes are sorted top to bottom, then leading to trailing.
//
// A Preview project's runtime asks the Preview boundary first: the decoder is camera-class (the policy's `camera`
// bucket), so `decodeImage` passes the camera's consent through core's gate
// (AstryxCapabilityGate) as AstryxPermissions does, and a refusal resolves `not-allowed`. The app's own runtime, and
// every runtime in an app without a policy, pass straight through.
#import "AstryxBarcode.h"
#import <AstryxPlatform/AstryxCapabilityGate.h>
#import <AstryxPlatform/AstryxLogRedaction.h>
#import <AstryxPlatform/AstryxProjectNetworking.h>
#import <AstryxPlatform/AstryxStorageNamespace.h>

#import <ImageIO/ImageIO.h>
#import <Vision/Vision.h>
#import <os/log.h>

typedef void (^AstryxBarcodeResolve)(AstryxBarcodeSeamDecodeImageResult *value);

@implementation AstryxBarcodeService {
  NSString * (^_namespaceProvider)(void);
}

/** The long side a photo is read at, at most (a QR code stays readable; memory stays bounded). */
static const CGFloat kMaxSide = 4096;

- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider
{
  if ((self = [super init])) {
    _namespaceProvider = [namespaceProvider copy];
  }
  return self;
}

static NSDictionary<NSString *, VNBarcodeSymbology> *Symbologies(void)
{
  static NSDictionary<NSString *, VNBarcodeSymbology> *map;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    map = @{
      @"qr" : VNBarcodeSymbologyQR,
      @"ean13" : VNBarcodeSymbologyEAN13,
      @"ean8" : VNBarcodeSymbologyEAN8,
      @"upce" : VNBarcodeSymbologyUPCE,
      @"code128" : VNBarcodeSymbologyCode128,
      @"code39" : VNBarcodeSymbologyCode39,
      @"code93" : VNBarcodeSymbologyCode93,
      @"itf14" : VNBarcodeSymbologyITF14,
      @"codabar" : VNBarcodeSymbologyCodabar,
      @"pdf417" : VNBarcodeSymbologyPDF417,
      @"aztec" : VNBarcodeSymbologyAztec,
      @"datamatrix" : VNBarcodeSymbologyDataMatrix,
    };
  });
  return map;
}

static AstryxBarcodeSeamDecodeImageResult *Result(NSString *status, NSArray<AstryxBarcodeSeamDecodedImageCode *> *codes, CGSize size, NSString *reason, NSString *message)
{
  return [[AstryxBarcodeSeamDecodeImageResult alloc] initWithStatus:status codes:codes ?: @[] imageWidth:size.width imageHeight:size.height reason:reason ?: @"" message:message ?: @""];
}

- (BOOL)isSupported
{
  return YES;
}

- (void)decodeImage:(AstryxBarcodeSeamDecodeImageRequest *)request resolve:(AstryxBarcodeResolve)resolve reject:(AstryxSeamReject)reject
{
  NSString *uri = request.uri;
  NSMutableArray<VNBarcodeSymbology> *symbologies = [NSMutableArray array];
  NSMutableDictionary<VNBarcodeSymbology, NSString *> *names = [NSMutableDictionary dictionary];
  for (NSString *type in request.types) {
    VNBarcodeSymbology symbology = Symbologies()[type];
    if (symbology != nil && ![symbologies containsObject:symbology]) {
      [symbologies addObject:symbology];
      names[symbology] = type;
    }
  }
  if (symbologies.count == 0) {
    resolve(Result(@"unavailable", nil, CGSizeZero, @"no-types", @"None of the requested code types is supported."));
    return;
  }
  NSURL *target = [uri hasPrefix:@"/"] ? [NSURL fileURLWithPath:uri] : [NSURL URLWithString:uri];
  // A Preview project reads only its own files (the temporary directory, its AstryxFiles cache, the app's package), as
  // its file:// requests do; the app's runtime reads any path.
  NSString *ns = _namespaceProvider();
  if (target != nil && target.isFileURL && !AstryxNamespaceMayReadFile(ns, target)) {
    resolve(Result(@"failed", nil, CGSizeZero, @"not-allowed", @"A Preview project decodes only its own files (its cache or a picked photo)."));
    return;
  }
  // The camera's consent (see the header): nothing is read before the person has allowed it.
  if (AstryxCapabilityAllowedWithoutAsking(AstryxCapabilityCamera, ns)) {
    [self decodeTarget:target symbologies:symbologies names:names resolve:resolve];
    return;
  }
  AstryxCapabilityRequest(AstryxCapabilityCamera, ns, ^(BOOL allowed) {
    if (allowed) {
      [self decodeTarget:target symbologies:symbologies names:names resolve:resolve];
    } else {
      resolve(Result(@"failed", nil, CGSizeZero, AstryxCapabilityNotAllowed, @"This project may not use the camera"));
    }
  });
}

/** Reads `target` and runs Vision for `symbologies` on a utility queue; resolves `found`, `none` or `failed`. */
- (void)decodeTarget:(nullable NSURL *)target
         symbologies:(NSArray<VNBarcodeSymbology> *)symbologies
               names:(NSDictionary<VNBarcodeSymbology, NSString *> *)names
             resolve:(AstryxBarcodeResolve)resolve
{
  dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
    NSURL *url = target;
    CGImageSourceRef source = url != nil && url.isFileURL ? CGImageSourceCreateWithURL((__bridge CFURLRef)url, NULL) : NULL;
    NSDictionary *properties = source != NULL ? (__bridge_transfer NSDictionary *)CGImageSourceCopyPropertiesAtIndex(source, 0, NULL) : nil;
    CGFloat pixelWidth = [properties[(__bridge NSString *)kCGImagePropertyPixelWidth] doubleValue];
    CGFloat pixelHeight = [properties[(__bridge NSString *)kCGImagePropertyPixelHeight] doubleValue];
    // A large photo (48 MP is 190 MB decoded) is read at most kMaxSide pixels on its long side, still in its stored
    // orientation (Vision applies the EXIF one); boxes stay in the full image's pixels, since Vision's are normalized.
    CGImageRef image = NULL;
    if (source != NULL && MAX(pixelWidth, pixelHeight) > kMaxSide) {
      NSDictionary *thumbnail = @{(__bridge NSString *)kCGImageSourceCreateThumbnailFromImageAlways : @YES, (__bridge NSString *)kCGImageSourceThumbnailMaxPixelSize : @(kMaxSide), (__bridge NSString *)kCGImageSourceCreateThumbnailWithTransform : @NO, (__bridge NSString *)kCGImageSourceShouldCacheImmediately : @YES};
      image = CGImageSourceCreateThumbnailAtIndex(source, 0, (__bridge CFDictionaryRef)thumbnail);
    } else if (source != NULL) {
      image = CGImageSourceCreateImageAtIndex(source, 0, NULL);
    }
    if (source != NULL) CFRelease(source);
    if (image == NULL) {
      resolve(Result(@"failed", nil, CGSizeZero, @"unreadable", @"The image could not be read."));
      return;
    }
    uint32_t exif = [properties[(__bridge NSString *)kCGImagePropertyOrientation] unsignedIntValue] ?: 1;
    CGImagePropertyOrientation orientation = (CGImagePropertyOrientation)exif;
    if (pixelWidth <= 0 || pixelHeight <= 0) {
      pixelWidth = CGImageGetWidth(image);
      pixelHeight = CGImageGetHeight(image);
    }
    // Orientations 5–8 turn the image a quarter: its upright size swaps.
    BOOL swaps = exif >= 5 && exif <= 8;
    CGSize upright = swaps ? CGSizeMake(pixelHeight, pixelWidth) : CGSizeMake(pixelWidth, pixelHeight);

    VNDetectBarcodesRequest *detect = [VNDetectBarcodesRequest new];
    detect.symbologies = symbologies;
    VNImageRequestHandler *handler = [[VNImageRequestHandler alloc] initWithCGImage:image orientation:orientation options:@{}];
    NSError *error = nil;
    BOOL ok = [handler performRequests:@[ detect ] error:&error];
    if (!ok) {
      // The current revisions run a model that needs the Neural Engine: the simulator (and a device without one) fails
      // with "Could not create inference context" (Vision code 9; iOS 27 simulator). Revision 1 is the classic
      // detector and runs everywhere; try it before giving up.
      os_log_info(os_log_create("org.astryx.platform", "barcode"), "Vision failed (%{public}@); retrying with revision 1", error.localizedDescription);
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
      VNDetectBarcodesRequest *classic = [VNDetectBarcodesRequest new];
      classic.revision = VNDetectBarcodesRequestRevision1;
      NSArray<VNBarcodeSymbology> *supported = [classic supportedSymbologiesAndReturnError:nil] ?: @[];
#pragma clang diagnostic pop
      NSMutableArray<VNBarcodeSymbology> *wanted = [NSMutableArray array];
      for (VNBarcodeSymbology symbology in symbologies) {
        if ([supported containsObject:symbology]) [wanted addObject:symbology];
      }
      if (wanted.count > 0) {
        classic.symbologies = wanted;
        NSError *retryError = nil;
        if ([[[VNImageRequestHandler alloc] initWithCGImage:image orientation:orientation options:@{}] performRequests:@[ classic ] error:&retryError]) {
          detect = classic;
          ok = YES;
        }
      }
    }
    CGImageRelease(image);
    if (!ok) {
      resolve(Result(@"failed", nil, upright, @"error", AstryxResultText(error.localizedDescription ?: @"Vision could not read the image.")));
      return;
    }
    NSMutableArray<AstryxBarcodeSeamDecodedImageCode *> *codes = [NSMutableArray array];
    NSMutableSet<NSString *> *seen = [NSMutableSet set];
    for (VNBarcodeObservation *observation in detect.results ?: @[]) {
      NSString *value = observation.payloadStringValue;
      NSString *type = names[observation.symbology];
      if (value.length == 0 || type == nil) continue;
      CGRect box = observation.boundingBox;
      CGRect pixels = CGRectMake(box.origin.x * upright.width, (1 - box.origin.y - box.size.height) * upright.height, box.size.width * upright.width, box.size.height * upright.height);
      // Vision may report one code more than once (several symbology passes); keep one per value and place.
      NSString *key = [NSString stringWithFormat:@"%@|%@|%d|%d", type, value, (int)(CGRectGetMidX(pixels) / 8), (int)(CGRectGetMidY(pixels) / 8)];
      if ([seen containsObject:key]) continue;
      [seen addObject:key];
      [codes addObject:[[AstryxBarcodeSeamDecodedImageCode alloc] initWithType:type value:value x:pixels.origin.x y:pixels.origin.y width:pixels.size.width height:pixels.size.height]];
    }
    [codes sortUsingComparator:^NSComparisonResult(AstryxBarcodeSeamDecodedImageCode *a, AstryxBarcodeSeamDecodedImageCode *b) {
      double tall = MAX(a.height, b.height) / 2;
      if (fabs(a.y - b.y) > tall) return a.y < b.y ? NSOrderedAscending : NSOrderedDescending;
      return a.x < b.x ? NSOrderedAscending : NSOrderedDescending;
    }];
    os_log_debug(os_log_create("org.astryx.platform", "barcode"), "decodeImage: %lu code(s)", (unsigned long)codes.count);
    resolve(codes.count > 0 ? Result(@"found", codes, upright, nil, nil) : Result(@"none", nil, upright, nil, nil));
  });
}

// The module's behaviour revision (spec evolution rules, README; history in src/specs/NativeAstryxBarcode.ts).
static const double kModuleVersion = 1;

- (AstryxBarcodeSeamConstants *)constants
{
  return [[AstryxBarcodeSeamConstants alloc] initWithVersion:kModuleVersion];
}

@end
