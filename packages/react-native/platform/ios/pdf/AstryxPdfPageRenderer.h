// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxPdfModule's pure parts (ios/pdf/AstryxPdfModule.mm; XCTest:
// ios/pdf/tests/AstryxPdfModuleTests.mm; the Android twins are PdfPageJobs.kt and AstryxPdfModule.kt): the renders in
// flight, each answered exactly once — by its result, by a cancel (at once, whatever the render is doing: a queued
// render then never starts and one in flight discards its picture at its next checkpoint), or by the module's teardown
// — and the render itself, which draws one page of a local PDF into the namespace's AstryxFiles cache. No React here,
// so the tests run it directly.
#import <CoreGraphics/CoreGraphics.h>
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

/** One render the caller named by its requestId. The render reads `isCancelled` at its checkpoints. */
@interface AstryxPdfPageJob : NSObject
@property (nonatomic, readonly, copy) NSString *requestId;
@property (atomic, readonly) BOOL isCancelled;
/** Sends the answer once and forgets the job; a later answer is dropped. YES when this one went out. */
- (BOOL)settle:(NSDictionary *)answer;
@end

/** A module's renders not yet answered, by requestId. Any thread. */
@interface AstryxPdfPageJobs : NSObject
/** A new render; nil while another of that id is unanswered (the module answers invalid-option). */
- (nullable AstryxPdfPageJob *)startWithRequestId:(NSString *)requestId answer:(void (^)(NSDictionary *answer))answer;
/** Flags the render and answers it `cancelled` now; NO when nothing of that id is unanswered. */
- (BOOL)cancelRequestId:(NSString *)requestId answer:(NSDictionary *)cancelled;
/** Cancels every unanswered render with `answer` (the module's teardown). */
- (void)cancelAllWithAnswer:(NSDictionary *)answer;
/** Renders not yet answered. */
- (NSUInteger)pendingCount;
@end

/** The picture's size in pixels for a page of `points` (rotation applied): its longest side `maxPixels`, aspect kept, each side ≥ 1. */
FOUNDATION_EXPORT CGSize AstryxPdfPagePictureSize(CGSize points, NSInteger maxPixels);

/**
 * The picture's AstryxFiles cache name, `pdf-page-<sha256 hex>.png`, from the document's identity (its resolved path, size
 * and modification time), the page and maxPixels: the same request lands on the same file, a changed document on a new one.
 */
FOUNDATION_EXPORT NSString *AstryxPdfPageName(NSString *path, unsigned long long size, NSTimeInterval modified, NSInteger pageIndex, NSInteger maxPixels);

/** A render's answer in the spec's shape (`status`, `reason`, `message`, `uri`, `name`, `width`, `height`, `pageCount`). */
FOUNDATION_EXPORT NSDictionary *AstryxPdfPageAnswer(NSString *status, NSString *reason, NSString *message, NSInteger pageCount);

/**
 * Draws page `pageIndex` of the PDF at `document` (a `file://` URL) as a PNG in `ns`'s AstryxFiles cache and answers it:
 * the crop box with the page's rotation applied (PDFKit, annotations included), its longest side `maxPixels`, white behind
 * transparent content, written to a hidden temporary file and renamed into place only if the namespace's cache generation
 * is still `generation` (else `cancelled`, nothing left). `job` (may be nil) is checked between the steps: once it is
 * cancelled the render stops and deletes what it wrote. Reasons: `invalid-option`, `missing-file`, `not-a-pdf`, `locked`,
 * `page-out-of-range` (with `pageCount`), `no-space`, `io`, `error` (no memory for the picture). Any thread but main.
 */
FOUNDATION_EXPORT NSDictionary *AstryxPdfRenderPage(NSURL *document, NSInteger pageIndex, NSInteger maxPixels, NSString *ns, uint64_t generation, AstryxPdfPageJob *_Nullable job);

/**
 * A queued render when it reaches the front of the module's render queue: a namespace whose cache was cleared since the
 * render was asked (`generation`, read at the call's entry on AstryxFiles' queue) draws nothing and answers `cancelled`;
 * otherwise AstryxPdfRenderPage. The module settles `job` with the answer (a job already cancelled is not run).
 */
FOUNDATION_EXPORT NSDictionary *AstryxPdfRunJob(AstryxPdfPageJob *_Nullable job, NSURL *document, NSInteger pageIndex, NSInteger maxPixels, NSString *ns, uint64_t generation);

NS_ASSUME_NONNULL_END
