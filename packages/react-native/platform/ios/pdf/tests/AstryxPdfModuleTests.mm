// Copyright (c) Meta Platforms, Inc. and affiliates.

// XCTest of AstryxPdfModule's pure parts (AstryxPdfPageRenderer.mm; the Android twins are PdfPageJobsTest.kt): a page drawn
// into the namespace's AstryxFiles cache — size, orientation (a quarter-turned page), white behind transparent content,
// the same name for the same request — the document's reasons (missing, not a PDF, locked, page out of range), and
// cancellation: a render answered once, a cancel answering at once (before or during the render, whose late result is
// dropped), a cancelled render leaving no file, and a cache clear while it ran dropping its picture (the clear generation).
#import <XCTest/XCTest.h>

#import <ImageIO/ImageIO.h>
#import <PDFKit/PDFKit.h>
#import <UIKit/UIKit.h>

#import <AstryxPlatform/AstryxFilesCache.h>
#import <AstryxPlatform/AstryxProjectNetworking.h>
#import "AstryxPdfPageRenderer.h"

@interface AstryxPdfModuleTests : XCTestCase
@end

@implementation AstryxPdfModuleTests {
  NSString *_ns;
  NSURL *_folder;
}

- (void)setUp
{
  _ns = [@"pdf-test-" stringByAppendingString:NSUUID.UUID.UUIDString.lowercaseString];
  _folder = [NSFileManager.defaultManager.temporaryDirectory URLByAppendingPathComponent:_ns isDirectory:YES];
  [NSFileManager.defaultManager createDirectoryAtURL:_folder withIntermediateDirectories:YES attributes:nil error:nil];
}

- (void)tearDown
{
  [NSFileManager.defaultManager removeItemAtURL:_folder error:nil];
  [NSFileManager.defaultManager removeItemAtURL:AstryxFilesCacheDirectoryForNamespace(_ns) error:nil];
}

/** A US Letter PDF (612 × 792 points) of `pages` pages, each with a red top-left quarter and nothing else (transparent). */
- (NSURL *)letterPdfNamed:(NSString *)name pages:(NSInteger)pages
{
  UIGraphicsPDFRenderer *renderer = [[UIGraphicsPDFRenderer alloc] initWithBounds:CGRectMake(0, 0, 612, 792)];
  NSData *data = [renderer PDFDataWithActions:^(UIGraphicsPDFRendererContext *context) {
    for (NSInteger i = 0; i < pages; i++) {
      [context beginPage];
      [UIColor.redColor setFill];
      UIRectFill(CGRectMake(0, 0, 306, 396));
    }
  }];
  NSURL *url = [_folder URLByAppendingPathComponent:name];
  XCTAssertTrue([data writeToURL:url atomically:YES]);
  return url;
}

/** The RGBA of the picture at `url` at (x, y), y from the top. */
- (NSArray<NSNumber *> *)pixelOf:(NSString *)uri x:(size_t)x y:(size_t)y
{
  CGImageSourceRef source = CGImageSourceCreateWithURL((__bridge CFURLRef)[NSURL URLWithString:uri], NULL);
  XCTAssertTrue(source != NULL);
  CGImageRef image = CGImageSourceCreateImageAtIndex(source, 0, NULL);
  CFRelease(source);
  size_t width = CGImageGetWidth(image);
  size_t height = CGImageGetHeight(image);
  NSMutableData *bytes = [NSMutableData dataWithLength:width * height * 4];
  CGColorSpaceRef space = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  CGContextRef context = CGBitmapContextCreate(bytes.mutableBytes, width, height, 8, width * 4, space, (CGBitmapInfo)kCGImageAlphaPremultipliedLast | kCGBitmapByteOrder32Big);
  CGColorSpaceRelease(space);
  CGContextDrawImage(context, CGRectMake(0, 0, width, height), image);
  CGContextRelease(context);
  CGImageRelease(image);
  // A bitmap context's memory starts at the top row.
  const uint8_t *p = (const uint8_t *)bytes.bytes + (y * width + x) * 4;
  return @[ @(p[0]), @(p[1]), @(p[2]), @(p[3]) ];
}

- (BOOL)isRed:(NSArray<NSNumber *> *)rgba
{
  return rgba[0].intValue > 200 && rgba[1].intValue < 60 && rgba[2].intValue < 60;
}

- (BOOL)isWhite:(NSArray<NSNumber *> *)rgba
{
  return rgba[0].intValue > 240 && rgba[1].intValue > 240 && rgba[2].intValue > 240;
}

