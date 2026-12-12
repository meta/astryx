// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxPdfModule's pure parts: the renders in flight and the render itself. See
// AstryxPdfPageRenderer.h.
#import "AstryxPdfPageRenderer.h"

#import <AstryxPlatform/AstryxFilesCache.h>
#import <AstryxPlatform/AstryxStorageNamespace.h>
#import <ImageIO/ImageIO.h>
#import <PDFKit/PDFKit.h>
#import <errno.h>

#pragma mark - The renders in flight

@interface AstryxPdfPageJobs ()
- (void)forget:(AstryxPdfPageJob *)job;
@end

@implementation AstryxPdfPageJob {
  void (^_answer)(NSDictionary *);
  __weak AstryxPdfPageJobs *_owner;
  BOOL _settled;
  BOOL _cancelled;
}

- (instancetype)initWithRequestId:(NSString *)requestId owner:(AstryxPdfPageJobs *)owner answer:(void (^)(NSDictionary *))answer
{
  if (self = [super init]) {
    _requestId = [requestId copy];
    _owner = owner;
    _answer = [answer copy];
  }
  return self;
}

- (BOOL)isCancelled
{
  @synchronized(self) {
    return _cancelled;
  }
}

- (void)markCancelled
{
  @synchronized(self) {
    _cancelled = YES;
  }
}

- (BOOL)settle:(NSDictionary *)answer
{
  void (^send)(NSDictionary *) = nil;
  @synchronized(self) {
    if (_settled) return NO;
    _settled = YES;
    send = _answer;
    _answer = nil;
  }
  [_owner forget:self];
  if (send != nil) send(answer);
  return YES;
}

@end

@implementation AstryxPdfPageJobs {
  NSMutableDictionary<NSString *, AstryxPdfPageJob *> *_jobs;
}

- (instancetype)init
{
  if (self = [super init]) {
    _jobs = [NSMutableDictionary dictionary];
  }
  return self;
}

- (nullable AstryxPdfPageJob *)startWithRequestId:(NSString *)requestId answer:(void (^)(NSDictionary *))answer
{
  @synchronized(self) {
    if (_jobs[requestId] != nil) return nil;
    AstryxPdfPageJob *job = [[AstryxPdfPageJob alloc] initWithRequestId:requestId owner:self answer:answer];
    _jobs[requestId] = job;
    return job;
  }
}

- (BOOL)cancelRequestId:(NSString *)requestId answer:(NSDictionary *)cancelled
{
  AstryxPdfPageJob *job = nil;
  @synchronized(self) {
    job = _jobs[requestId];
  }
  if (job == nil) return NO;
  [job markCancelled];
  return [job settle:cancelled];
}

- (void)cancelAllWithAnswer:(NSDictionary *)answer
{
  NSArray<AstryxPdfPageJob *> *all = nil;
  @synchronized(self) {
    all = _jobs.allValues;
  }
  for (AstryxPdfPageJob *job in all) {
    [job markCancelled];
    [job settle:answer];
  }
}

- (NSUInteger)pendingCount
{
  @synchronized(self) {
    return _jobs.count;
  }
}

- (void)forget:(AstryxPdfPageJob *)job
{
  @synchronized(self) {
    if (_jobs[job.requestId] == job) [_jobs removeObjectForKey:job.requestId];
  }
}

@end

#pragma mark - The picture

CGSize AstryxPdfPagePictureSize(CGSize points, NSInteger maxPixels)
{
  double w = isfinite(points.width) && points.width > 0 ? points.width : 1;
  double h = isfinite(points.height) && points.height > 0 ? points.height : 1;
  double scale = (double)maxPixels / MAX(w, h);
  return CGSizeMake(MAX(1, round(w * scale)), MAX(1, round(h * scale)));
}

NSString *AstryxPdfPageName(NSString *path, unsigned long long size, NSTimeInterval modified, NSInteger pageIndex, NSInteger maxPixels)
{
  NSString *identity = [NSString stringWithFormat:@"file:%@\n%llu\n%.6f\n%ld\n%ld", path, size, modified, (long)pageIndex, (long)maxPixels];
  return [NSString stringWithFormat:@"pdf-page-%@.png", AstryxSHA256Hex(identity)];
}

