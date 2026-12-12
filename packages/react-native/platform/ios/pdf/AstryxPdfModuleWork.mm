// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxPdfModule on iOS: a PDF page as a picture file
// (src/specs/pdf/NativeAstryxPdfModule.ts; the Android twin is android/…/pdf/AstryxPdfModule.kt).
//
// - `renderPage({requestId, uri, pageIndex, maxPixels})`: the calling runtime's document (`file://`; a Preview project only
//   what it may read, AstryxNamespaceMayReadFile on the symlink-resolved path the render opens, and nothing under the
//   app's `block` override for `pdf`, as the PDF view)
//   drawn by AstryxPdfRenderPage (AstryxPdfPageRenderer.mm: PDFKit, the crop box with the page's rotation, annotations,
//   white behind, the longest side maxPixels) into the runtime's AstryxFiles cache as `pdf-page-<sha256 hex>.png`, renamed
//   into place only if the namespace's cache was not cleared since the render was asked (AstryxFilesCache.h). The calls
//   arrive on AstryxFiles' own queue (methodQueue = AstryxFilesCacheQueue()), so the clear generation is read at a call's
//   entry in the order JavaScript made the calls: a clear called after a render always drops it (a queued render then
//   draws nothing, AstryxPdfRunJob; one in flight is refused at the commit). Renders run one at a time on this module's
//   own serial render queue (one module per runtime), off the main thread.
// - `cancel({requestId})`: answers that render `cancelled` at once (AstryxPdfPageJobs); a queued render then never starts
//   and one in flight stops at its next checkpoint and deletes what it wrote. `not-found` when nothing of that id is
//   unanswered.
// - Teardown (`invalidate`): every unanswered render is answered `unavailable`; queued ones never start.
#import "AstryxPdfModuleWork.h"
#import "AstryxPdfPageRenderer.h"

#import <AstryxPlatform/AstryxCapabilityGate.h>
#import <AstryxPlatform/AstryxFilesCache.h>
#import <AstryxPlatform/AstryxProjectNetworking.h>
#import <AstryxPlatform/AstryxStorageNamespace.h>

static const double kModuleVersion = 1;

static AstryxPdfModuleSeamPdfRenderPageResult *AstryxPdfRenderResult(NSDictionary *answer)
{
  return [[AstryxPdfModuleSeamPdfRenderPageResult alloc] initWithStatus:answer[@"status"] ?: @""
                                                                 reason:answer[@"reason"] ?: @""
                                                                message:answer[@"message"] ?: @""
                                                                    uri:answer[@"uri"] ?: @""
                                                                   name:answer[@"name"] ?: @""
                                                                  width:[answer[@"width"] doubleValue]
                                                                 height:[answer[@"height"] doubleValue]
                                                              pageCount:[answer[@"pageCount"] doubleValue]];
}

@implementation AstryxPdfModuleWork {
  NSString * (^_storageNamespace)(void);
  dispatch_queue_t _renderQueue;
  AstryxPdfPageJobs *_jobs;
}

- (instancetype)initWithStorageNamespace:(NSString * (^)(void))storageNamespace
{
  if (self = [super init]) {
    _storageNamespace = [storageNamespace copy];
    _renderQueue = dispatch_queue_create("org.astryx.platform.pdf.render", dispatch_queue_attr_make_with_qos_class(DISPATCH_QUEUE_SERIAL, QOS_CLASS_UTILITY, 0));
    _jobs = [AstryxPdfPageJobs new];
  }
  return self;
}

- (void)cancelAll
{
  [_jobs cancelAllWithAnswer:AstryxPdfPageAnswer(@"error", @"unavailable", @"The module was torn down", 0)];
}

- (AstryxPdfModuleSeamConstants *)constants
{
  return [[AstryxPdfModuleSeamConstants alloc] initWithVersion:kModuleVersion];
}

- (void)renderPage:(AstryxPdfModuleSeamPdfRenderPageRequest *)request resolve:(void (^)(AstryxPdfModuleSeamPdfRenderPageResult *))resolveResult reject:(AstryxSeamReject)reject
{
  void (^resolve)(NSDictionary *) = ^(NSDictionary *answer) {
    resolveResult(AstryxPdfRenderResult(answer));
  };
  NSString *requestId = request.requestId ?: @"";
  NSString *uri = request.uri ?: @"";
  double pageIndex = request.pageIndex;
  double maxPixels = request.maxPixels;
  if (requestId.length == 0) return resolve(AstryxPdfPageAnswer(@"error", @"invalid-option", @"A requestId", 0));
  if (!(pageIndex >= 0 && pageIndex == floor(pageIndex) && pageIndex <= (double)NSIntegerMax)) return resolve(AstryxPdfPageAnswer(@"error", @"invalid-option", @"pageIndex: a whole number from 0", 0));
  if (!(maxPixels >= 1 && maxPixels == floor(maxPixels) && maxPixels <= (double)NSIntegerMax)) return resolve(AstryxPdfPageAnswer(@"error", @"invalid-option", @"maxPixels: a whole number from 1", 0));
  NSURL *url = [NSURL URLWithString:uri];
  if (url == nil || !url.isFileURL) return resolve(AstryxPdfPageAnswer(@"error", @"invalid-option", @"A file:// URI", 0));
  NSString *ns = _storageNamespace();
  // The path the render opens, symlinks resolved: the project check below reads this one, not the URI as given.
  NSURL *resolved = url.URLByResolvingSymlinksInPath;
  // A Preview project: the pdf decision first (the app's `block` override), then only its own files, as the PDF view opens them.
  if (![ns isEqualToString:@"app"]) {
    if (AstryxCapabilityBlocked(@"pdf", ns)) return resolve(AstryxPdfPageAnswer(@"error", @"not-allowed", @"PDF documents are not allowed for this Preview project", 0));
    if (!AstryxNamespaceMayReadFile(ns, resolved)) return resolve(AstryxPdfPageAnswer(@"error", @"not-allowed", @"This project may not read that file", 0));
  }
  AstryxPdfPageJob *job = [_jobs startWithRequestId:requestId answer:^(NSDictionary *answer) {
    resolve(answer);
  }];
  if (job == nil) return resolve(AstryxPdfPageAnswer(@"error", @"invalid-option", @"A render of that requestId is still running", 0));
  // Read at the call's entry, on AstryxFiles' queue in JavaScript's call order: a clear called after this render drops it.
  uint64_t generation = AstryxFilesCacheGeneration(ns);
  NSInteger page = (NSInteger)pageIndex;
  NSInteger pixels = (NSInteger)maxPixels;
  dispatch_async(_renderQueue, ^{
    if (job.isCancelled) return;
    [job settle:AstryxPdfRunJob(job, resolved, page, pixels, ns, generation)];
  });
}

- (void)cancel:(AstryxPdfModuleSeamPdfCancelRequest *)request resolve:(void (^)(AstryxPdfModuleSeamPdfCancelResult *))resolve reject:(AstryxSeamReject)reject
{
  NSString *requestId = request.requestId ?: @"";
  if ([_jobs cancelRequestId:requestId answer:AstryxPdfPageAnswer(@"cancelled", @"cancelled", @"Cancelled", 0)]) {
    resolve([[AstryxPdfModuleSeamPdfCancelResult alloc] initWithStatus:@"ok" reason:@"" message:@""]);
  } else {
    resolve([[AstryxPdfModuleSeamPdfCancelResult alloc] initWithStatus:@"error" reason:@"not-found" message:[NSString stringWithFormat:@"No render %@", requestId]]);
  }
}

@end