/** The namespace's cache folder's names, hidden ones included (a temporary file left behind would show). */
- (NSArray<NSString *> *)cacheNames
{
  return [NSFileManager.defaultManager contentsOfDirectoryAtPath:AstryxFilesCacheDirectoryForNamespace(_ns).path error:nil] ?: @[];
}

- (void)testAPageIsAPngInTheNamespacesCacheWithItsLongestSideAtMaxPixels
{
  NSURL *pdf = [self letterPdfNamed:@"letter.pdf" pages:3];
  NSDictionary *answer = AstryxPdfRenderPage(pdf, 1, 640, _ns, AstryxFilesCacheGeneration(_ns), nil);
  XCTAssertEqualObjects(answer[@"status"], @"ok", @"%@", answer);
  XCTAssertEqualObjects(answer[@"width"], @495);
  XCTAssertEqualObjects(answer[@"height"], @640);
  XCTAssertEqualObjects(answer[@"pageCount"], @3);
  NSString *name = answer[@"name"];
  XCTAssertTrue([name hasPrefix:@"pdf-page-"] && [name hasSuffix:@".png"] && name.length == 9 + 64 + 4, @"%@", name);
  NSURL *file = [NSURL URLWithString:answer[@"uri"]];
  XCTAssertEqualObjects(file.URLByStandardizingPath.path, [AstryxFilesCacheDirectoryForNamespace(_ns) URLByAppendingPathComponent:name].URLByStandardizingPath.path);
  // The page as it shows: red top-left quarter, white (paper) where the page drew nothing.
  XCTAssertTrue([self isRed:[self pixelOf:answer[@"uri"] x:120 y:160]]);
  XCTAssertTrue([self isWhite:[self pixelOf:answer[@"uri"] x:370 y:480]]);
  XCTAssertTrue([self isWhite:[self pixelOf:answer[@"uri"] x:370 y:160]]);
  // Only the picture is left in the folder (no temporary file).
  XCTAssertEqualObjects([self cacheNames], @[ name ]);
  // The same request lands on the same file; another page or size is another file.
  XCTAssertEqualObjects(AstryxPdfRenderPage(pdf, 1, 640, _ns, AstryxFilesCacheGeneration(_ns), nil)[@"name"], name);
  XCTAssertNotEqualObjects(AstryxPdfRenderPage(pdf, 2, 640, _ns, AstryxFilesCacheGeneration(_ns), nil)[@"name"], name);
  XCTAssertNotEqualObjects(AstryxPdfRenderPage(pdf, 1, 320, _ns, AstryxFilesCacheGeneration(_ns), nil)[@"name"], name);
}

- (void)testAQuarterTurnedPageIsDrawnAsItShows
{
  NSURL *plain = [self letterPdfNamed:@"plain.pdf" pages:1];
  PDFDocument *document = [[PDFDocument alloc] initWithURL:plain];
  [document pageAtIndex:0].rotation = 90;
  NSURL *turned = [_folder URLByAppendingPathComponent:@"turned.pdf"];
  XCTAssertTrue([document writeToURL:turned]);
  NSDictionary *answer = AstryxPdfRenderPage(turned, 0, 640, _ns, AstryxFilesCacheGeneration(_ns), nil);
  XCTAssertEqualObjects(answer[@"status"], @"ok", @"%@", answer);
  // Landscape now, and the red top-left quarter turned clockwise to the top right.
  XCTAssertEqualObjects(answer[@"width"], @640);
  XCTAssertEqualObjects(answer[@"height"], @495);
  XCTAssertTrue([self isRed:[self pixelOf:answer[@"uri"] x:480 y:120]]);
  XCTAssertTrue([self isWhite:[self pixelOf:answer[@"uri"] x:160 y:120]]);
  XCTAssertTrue([self isWhite:[self pixelOf:answer[@"uri"] x:480 y:370]]);
}