NSDictionary *AstryxPdfPageAnswer(NSString *status, NSString *reason, NSString *message, NSInteger pageCount)
{
  return @{@"status" : status, @"reason" : reason, @"message" : message, @"uri" : @"", @"name" : @"", @"width" : @0, @"height" : @0, @"pageCount" : @(pageCount)};
}

static NSDictionary *AstryxPdfFailure(NSString *reason, NSString *message)
{
  return AstryxPdfPageAnswer(@"error", reason, message, 0);
}

static NSDictionary *AstryxPdfCancelled(NSString *message)
{
  return AstryxPdfPageAnswer(@"cancelled", @"cancelled", message, 0);
}

/** The page drawn into a white RGB bitmap of `pixels`: the crop box with the page's rotation, annotations included. NULL without the memory for it. */
static CGImageRef _Nullable AstryxPdfDrawPage(PDFPage *page, CGSize points, CGSize pixels) CF_RETURNS_RETAINED
{
  size_t width = (size_t)pixels.width;
  size_t height = (size_t)pixels.height;
  CGColorSpaceRef space = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  CGContextRef context = CGBitmapContextCreate(NULL, width, height, 8, 0, space, (CGBitmapInfo)kCGImageAlphaNoneSkipLast | kCGBitmapByteOrder32Big);
  CGColorSpaceRelease(space);
  if (context == NULL) return NULL;
  // Paper: transparent page content is drawn over white, as a viewer shows it.
  CGContextSetRGBFillColor(context, 1, 1, 1, 1);
  CGContextFillRect(context, CGRectMake(0, 0, width, height));
  CGContextSetInterpolationQuality(context, kCGInterpolationHigh);
  // The bitmap's space and PDF space both start at the lower left: scale the page's rotated box to the bitmap, and
  // drawWithBox:toContext: draws the box from the origin with the page's rotation and the box's offset applied itself
  // (a transformContext:forBox: before it would turn the page twice).
  CGContextScaleCTM(context, (CGFloat)width / points.width, (CGFloat)height / points.height);
  [page drawWithBox:kPDFDisplayBoxCropBox toContext:context];
  CGImageRef image = CGBitmapContextCreateImage(context);
  CGContextRelease(context);
  return image;
}

NSDictionary *AstryxPdfRunJob(AstryxPdfPageJob *_Nullable job, NSURL *document, NSInteger pageIndex, NSInteger maxPixels, NSString *ns, uint64_t generation)
{
  // Asked before a clear that has run since: the picture would belong to what the clear removed (a sign-out), so nothing is drawn.
  if (AstryxFilesCacheGeneration(ns) != generation) return AstryxPdfCancelled(@"The cache was cleared before the page rendered");
  return AstryxPdfRenderPage(document, pageIndex, maxPixels, ns, generation, job);
}