- (void)testThePageIsItsCropBoxAndEveryQuarterTurnShowsAsTheViewerShowsIt
{
  // A crop box of the red top-left quarter: the picture is that quarter alone, at the full size.
  PDFDocument *cropped = [[PDFDocument alloc] initWithURL:[self letterPdfNamed:@"plain.pdf" pages:1]];
  [[cropped pageAtIndex:0] setBounds:CGRectMake(0, 396, 306, 396) forBox:kPDFDisplayBoxCropBox];
  NSURL *crop = [_folder URLByAppendingPathComponent:@"crop.pdf"];
  XCTAssertTrue([cropped writeToURL:crop]);
  NSDictionary *quarter = AstryxPdfRenderPage(crop, 0, 640, _ns, AstryxFilesCacheGeneration(_ns), nil);
  XCTAssertEqualObjects(quarter[@"width"], @495);
  XCTAssertEqualObjects(quarter[@"height"], @640);
  XCTAssertTrue([self isRed:[self pixelOf:quarter[@"uri"] x:10 y:10]]);
  XCTAssertTrue([self isRed:[self pixelOf:quarter[@"uri"] x:485 y:630]]);
  // Half and three-quarter turns: the red quarter at the bottom right, then the bottom left.
  for (NSNumber *turn in @[ @180, @270 ]) {
    PDFDocument *document = [[PDFDocument alloc] initWithURL:[self letterPdfNamed:@"plain.pdf" pages:1]];
    [document pageAtIndex:0].rotation = turn.integerValue;
    NSURL *url = [_folder URLByAppendingPathComponent:[NSString stringWithFormat:@"turn-%@.pdf", turn]];
    XCTAssertTrue([document writeToURL:url]);
    NSDictionary *answer = AstryxPdfRenderPage(url, 0, 640, _ns, AstryxFilesCacheGeneration(_ns), nil);
    size_t w = (size_t)[answer[@"width"] integerValue];
    size_t h = (size_t)[answer[@"height"] integerValue];
    BOOL half = turn.integerValue == 180;
    XCTAssertEqual(w, half ? (size_t)495 : (size_t)640);
    XCTAssertTrue([self isRed:[self pixelOf:answer[@"uri"] x:(half ? 3 * w / 4 : w / 4) y:3 * h / 4]], @"%@", turn);
    XCTAssertTrue([self isWhite:[self pixelOf:answer[@"uri"] x:(half ? w / 4 : 3 * w / 4) y:h / 4]], @"%@", turn);
  }
}

- (void)testAProjectsSymlinkToAnAppFileIsRefused
{
  // The module gates a namespaced runtime on the symlink-resolved path it opens (AstryxNamespaceMayReadFile resolves too):
  // a link inside the project's own cache folder that points at an app file (here: a file outside every folder the
  // project may read) is refused; the project's own real file is allowed.
  NSURL *appFile = [self letterPdfNamed:@"app-private.pdf" pages:1];
  NSURL *ownCache = AstryxFilesCacheDirectoryForNamespace(_ns);
  XCTAssertTrue([NSFileManager.defaultManager createDirectoryAtURL:ownCache withIntermediateDirectories:YES attributes:nil error:nil]);
  NSURL *link = [ownCache URLByAppendingPathComponent:@"looks-own.pdf"];
  XCTAssertTrue([NSFileManager.defaultManager createSymbolicLinkAtURL:link withDestinationURL:appFile error:nil]);
  XCTAssertFalse(AstryxNamespaceMayReadFile(_ns, link));
  XCTAssertFalse(AstryxNamespaceMayReadFile(_ns, link.URLByResolvingSymlinksInPath));
  NSURL *own = [ownCache URLByAppendingPathComponent:@"own.pdf"];
  XCTAssertTrue([NSFileManager.defaultManager copyItemAtURL:appFile toURL:own error:nil]);
  XCTAssertTrue(AstryxNamespaceMayReadFile(_ns, own));
  // The app's runtime reads any of its files.
  XCTAssertTrue(AstryxNamespaceMayReadFile(@"app", link));
}

- (void)testTheDocumentsReasons
{
  NSURL *pdf = [self letterPdfNamed:@"two.pdf" pages:2];
  NSDictionary *outOfRange = AstryxPdfRenderPage(pdf, 2, 64, _ns, 0, nil);
  XCTAssertEqualObjects(outOfRange[@"reason"], @"page-out-of-range");
  XCTAssertEqualObjects(outOfRange[@"pageCount"], @2);
  XCTAssertEqualObjects(AstryxPdfRenderPage([_folder URLByAppendingPathComponent:@"none.pdf"], 0, 64, _ns, 0, nil)[@"reason"], @"missing-file");
  XCTAssertEqualObjects(AstryxPdfRenderPage(_folder, 0, 64, _ns, 0, nil)[@"reason"], @"missing-file");
  NSURL *text = [_folder URLByAppendingPathComponent:@"text.pdf"];
  [@"not a pdf at all" writeToURL:text atomically:YES encoding:NSUTF8StringEncoding error:nil];
  XCTAssertEqualObjects(AstryxPdfRenderPage(text, 0, 64, _ns, 0, nil)[@"reason"], @"not-a-pdf");
  PDFDocument *document = [[PDFDocument alloc] initWithURL:pdf];
  NSURL *locked = [_folder URLByAppendingPathComponent:@"locked.pdf"];
  NSDictionary<PDFDocumentWriteOption, id> *passwords = @{PDFDocumentUserPasswordOption : @"user", PDFDocumentOwnerPasswordOption : @"owner"};
  XCTAssertTrue([document writeToURL:locked withOptions:passwords]);
  XCTAssertEqualObjects(AstryxPdfRenderPage(locked, 0, 64, _ns, 0, nil)[@"reason"], @"locked");
  XCTAssertEqualObjects(AstryxPdfRenderPage([NSURL URLWithString:@"https://example.com/a.pdf"], 0, 64, _ns, 0, nil)[@"reason"], @"invalid-option");
  XCTAssertEqualObjects(AstryxPdfRenderPage(pdf, 0, 0, _ns, 0, nil)[@"reason"], @"invalid-option");
  XCTAssertEqualObjects([self cacheNames], @[]);
}

- (void)testACancelledRenderLeavesNothing
{
  NSURL *pdf = [self letterPdfNamed:@"letter.pdf" pages:1];
  AstryxPdfPageJobs *jobs = [AstryxPdfPageJobs new];
  NSMutableArray<NSDictionary *> *answers = [NSMutableArray array];
  AstryxPdfPageJob *job = [jobs startWithRequestId:@"r1" answer:^(NSDictionary *answer) {
    [answers addObject:answer];
  }];
  XCTAssertTrue([jobs cancelRequestId:@"r1" answer:AstryxPdfPageAnswer(@"cancelled", @"cancelled", @"Cancelled", 0)]);
  XCTAssertEqualObjects(answers.firstObject[@"status"], @"cancelled");
  NSDictionary *late = AstryxPdfRenderPage(pdf, 0, 640, _ns, AstryxFilesCacheGeneration(_ns), job);
  XCTAssertEqualObjects(late[@"status"], @"cancelled");
  XCTAssertFalse([job settle:late]);
  XCTAssertEqual(answers.count, (NSUInteger)1);
  XCTAssertEqualObjects([self cacheNames], @[]);
}

- (void)testACacheClearWhileTheRenderRanDropsThePicture
{
  NSURL *pdf = [self letterPdfNamed:@"letter.pdf" pages:1];
  uint64_t asked = AstryxFilesCacheGeneration(_ns);
  // A sign-out's clear lands while the render runs.
  AstryxFilesBumpCacheGeneration(_ns);
  NSDictionary *answer = AstryxPdfRenderPage(pdf, 0, 640, _ns, asked, nil);
  XCTAssertEqualObjects(answer[@"status"], @"cancelled", @"%@", answer);
  XCTAssertEqualObjects([self cacheNames], @[]);
  // Asked after the clear: written.
  XCTAssertEqualObjects(AstryxPdfRenderPage(pdf, 0, 640, _ns, AstryxFilesCacheGeneration(_ns), nil)[@"status"], @"ok");
}

- (void)testAClearWhileARenderWaitsInTheQueueDrawsNothing
{
  // As the module runs it: the call's entry reads the generation on AstryxFiles' queue (its methodQueue), the render
  // waits behind another on the render queue, and a clear called after the render bumps the generation on that same
  // AstryxFiles queue (clearCache does) — the queued render then draws nothing and leaves nothing.
  NSURL *pdf = [self letterPdfNamed:@"letter.pdf" pages:1];
  NSString *ns = _ns;
  dispatch_queue_t render = dispatch_queue_create("pdf-test-render-queue", DISPATCH_QUEUE_SERIAL);
  dispatch_semaphore_t hold = dispatch_semaphore_create(0);
  dispatch_async(render, ^{
    dispatch_semaphore_wait(hold, dispatch_time(DISPATCH_TIME_NOW, 5 * NSEC_PER_SEC));
  });
  __block uint64_t asked = 0;
  dispatch_sync(AstryxFilesCacheQueue(), ^{
    asked = AstryxFilesCacheGeneration(ns);
  });
  AstryxPdfPageJobs *jobs = [AstryxPdfPageJobs new];
  __block NSDictionary *answer = nil;
  dispatch_semaphore_t done = dispatch_semaphore_create(0);
  AstryxPdfPageJob *job = [jobs startWithRequestId:@"queued" answer:^(NSDictionary *a) {
    answer = a;
    dispatch_semaphore_signal(done);
  }];
  uint64_t generation = asked;
  dispatch_async(render, ^{
    if (job.isCancelled) return;
    [job settle:AstryxPdfRunJob(job, pdf, 0, 640, ns, generation)];
  });
  dispatch_sync(AstryxFilesCacheQueue(), ^{
    AstryxFilesBumpCacheGeneration(ns);
  });
  dispatch_semaphore_signal(hold);
  XCTAssertEqual(dispatch_semaphore_wait(done, dispatch_time(DISPATCH_TIME_NOW, 10 * NSEC_PER_SEC)), 0L);
  XCTAssertEqualObjects(answer[@"status"], @"cancelled", @"%@", answer);
  XCTAssertTrue([answer[@"message"] containsString:@"before the page rendered"], @"%@", answer);
  XCTAssertEqualObjects([self cacheNames], @[]);
  // A render asked after the clear draws.
  __block uint64_t after = 0;
  dispatch_sync(AstryxFilesCacheQueue(), ^{
    after = AstryxFilesCacheGeneration(ns);
  });
  XCTAssertEqualObjects(AstryxPdfRunJob(nil, pdf, 0, 640, ns, after)[@"status"], @"ok");
}