NSDictionary *AstryxPdfRenderPage(NSURL *document, NSInteger pageIndex, NSInteger maxPixels, NSString *ns, uint64_t generation, AstryxPdfPageJob *_Nullable job)
{
  @autoreleasepool {
    if (!document.isFileURL || document.path.length == 0) return AstryxPdfFailure(@"invalid-option", @"A file:// URI");
    if (pageIndex < 0) return AstryxPdfFailure(@"invalid-option", @"pageIndex: a whole number from 0");
    if (maxPixels < 1) return AstryxPdfFailure(@"invalid-option", @"maxPixels: a whole number from 1");
    NSString *path = document.URLByResolvingSymlinksInPath.path;
    NSDictionary<NSFileAttributeKey, id> *attributes = [NSFileManager.defaultManager attributesOfItemAtPath:path error:nil];
    if (attributes == nil || ![attributes.fileType isEqualToString:NSFileTypeRegular]) return AstryxPdfFailure(@"missing-file", [NSString stringWithFormat:@"No file at %@", path.lastPathComponent]);
    PDFDocument *pdf = [[PDFDocument alloc] initWithURL:[NSURL fileURLWithPath:path]];
    if (pdf == nil) return AstryxPdfFailure(@"not-a-pdf", @"Not a PDF document");
    if (pdf.isLocked) return AstryxPdfFailure(@"locked", @"The document needs a password");
    NSInteger pageCount = (NSInteger)pdf.pageCount;
    if (pageIndex >= pageCount) return AstryxPdfPageAnswer(@"error", @"page-out-of-range", [NSString stringWithFormat:@"The document has %ld pages", (long)pageCount], pageCount);
    PDFPage *page = [pdf pageAtIndex:(NSUInteger)pageIndex];
    if (page == nil) return AstryxPdfFailure(@"not-a-pdf", @"The page could not be read");
    if (job.isCancelled) return AstryxPdfCancelled(@"Cancelled");

    // The crop box as the page shows: a quarter turn swaps its sides.
    CGRect box = [page boundsForBox:kPDFDisplayBoxCropBox];
    NSInteger rotation = ((page.rotation % 360) + 360) % 360;
    CGSize points = (rotation == 90 || rotation == 270) ? CGSizeMake(box.size.height, box.size.width) : box.size;
    CGSize pixels = AstryxPdfPagePictureSize(points, maxPixels);
    CGImageRef image = AstryxPdfDrawPage(page, points, pixels);
    if (image == NULL) return AstryxPdfFailure(@"error", [NSString stringWithFormat:@"No memory for a %.0f × %.0f picture", pixels.width, pixels.height]);
    if (job.isCancelled) {
      CGImageRelease(image);
      return AstryxPdfCancelled(@"Cancelled");
    }

    NSString *name = AstryxPdfPageName(path, attributes.fileSize, attributes.fileModificationDate.timeIntervalSince1970, pageIndex, maxPixels);
    NSURL *temporary = AstryxFilesTemporaryURLForName(ns, name);
    if (temporary == nil) {
      CGImageRelease(image);
      return AstryxPdfFailure(@"io", @"The cache folder could not be created");
    }
    // Encoded in memory, then written with the file system's own error (a full volume is `no-space`, as AstryxFiles says).
    NSMutableData *png = [NSMutableData data];
    CGImageDestinationRef destination = CGImageDestinationCreateWithData((__bridge CFMutableDataRef)png, CFSTR("public.png"), 1, NULL);
    BOOL encoded = NO;
    if (destination != NULL) {
      CGImageDestinationAddImage(destination, image, NULL);
      encoded = CGImageDestinationFinalize(destination);
      CFRelease(destination);
    }
    CGImageRelease(image);
    if (!encoded) {
      [NSFileManager.defaultManager removeItemAtURL:temporary error:nil];
      return AstryxPdfFailure(@"error", @"The PNG encoder failed");
    }
    NSError *writeError = nil;
    if (![png writeToURL:temporary options:0 error:&writeError]) {
      [NSFileManager.defaultManager removeItemAtURL:temporary error:nil];
      BOOL full = ([writeError.domain isEqualToString:NSCocoaErrorDomain] && writeError.code == NSFileWriteOutOfSpaceError) || ([writeError.domain isEqualToString:NSPOSIXErrorDomain] && writeError.code == ENOSPC);
      return AstryxPdfFailure(full ? @"no-space" : @"io", @"The picture could not be written");
    }
    if (job.isCancelled) {
      [NSFileManager.defaultManager removeItemAtURL:temporary error:nil];
      return AstryxPdfCancelled(@"Cancelled");
    }
    NSURL *committed = AstryxFilesCommitIfGeneration(ns, generation, temporary, name);
    if (committed == nil) return AstryxPdfCancelled(@"The cache was cleared while the page rendered");
    return @{
      @"status" : @"ok",
      @"reason" : @"",
      @"message" : @"",
      @"uri" : committed.absoluteString,
      @"name" : name,
      @"width" : @((NSInteger)pixels.width),
      @"height" : @((NSInteger)pixels.height),
      @"pageCount" : @(pageCount),
    };
  }
}