- (void)testARenderIsAnsweredOnceAndACancelAnswersAtOnceWhileItRuns
{
  AstryxPdfPageJobs *jobs = [AstryxPdfPageJobs new];
  NSMutableArray<NSString *> *answers = [NSMutableArray array];
  AstryxPdfPageJob *job = [jobs startWithRequestId:@"busy" answer:^(NSDictionary *answer) {
    @synchronized(answers) {
      [answers addObject:answer[@"status"]];
    }
  }];
  XCTAssertNil([jobs startWithRequestId:@"busy" answer:^(NSDictionary *answer) {}]);
  XCTAssertEqual(jobs.pendingCount, (NSUInteger)1);
  dispatch_semaphore_t started = dispatch_semaphore_create(0);
  dispatch_semaphore_t cancelled = dispatch_semaphore_create(0);
  dispatch_semaphore_t done = dispatch_semaphore_create(0);
  __block BOOL sawFlag = NO;
  dispatch_async(dispatch_queue_create("pdf-test-render", DISPATCH_QUEUE_SERIAL), ^{
    dispatch_semaphore_signal(started);
    dispatch_semaphore_wait(cancelled, dispatch_time(DISPATCH_TIME_NOW, 5 * NSEC_PER_SEC));
    sawFlag = job.isCancelled;
    [job settle:@{@"status" : sawFlag ? @"discarded" : @"ok"}];
    dispatch_semaphore_signal(done);
  });
  dispatch_semaphore_wait(started, dispatch_time(DISPATCH_TIME_NOW, 5 * NSEC_PER_SEC));
  XCTAssertTrue([jobs cancelRequestId:@"busy" answer:@{@"status" : @"cancelled"}]);
  // Answered before the render finished.
  @synchronized(answers) {
    XCTAssertEqualObjects(answers, @[ @"cancelled" ]);
  }
  dispatch_semaphore_signal(cancelled);
  XCTAssertEqual(dispatch_semaphore_wait(done, dispatch_time(DISPATCH_TIME_NOW, 5 * NSEC_PER_SEC)), 0L);
  XCTAssertTrue(sawFlag);
  @synchronized(answers) {
    XCTAssertEqualObjects(answers, @[ @"cancelled" ]);
  }
  XCTAssertEqual(jobs.pendingCount, (NSUInteger)0);
  XCTAssertFalse([jobs cancelRequestId:@"busy" answer:@{@"status" : @"cancelled"}]);
  // The teardown answers whatever is left.
  NSMutableArray<NSString *> *left = [NSMutableArray array];
  [jobs startWithRequestId:@"a" answer:^(NSDictionary *answer) {
    [left addObject:answer[@"reason"]];
  }];
  [jobs cancelAllWithAnswer:@{@"reason" : @"unavailable"}];
  XCTAssertEqualObjects(left, @[ @"unavailable" ]);
}

- (void)testThePicturesSize
{
  XCTAssertTrue(CGSizeEqualToSize(AstryxPdfPagePictureSize(CGSizeMake(612, 792), 640), CGSizeMake(495, 640)));
  XCTAssertTrue(CGSizeEqualToSize(AstryxPdfPagePictureSize(CGSizeMake(792, 612), 640), CGSizeMake(640, 495)));
  XCTAssertTrue(CGSizeEqualToSize(AstryxPdfPagePictureSize(CGSizeMake(100, 100), 1280), CGSizeMake(1280, 1280)));
  XCTAssertTrue(CGSizeEqualToSize(AstryxPdfPagePictureSize(CGSizeMake(10000, 1), 640), CGSizeMake(640, 1)));
  XCTAssertTrue(CGSizeEqualToSize(AstryxPdfPagePictureSize(CGSizeMake(0, NAN), 640), CGSizeMake(640, 640)));
}

@end
