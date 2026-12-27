// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxFiles: files in the app's cache, and a file saved or shared through the system.
//
// Cache: `<Caches>/AstryxFiles/<namespace>/<name>` (AstryxStorageNamespace: a namespaced runtime writes only its own
// folder). A name is one path component (no `/`, not starting with a dot); data is UTF-8 text or base64. iOS may remove cache
// files when the device runs low on space, never while the app runs; keep data that must last in AstryxStorage.
//
// Export (`exportFile`), presented from the calling surface (AstryxPresenterForSurface with the request's root tag):
// - `save`: UIDocumentPickerViewController for exporting a copy (iOS 14+): the person picks a folder in Files (On My
//   iPhone, iCloud Drive, a provider); resolves `saved` with the copy's URL, or `cancelled`.
// - `share`: UIActivityViewController with the file: AirDrop, Messages, Mail, Save to Files, other apps; resolves
//   `shared` with `isCompleted: true` when an activity completed, else `cancelled` (Android resolves `shared` once its
//   chooser opened and leaves `isCompleted` out: JavaScript's `ShareResult.isCompleted` is null there). On iPad it
//   anchors at the bottom centre of the presenter.
// A `name` other than the source's own makes a renamed copy in tmp first (the picker and the share sheet use the file's
// name). One export at a time (`busy`). The source must be a `file://` URL that exists (`missing-file`).
//
// The cache as a directory (version 2): `downloadToCache` fetches a URL with NSURLSession into the cache (a download
// task: the body goes to disk, never through memory or the bridge), replacing a file of the same name only once the
// download completed. Writes, reads and downloads set a file's modification date, which serves as its last use:
// `listCache` lists most recently used first and `trimCache` removes the least recently used until the app's budget
// (`maxBytes`) and age limit (`maxAgeMs`) hold. Every cache change runs on the module's serial queue.
// Downloads use the calling runtime's namespace configuration (AstryxSessionConfigurationForNamespace): the app's shared
// cookie store for the app, a namespaced runtime's own jar for a project (AstryxProjectNetworking.mm).
//
// Bounded, cancellable downloads (version 3), on one delegate session per namespace (AstryxDownloadCenter below):
// - Redirects follow AstryxCrossOriginRule (network/): built from the original request's headers, so a cross-origin
//   hop drops Authorization, Proxy-Authorization, an explicit Cookie and every header outside the safe list (Foundation
//   would copy them all); https -> http refused; at most 20 hops; `redirect: same-origin | error` refuse sooner. A
//   refused redirect resolves `redirect` with the 3xx status.
// - `credentials`: `omit` (default) sets HTTPShouldHandleCookies off (no cookie sent or stored), `include` uses the
//   namespace's jar on every hop.
// - `timeoutMs`: the request's inactivity timeout (default 60 000) -> `timeout`.
// - `downloadId`: `cancelDownload` cancels it (-> `cancelled`; only from the runtime that started it); with
//   `reportsProgress` the module emits `onDownloadProgress` at most every 100 ms and once at the end.
// - A server asking for a TLS client certificate gets the namespace's identity bound to its host (as the project
//   networking handler does), else none.
//
// Bundled assets (version 4): `readBundledAsset` reads a file the running bundle ships (AstryxBundledAsset.mm: the app's
// package and its file bundle's `assets/` folder for the app; for a namespaced runtime only what it brought itself), off
// the module's queue so a large asset does not hold the cache calls.
//
// The work is AstryxFilesService (AstryxFilesService.h): the engine-neutral AstryxFilesModule, with no React Native type,
// that another engine creates and calls directly. The Turbo Native Module (AstryxFiles.mm) converts each call to
// the seam's records on the same queue, forwards it, and turns the records back into the payloads it always resolved.
#import "AstryxFilesTesting.h"
#import "AstryxFilesService.h"
#import "AstryxBundledAsset.h"
#import "AstryxPlatformRegistry.h"
#import "AstryxFilesCache.h"
#import "AstryxLogRedaction.h"
#import "AstryxStorageNamespace.h"
#import "AstryxProjectNetworking.h"
#import "AstryxCrossOriginRule.h"
#import "AstryxSurfacePresenter.h"
#import "AstryxViewControllerBoundary.h"

#import <UIKit/UIKit.h>
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>
#import <os/lock.h>
#import <os/log.h>
#import <stdio.h>
#import <type_traits>
#import <unistd.h>

static const double kModuleVersion = 1;

static dispatch_queue_t AstryxFilesQueue(void)
{
  static dispatch_queue_t queue;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    queue = dispatch_queue_create("org.astryx.platform.files", DISPATCH_QUEUE_SERIAL);
  });
  return queue;
}

#pragma mark - Clear generations (AstryxFilesCache.h)

// Each namespace's count of cache clears this process has seen, and the lock both the bump and the commit take (rule H1:
// per-namespace; the counter carries no data of the namespace's).
static os_unfair_lock gGenerationLock = OS_UNFAIR_LOCK_INIT;
static NSMutableDictionary<NSString *, NSNumber *> *gGenerations;

/** Under gGenerationLock. */
static uint64_t AstryxGenerationLocked(NSString *ns)
{
  return [gGenerations[ns] unsignedLongLongValue];
}

dispatch_queue_t AstryxFilesCacheQueue(void)
{
  return AstryxFilesQueue();
}

NSURL *AstryxFilesCacheDirectoryForNamespace(NSString *ns)
{
  NSURL *caches = [NSFileManager.defaultManager URLsForDirectory:NSCachesDirectory inDomains:NSUserDomainMask].firstObject;
  return [[caches URLByAppendingPathComponent:@"AstryxFiles" isDirectory:YES] URLByAppendingPathComponent:ns isDirectory:YES];
}

uint64_t AstryxFilesCacheGeneration(NSString *ns)
{
  os_unfair_lock_lock(&gGenerationLock);
  uint64_t value = AstryxGenerationLocked(ns);
  os_unfair_lock_unlock(&gGenerationLock);
  return value;
}

void AstryxFilesBumpCacheGeneration(NSString *ns)
{
  os_unfair_lock_lock(&gGenerationLock);
  if (gGenerations == nil) gGenerations = [NSMutableDictionary new];
  gGenerations[ns] = @(AstryxGenerationLocked(ns) + 1);
  os_unfair_lock_unlock(&gGenerationLock);
}

NSURL *_Nullable AstryxFilesTemporaryURLForName(NSString *ns, NSString *name)
{
  NSURL *directory = AstryxFilesCacheDirectoryForNamespace(ns);
  if (![NSFileManager.defaultManager createDirectoryAtURL:directory withIntermediateDirectories:YES attributes:nil error:nil]) return nil;
  NSString *hidden = [NSString stringWithFormat:@".%@.tmp-%@", name, NSUUID.UUID.UUIDString];
  return [directory URLByAppendingPathComponent:hidden isDirectory:NO];
}

NSURL *_Nullable AstryxFilesCommitIfGeneration(NSString *ns, uint64_t generation, NSURL *temporary, NSString *name)
{
  NSURL *destination = [AstryxFilesCacheDirectoryForNamespace(ns) URLByAppendingPathComponent:name isDirectory:NO];
  BOOL moved = NO;
  os_unfair_lock_lock(&gGenerationLock);
  // rename(2) replaces a file of that name in one step; under the lock, so a clear's bump comes wholly before or after.
  if (AstryxGenerationLocked(ns) == generation) moved = rename(temporary.fileSystemRepresentation, destination.fileSystemRepresentation) == 0;
  os_unfair_lock_unlock(&gGenerationLock);
  if (!moved) {
    unlink(temporary.fileSystemRepresentation);
    return nil;
  }
  return destination;
}

static os_log_t AstryxFilesLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "files");
  });
  return log;
}

static BOOL AstryxValidName(NSString *_Nullable name)
{
  // Not starting with a dot: hidden names are the module's own in-progress downloads (and `.`, `..`).
  return name.length > 0 && ![name hasPrefix:@"."] && ![name containsString:@"/"] && [name rangeOfString:@"\0"].location == NSNotFound;
}

/** Marks a cache file used now (its modification date: the order trimCache evicts in). */
static void AstryxMarkUsed(NSURL *file)
{
  [NSFileManager.defaultManager setAttributes:@{NSFileModificationDate : [NSDate date]} ofItemAtPath:file.path error:nil];
}

/** The default cache name for a download: 16 hex digits of the URL's SHA-256, plus the URL path's extension. */
static NSString *AstryxDownloadName(NSURL *url)
{
  NSString *hash = [AstryxSHA256Hex(url.absoluteString) substringToIndex:16];
  NSString *extension = url.pathExtension.lowercaseString;
  NSCharacterSet *invalid = NSCharacterSet.alphanumericCharacterSet.invertedSet;
  BOOL usable = extension.length > 0 && extension.length <= 8 && [extension rangeOfCharacterFromSet:invalid].location == NSNotFound;
  return usable ? [NSString stringWithFormat:@"%@.%@", hash, extension] : hash;
}

static AstryxFilesSeamDownloadResult *AstryxDownloadFailure(NSString *reason, NSString *_Nullable message, NSInteger httpStatus)
{
  return [[AstryxFilesSeamDownloadResult alloc] initWithStatus:@"error" uri:@"" name:@"" size:0 mimeType:@"" httpStatus:httpStatus reason:reason message:message ?: @""];
}

static AstryxFilesSeamCacheTrimResult *AstryxTrimResult(NSString *status, NSUInteger count, unsigned long long removed, unsigned long long remaining, NSString *reason, NSString *message)
{
  return [[AstryxFilesSeamCacheTrimResult alloc] initWithStatus:status removedCount:count removedBytes:removed remainingBytes:remaining reason:reason ?: @"" message:message ?: @""];
}

static AstryxFilesSeamCacheWriteResult *AstryxWriteResult(NSString *status, NSString *uri, double size, NSString *reason, NSString *_Nullable message)
{
  return [[AstryxFilesSeamCacheWriteResult alloc] initWithStatus:status uri:uri size:size reason:reason message:message ?: @""];
}

static AstryxFilesSeamCacheReadResult *AstryxReadResult(NSString *status, NSString *data, NSString *uri, NSString *reason, NSString *message)
{
  return [[AstryxFilesSeamCacheReadResult alloc] initWithStatus:status data:data uri:uri reason:reason message:message];
}

/** One cache file: name, URL, size and last use. */
@interface AstryxCacheFile : NSObject
@property (nonatomic, copy) NSString *name;
@property (nonatomic, strong) NSURL *url;
@property (nonatomic) unsigned long long size;
@property (nonatomic, strong) NSDate *usedAt;
@end

@implementation AstryxCacheFile
@end

static AstryxFilesSeamExportResult *AstryxExportResult(NSString *status, NSString *_Nullable uri, NSString *_Nullable reason, NSString *_Nullable message)
{
  return [[AstryxFilesSeamExportResult alloc] initWithStatus:status uri:uri ?: @"" isCompleted:nil reason:reason ?: @"" message:message ?: @""];
}

#pragma mark - Downloads (version 3)

/** One running download: what its delegate callbacks need. */
@interface AstryxDownload : NSObject
@property (nonatomic, copy) NSString *downloadId;
@property (nonatomic, copy) NSString *ns;
@property (nonatomic, copy) NSString *name;
@property (nonatomic, strong) NSURL *directory;
@property (nonatomic, copy) void (^resolve)(AstryxFilesSeamDownloadResult *result);
@property (nonatomic, strong) NSURLRequest *current;
@property (nonatomic) AstryxRedirectMode mode;
@property (nonatomic) NSInteger hops;
@property (nonatomic, copy, nullable) NSString *refusal;
@property (nonatomic) NSInteger statusCode;
@property (nonatomic, copy) NSString *mimeType;
@property (nonatomic, strong, nullable) NSURL *staged;
@property (nonatomic, strong, nullable) AstryxFilesSeamDownloadResult *failure;
@property (nonatomic) BOOL reportsProgress;
@property (nonatomic) CFTimeInterval lastProgressAt;
@property (nonatomic, weak) AstryxFilesService *service;
@end

@implementation AstryxDownload
@end

@interface AstryxFilesService ()
- (void)reportProgress:(AstryxDownload *)download received:(int64_t)received total:(int64_t)total;
@end

/** The download sessions (one per namespace) and their delegate: redirects, challenges, progress and completion. */
@interface AstryxDownloadCenter : NSObject <NSURLSessionDownloadDelegate>
+ (instancetype)shared;
- (void)startRequest:(NSURLRequest *)request download:(AstryxDownload *)download;
- (BOOL)isRunning:(NSString *)downloadId ns:(NSString *)ns;
- (BOOL)cancel:(NSString *)downloadId ns:(NSString *)ns;
#if ASTRYX_TEST_SEAMS
- (void)astryx_registerTaskForTesting:(NSURLSessionTask *)task ns:(NSString *)ns;
#endif
@end

static NSString *AstryxDownloadKey(NSString *ns, NSString *downloadId)
{
  return [NSString stringWithFormat:@"%@ %@", ns, downloadId];
}

@implementation AstryxDownloadCenter {
  NSOperationQueue *_queue;
  NSMutableDictionary<NSString *, NSURLSession *> *_sessions;
  NSMapTable<NSURLSessionTask *, AstryxDownload *> *_downloads;
  NSMutableDictionary<NSString *, NSURLSessionTask *> *_byId; // "<namespace> <downloadId>" -> task
}

+ (instancetype)shared
{
  static AstryxDownloadCenter *center;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    center = [AstryxDownloadCenter new];
  });
  return center;
}

- (instancetype)init
{
  if (self = [super init]) {
    _queue = [NSOperationQueue new];
    _queue.maxConcurrentOperationCount = 1;
    _queue.name = @"org.astryx.platform.files.downloads";
    _sessions = [NSMutableDictionary new];
    _downloads = [NSMapTable strongToStrongObjectsMapTable];
    _byId = [NSMutableDictionary new];
  }
  return self;
}

- (NSURLSession *)sessionForNamespace:(NSString *)ns
{
  @synchronized(self) {
    NSURLSession *session = _sessions[ns];
    if (session == nil) {
      session = [NSURLSession sessionWithConfiguration:AstryxSessionConfigurationForNamespace(ns) delegate:self delegateQueue:_queue];
      _sessions[ns] = session;
    }
    return session;
  }
}

#if ASTRYX_TEST_SEAMS
- (void)astryx_registerTaskForTesting:(NSURLSessionTask *)task ns:(NSString *)ns
{
  AstryxDownload *download = [AstryxDownload new];
  download.ns = ns;
  download.current = task.originalRequest;
  @synchronized(self) {
    [_downloads setObject:download forKey:task];
  }
}
#endif

- (void)startRequest:(NSURLRequest *)request download:(AstryxDownload *)download
{
  NSURLSessionDownloadTask *task = [[self sessionForNamespace:download.ns] downloadTaskWithRequest:request];
  @synchronized(self) {
    [_downloads setObject:download forKey:task];
    if (download.downloadId.length > 0) _byId[AstryxDownloadKey(download.ns, download.downloadId)] = task;
  }
  [task resume];
}

- (BOOL)isRunning:(NSString *)downloadId ns:(NSString *)ns
{
  @synchronized(self) {
    return _byId[AstryxDownloadKey(ns, downloadId)] != nil;
  }
}

- (BOOL)cancel:(NSString *)downloadId ns:(NSString *)ns
{
  NSURLSessionTask *task;
  @synchronized(self) {
    task = _byId[AstryxDownloadKey(ns, downloadId)];
  }
  [task cancel];
  return task != nil;
}

- (nullable AstryxDownload *)downloadForTask:(NSURLSessionTask *)task remove:(BOOL)remove
{
  @synchronized(self) {
    AstryxDownload *download = [_downloads objectForKey:task];
    if (remove && download != nil) {
      [_downloads removeObjectForKey:task];
      if (download.downloadId.length > 0) [_byId removeObjectForKey:AstryxDownloadKey(download.ns, download.downloadId)];
    }
    return download;
  }
}

- (void)URLSession:(NSURLSession *)session task:(NSURLSessionTask *)task willPerformHTTPRedirection:(NSHTTPURLResponse *)response newRequest:(NSURLRequest *)request completionHandler:(void (^)(NSURLRequest *_Nullable))completionHandler
{
  AstryxDownload *download = [self downloadForTask:task remove:NO];
  if (download == nil) {
    completionHandler(nil);
    return;
  }
  NSString *refusal = nil;
  NSURLRequest *next = AstryxRedirectNext(download.current, response.statusCode, request, download.mode, download.hops, &refusal);
  if (next == nil) {
    // Not followed: the 3xx response completes the task, which then resolves `redirect`.
    download.refusal = refusal ?: @"The redirect was refused";
    completionHandler(nil);
    return;
  }
  download.hops += 1;
  download.current = next;
  completionHandler(next);
}

- (void)URLSession:(NSURLSession *)session task:(NSURLSessionTask *)task didReceiveChallenge:(NSURLAuthenticationChallenge *)challenge completionHandler:(void (^)(NSURLSessionAuthChallengeDisposition, NSURLCredential *_Nullable))completionHandler
{
  AstryxDownload *download = [self downloadForTask:task remove:NO];
  if (download != nil && [challenge.protectionSpace.authenticationMethod isEqualToString:NSURLAuthenticationMethodClientCertificate]) {
    // The namespace's certificate for the host, from the registered provider (none: no certificate), and only for the
    // host the download was asked for (its original URL): a host a redirect led to gets nothing
    // (AstryxClientCertificatePresentsAtHost).
    BOOL original = AstryxClientCertificatePresentsAtHost(task.originalRequest.URL, challenge.protectionSpace.host, challenge.protectionSpace.port);
    // The app's own downloads (namespace `app`) present nothing, whatever the provider answers for it.
    BOOL serves = ![download.ns isEqualToString:@"app"] && AstryxClientCertificatesServeNamespace(download.ns);
    NSURLCredential *credential = original && serves ? AstryxClientCertificateCredential(download.ns, challenge.protectionSpace.host) : nil;
    completionHandler(credential != nil ? NSURLSessionAuthChallengeUseCredential : NSURLSessionAuthChallengePerformDefaultHandling, credential);
    return;
  }
  completionHandler(NSURLSessionAuthChallengePerformDefaultHandling, nil);
}

- (void)URLSession:(NSURLSession *)session downloadTask:(NSURLSessionDownloadTask *)task didWriteData:(int64_t)bytesWritten totalBytesWritten:(int64_t)totalBytesWritten totalBytesExpectedToWrite:(int64_t)totalBytesExpectedToWrite
{
  AstryxDownload *download = [self downloadForTask:task remove:NO];
  if (download == nil || !download.reportsProgress) return;
  CFTimeInterval now = CACurrentMediaTime();
  if (now - download.lastProgressAt < 0.1) return;
  download.lastProgressAt = now;
  [download.service reportProgress:download received:totalBytesWritten total:totalBytesExpectedToWrite];
}

- (void)URLSession:(NSURLSession *)session downloadTask:(NSURLSessionDownloadTask *)task didFinishDownloadingToURL:(NSURL *)location
{
  AstryxDownload *download = [self downloadForTask:task remove:NO];
  if (download == nil) return;
  NSURLResponse *response = task.response;
  NSInteger statusCode = [response isKindOfClass:NSHTTPURLResponse.class] ? ((NSHTTPURLResponse *)response).statusCode : 0;
  download.statusCode = statusCode;
  download.mimeType = response.MIMEType ?: @"";
  if (download.refusal != nil) {
    download.failure = AstryxDownloadFailure(@"redirect", download.refusal, statusCode);
    return;
  }
  if (statusCode != 0 && (statusCode < 200 || statusCode > 299)) {
    download.failure = AstryxDownloadFailure(@"http", [NSString stringWithFormat:@"HTTP %ld", (long)statusCode], statusCode);
    return;
  }
  NSNumber *size = [location resourceValuesForKeys:@[ NSURLFileSizeKey ] error:nil][NSURLFileSizeKey] ?: @0;
  if (download.reportsProgress) [download.service reportProgress:download received:size.longLongValue total:size.longLongValue];
  // The system deletes `location` when this returns: move it into the cache directory now (a hidden name, so listings
  // skip it); it is put in place on the module's queue when the task completes.
  NSError *moveError = nil;
  NSURL *staged = [download.directory URLByAppendingPathComponent:[NSString stringWithFormat:@".%@.download", NSUUID.UUID.UUIDString] isDirectory:NO];
  if (![NSFileManager.defaultManager createDirectoryAtURL:download.directory withIntermediateDirectories:YES attributes:nil error:&moveError] || ![NSFileManager.defaultManager moveItemAtURL:location toURL:staged error:&moveError]) {
    BOOL full = [moveError.domain isEqualToString:NSCocoaErrorDomain] && moveError.code == NSFileWriteOutOfSpaceError;
    download.failure = AstryxDownloadFailure(full ? @"no-space" : @"io", AstryxResultText(moveError.localizedDescription), statusCode);
    return;
  }
  download.staged = staged;
}

- (void)URLSession:(NSURLSession *)session task:(NSURLSessionTask *)task didCompleteWithError:(NSError *)error
{
  AstryxDownload *download = [self downloadForTask:task remove:YES];
  if (download == nil) return;
  if (error != nil && download.failure == nil) {
    NSInteger statusCode = [task.response isKindOfClass:NSHTTPURLResponse.class] ? ((NSHTTPURLResponse *)task.response).statusCode : 0;
    NSString *reason = @"network";
    if ([error.domain isEqualToString:NSURLErrorDomain] && error.code == NSURLErrorCancelled) reason = download.refusal != nil ? @"redirect" : @"cancelled";
    if ([error.domain isEqualToString:NSURLErrorDomain] && error.code == NSURLErrorTimedOut) reason = @"timeout";
    NSString *message = [reason isEqualToString:@"redirect"] ? download.refusal : AstryxResultText(error.localizedDescription ?: @"No response");
    download.failure = AstryxDownloadFailure(reason, message, statusCode);
  }
  if (download.failure != nil || download.staged == nil) {
    if (download.staged != nil) [NSFileManager.defaultManager removeItemAtURL:download.staged error:nil];
    download.resolve(download.failure ?: AstryxDownloadFailure(@"network", @"No response", download.statusCode));
    return;
  }
  dispatch_async(AstryxFilesQueue(), ^{
    NSURL *file = [download.directory URLByAppendingPathComponent:download.name isDirectory:NO];
    NSError *placeError = nil;
    BOOL placed = [NSFileManager.defaultManager fileExistsAtPath:file.path]
        ? [NSFileManager.defaultManager replaceItemAtURL:file withItemAtURL:download.staged backupItemName:nil options:0 resultingItemURL:nil error:&placeError]
        : [NSFileManager.defaultManager moveItemAtURL:download.staged toURL:file error:&placeError];
    if (!placed) {
      [NSFileManager.defaultManager removeItemAtURL:download.staged error:nil];
      download.resolve(AstryxDownloadFailure(@"io", AstryxResultText(placeError.localizedDescription), download.statusCode));
      return;
    }
    AstryxMarkUsed(file);
    NSNumber *size = [file resourceValuesForKeys:@[ NSURLFileSizeKey ] error:nil][NSURLFileSizeKey] ?: @0;
    download.resolve([[AstryxFilesSeamDownloadResult alloc] initWithStatus:@"ok" uri:file.absoluteString name:download.name size:size.doubleValue mimeType:download.mimeType ?: @"" httpStatus:download.statusCode reason:@"" message:@""]);
  });
}

@end

#pragma mark - AstryxFilesService (the engine-neutral work)

@interface AstryxFilesService () <UIDocumentPickerDelegate, UIAdaptivePresentationControllerDelegate>
@end

@implementation AstryxFilesService {
  NSString * (^_namespaceProvider)(void);
  NSURL *_Nullable (^_bundleURLProvider)(void);
  AstryxFilesPresenterProvider _presenterProvider;
  // Main queue: the open export's resolve and its renamed copy.
  void (^_exportResolve)(AstryxFilesSeamExportResult *result);
  NSURL *_exportTemporary;
}

@synthesize eventSink = _eventSink;

- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider
                        bundleURLProvider:(NSURL *_Nullable (^_Nullable)(void))bundleURLProvider
                        presenterProvider:(AstryxFilesPresenterProvider _Nullable)presenterProvider
{
  if (self = [super init]) {
    _namespaceProvider = [namespaceProvider copy];
    _bundleURLProvider = [bundleURLProvider copy];
    _presenterProvider = [presenterProvider copy];
  }
  return self;
}

// The module's behaviour revision (spec evolution rules, README; history in src/specs/NativeAstryxFiles.ts).
- (AstryxFilesSeamConstants *)constants
{
  return [[AstryxFilesSeamConstants alloc] initWithVersion:kModuleVersion];
}

- (NSString *)storageNamespace
{
  return _namespaceProvider() ?: @"";
}

- (NSURL *)cacheDirectory
{
  return AstryxFilesCacheDirectoryForNamespace([self storageNamespace]);
}

#pragma mark - Cache

- (void)writeCache:(AstryxFilesSeamCacheWriteRequest *)request resolve:(void (^)(AstryxFilesSeamCacheWriteResult *))resolve reject:(AstryxSeamReject)reject
{
  NSString *name = request.name;
  NSString *data = request.data ?: @"";
  BOOL base64 = [request.encoding isEqualToString:@"base64"];
  if (!AstryxValidName(name)) {
    resolve(AstryxWriteResult(@"error", @"", 0, @"invalid-name", @"A file name, without a path, not starting with a dot"));
    return;
  }
  NSData *bytes = base64 ? [[NSData alloc] initWithBase64EncodedString:data options:NSDataBase64DecodingIgnoreUnknownCharacters] : [data dataUsingEncoding:NSUTF8StringEncoding];
  if (bytes == nil) {
    resolve(AstryxWriteResult(@"error", @"", 0, @"invalid-data", @"Not base64"));
    return;
  }
  NSError *error = nil;
  NSURL *directory = [self cacheDirectory];
  NSURL *file = [directory URLByAppendingPathComponent:name isDirectory:NO];
  if (![NSFileManager.defaultManager createDirectoryAtURL:directory withIntermediateDirectories:YES attributes:nil error:&error] || ![bytes writeToURL:file options:NSDataWritingAtomic error:&error]) {
    BOOL full = [error.domain isEqualToString:NSCocoaErrorDomain] && error.code == NSFileWriteOutOfSpaceError;
    resolve(AstryxWriteResult(@"error", @"", 0, full ? @"no-space" : @"io", AstryxResultText(error.localizedDescription ?: @"")));
    return;
  }
  resolve(AstryxWriteResult(@"ok", file.absoluteString, bytes.length, @"", @""));
}

- (void)readCache:(AstryxFilesSeamCacheNameRequest *)request resolve:(void (^)(AstryxFilesSeamCacheReadResult *))resolve reject:(AstryxSeamReject)reject
{
  NSString *name = request.name;
  if (!AstryxValidName(name)) {
    resolve(AstryxReadResult(@"error", @"", @"", @"invalid-name", @"A file name, without a path, not starting with a dot"));
    return;
  }
  NSURL *file = [[self cacheDirectory] URLByAppendingPathComponent:name isDirectory:NO];
  NSData *bytes = [NSData dataWithContentsOfURL:file];
  if (bytes == nil) {
    resolve(AstryxReadResult(@"missing", @"", @"", @"", @""));
    return;
  }
  BOOL base64 = [request.encoding isEqualToString:@"base64"];
  NSString *data = base64 ? [bytes base64EncodedStringWithOptions:0] : [[NSString alloc] initWithData:bytes encoding:NSUTF8StringEncoding];
  if (data == nil) {
    resolve(AstryxReadResult(@"error", @"", file.absoluteString, @"invalid-data", @"Not UTF-8 text; read it as base64"));
    return;
  }
  AstryxMarkUsed(file);
  resolve(AstryxReadResult(@"found", data, file.absoluteString, @"", @""));
}

#pragma mark - Bundled assets (version 4)

- (void)readBundledAsset:(AstryxFilesSeamBundledAssetRequest *)request resolve:(void (^)(AstryxFilesSeamBundledAssetResult *))resolve reject:(AstryxSeamReject)reject
{
  NSString *uri = [request.uri copy];
  NSString *encoding = [request.encoding copy];
  NSString *ns = [self storageNamespace];
  NSURL *bundleURL = _bundleURLProvider != nil ? _bundleURLProvider() : nil;
  AstryxSealedAssetData sealed = AstryxPlatformRegistry.shared.sealedAssetData;
  dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
    NSDictionary *read = AstryxBundledAssetRead(ns, uri, encoding, NSBundle.mainBundle.bundleURL, bundleURL, sealed);
    resolve([[AstryxFilesSeamBundledAssetResult alloc] initWithStatus:read[@"status"] ?: @"error"
                                                                 data:read[@"data"] ?: @""
                                                                 size:[read[@"size"] doubleValue]
                                                               reason:read[@"reason"] ?: @""
                                                              message:read[@"message"] ?: @""]);
  });
}

- (void)removeCache:(AstryxFilesSeamCacheNameRequest *)request resolve:(void (^)(AstryxFilesSeamCacheWriteResult *))resolve reject:(AstryxSeamReject)reject
{
  NSString *name = request.name;
  if (!AstryxValidName(name)) {
    resolve(AstryxWriteResult(@"error", @"", 0, @"invalid-name", @"A file name, without a path, not starting with a dot"));
    return;
  }
  [NSFileManager.defaultManager removeItemAtURL:[[self cacheDirectory] URLByAppendingPathComponent:name isDirectory:NO] error:nil];
  resolve(AstryxWriteResult(@"ok", @"", 0, @"", @""));
}

#pragma mark - Cache directory (version 2)

/** The namespace's cache files (hidden in-progress files skipped), most recently used first. */
- (NSArray<AstryxCacheFile *> *)cacheFilesWithPrefix:(NSString *)prefix
{
  NSArray<NSURLResourceKey> *keys = @[ NSURLFileSizeKey, NSURLContentModificationDateKey, NSURLIsRegularFileKey ];
  NSArray<NSURL *> *urls = [NSFileManager.defaultManager contentsOfDirectoryAtURL:[self cacheDirectory] includingPropertiesForKeys:keys options:NSDirectoryEnumerationSkipsHiddenFiles error:nil];
  NSMutableArray<AstryxCacheFile *> *files = [NSMutableArray array];
  for (NSURL *url in urls) {
    NSDictionary<NSURLResourceKey, id> *values = [url resourceValuesForKeys:keys error:nil];
    if (![values[NSURLIsRegularFileKey] boolValue]) continue;
    NSString *name = url.lastPathComponent;
    if (prefix.length > 0 && ![name hasPrefix:prefix]) continue;
    AstryxCacheFile *file = [AstryxCacheFile new];
    file.name = name;
    file.url = url;
    file.size = [values[NSURLFileSizeKey] unsignedLongLongValue];
    file.usedAt = values[NSURLContentModificationDateKey] ?: [NSDate distantPast];
    [files addObject:file];
  }
  [files sortUsingComparator:^NSComparisonResult(AstryxCacheFile *a, AstryxCacheFile *b) {
    return [b.usedAt compare:a.usedAt];
  }];
  return files;
}

- (void)downloadToCache:(AstryxFilesSeamDownloadRequest *)request resolve:(void (^)(AstryxFilesSeamDownloadResult *))resolve reject:(AstryxSeamReject)reject
{
  NSURL *url = [NSURL URLWithString:request.url ?: @""];
  NSString *scheme = url.scheme.lowercaseString;
  if (url == nil || !([scheme isEqualToString:@"https"] || [scheme isEqualToString:@"http"]) || url.host.length == 0) {
    resolve(AstryxDownloadFailure(@"invalid-url", @"An http(s) URL", 0));
    return;
  }
  NSString *name = request.name.length > 0 ? request.name : AstryxDownloadName(url);
  if (!AstryxValidName(name)) {
    resolve(AstryxDownloadFailure(@"invalid-name", @"A file name, without a path, not starting with a dot", 0));
    return;
  }
  AstryxRedirectMode mode = AstryxRedirectModeFollow;
  if (!AstryxRedirectModeFromString(request.redirect, &mode)) {
    resolve(AstryxDownloadFailure(@"invalid-option", @"redirect: follow, same-origin or error", 0));
    return;
  }
  NSString *credentials = request.credentials ?: @"";
  if (credentials.length > 0 && ![credentials isEqualToString:@"omit"] && ![credentials isEqualToString:@"include"]) {
    resolve(AstryxDownloadFailure(@"invalid-option", @"credentials: omit or include", 0));
    return;
  }
  double timeoutMs = request.timeoutMs != nil ? request.timeoutMs.doubleValue : 60000;
  if (!(timeoutMs > 0)) {
    resolve(AstryxDownloadFailure(@"invalid-option", @"timeoutMs: a positive number of milliseconds", 0));
    return;
  }
  NSString *ns = [self storageNamespace];
  NSString *downloadId = request.downloadId ?: @"";
  if (downloadId.length > 0 && [[AstryxDownloadCenter shared] isRunning:downloadId ns:ns]) {
    resolve(AstryxDownloadFailure(@"invalid-option", @"downloadId: already running", 0));
    return;
  }
  NSMutableURLRequest *http = [NSMutableURLRequest requestWithURL:url];
  http.timeoutInterval = timeoutMs / 1000.0;
  http.HTTPShouldHandleCookies = [credentials isEqualToString:@"include"];
  for (AstryxFilesSeamDownloadHeader *header in request.headers) {
    // A hand-set Origin never goes (AstryxDownloadHeaderAllowed); none is sent by default.
    if (header.name.length > 0 && AstryxDownloadHeaderAllowed(header.name)) [http setValue:header.value ?: @"" forHTTPHeaderField:header.name];
  }
  AstryxDownload *download = [AstryxDownload new];
  download.downloadId = downloadId;
  download.ns = ns;
  download.name = name;
  download.directory = AstryxFilesCacheDirectoryForNamespace(ns);
  download.resolve = resolve;
  download.current = http;
  download.mode = mode;
  download.mimeType = @"";
  download.reportsProgress = request.reportsProgress.boolValue;
  download.service = self;
  [[AstryxDownloadCenter shared] startRequest:http download:download];
}

- (void)cancelDownload:(AstryxFilesSeamCancelDownloadRequest *)request resolve:(void (^)(AstryxFilesSeamCancelDownloadResult *))resolve reject:(AstryxSeamReject)reject
{
  NSString *ns = [self storageNamespace];
  BOOL cancelled = request.downloadId.length > 0 && [[AstryxDownloadCenter shared] cancel:request.downloadId ns:ns];
  resolve(cancelled ? [[AstryxFilesSeamCancelDownloadResult alloc] initWithStatus:@"ok" reason:@"" message:@""]
                    : [[AstryxFilesSeamCancelDownloadResult alloc] initWithStatus:@"error" reason:@"not-found" message:@"No running download with that id"]);
}

- (void)reportProgress:(AstryxDownload *)download received:(int64_t)received total:(int64_t)total
{
  [_eventSink onDownloadProgress:download.downloadId ?: @"" receivedBytes:received totalBytes:total > 0 ? total : -1];
}

- (void)listCache:(AstryxFilesSeamCacheListRequest *)request resolve:(void (^)(AstryxFilesSeamCacheListResult *))resolve reject:(AstryxSeamReject)reject
{
  NSArray<AstryxCacheFile *> *files = [self cacheFilesWithPrefix:request.prefix];
  NSMutableArray<AstryxFilesSeamCacheEntry *> *entries = [NSMutableArray arrayWithCapacity:files.count];
  unsigned long long total = 0;
  for (AstryxCacheFile *file in files) {
    total += file.size;
    [entries addObject:[[AstryxFilesSeamCacheEntry alloc] initWithName:file.name uri:file.url.absoluteString size:file.size usedAt:floor(file.usedAt.timeIntervalSince1970 * 1000)]];
  }
  resolve([[AstryxFilesSeamCacheListResult alloc] initWithStatus:@"ok" directory:[self cacheDirectory].absoluteString entries:entries totalBytes:total reason:@"" message:@""]);
}

- (void)trimCache:(AstryxFilesSeamCacheTrimRequest *)request resolve:(void (^)(AstryxFilesSeamCacheTrimResult *))resolve reject:(AstryxSeamReject)reject
{
  NSNumber *maxBytes = request.maxBytes;
  NSNumber *maxAgeMs = request.maxAgeMs;
  NSArray<AstryxCacheFile *> *files = [self cacheFilesWithPrefix:nil];
  unsigned long long total = 0;
  for (AstryxCacheFile *file in files) total += file.size;
  NSDate *oldest = maxAgeMs != nil && maxAgeMs.doubleValue >= 0 ? [NSDate dateWithTimeIntervalSinceNow:-(maxAgeMs.doubleValue / 1000)] : nil;
  NSUInteger count = 0;
  unsigned long long removed = 0;
  // Least recently used first.
  for (AstryxCacheFile *file in files.reverseObjectEnumerator) {
    BOOL stale = oldest != nil && [file.usedAt compare:oldest] == NSOrderedAscending;
    BOOL over = maxBytes != nil && maxBytes.doubleValue >= 0 && (double)total > maxBytes.doubleValue;
    if (!stale && !over) continue;
    if ([NSFileManager.defaultManager removeItemAtURL:file.url error:nil]) {
      count += 1;
      removed += file.size;
      total -= file.size;
    }
  }
  resolve(AstryxTrimResult(@"ok", count, removed, total, @"", @""));
}

- (void)clearCache:(AstryxFilesSeamCacheClearRequest *)request resolve:(void (^)(AstryxFilesSeamCacheTrimResult *))resolve reject:(AstryxSeamReject)reject
{
  // Before anything is removed: a picture still being made into this folder is then dropped, never committed after the
  // clear (AstryxFilesCache.h).
  AstryxFilesBumpCacheGeneration([self storageNamespace]);
  NSUInteger count = 0;
  unsigned long long removed = 0;
  unsigned long long remaining = 0;
  for (AstryxCacheFile *file in [self cacheFilesWithPrefix:request.prefix]) {
    if ([NSFileManager.defaultManager removeItemAtURL:file.url error:nil]) {
      count += 1;
      removed += file.size;
    }
  }
  for (AstryxCacheFile *file in [self cacheFilesWithPrefix:nil]) remaining += file.size;
  resolve(AstryxTrimResult(@"ok", count, removed, remaining, @"", @""));
}

#pragma mark - Export

- (void)exportFile:(AstryxFilesSeamExportRequest *)request resolve:(void (^)(AstryxFilesSeamExportResult *))resolve reject:(AstryxSeamReject)reject
{
  NSString *mode = request.mode ?: @"";
  NSURL *source = [NSURL URLWithString:request.uri ?: @""];
  NSString *name = request.name;
  NSNumber *tag = request.rootTag;
  if (![mode isEqualToString:@"save"] && ![mode isEqualToString:@"share"]) {
    resolve(AstryxExportResult(@"unavailable", @"", @"invalid-mode", @"mode is save or share"));
    return;
  }
  if (source == nil || !source.isFileURL || ![NSFileManager.defaultManager fileExistsAtPath:source.path]) {
    resolve(AstryxExportResult(@"unavailable", @"", @"missing-file", @"The source must be an existing file:// URL"));
    return;
  }
  // A namespaced runtime exports only files under its own cache folder: any other path in the app's container (the app's
  // storage, another project's cache) would leave through the picker or share sheet.
  if ([[self storageNamespace] hasPrefix:AstryxProjectNamespacePrefix]) {
    NSString *root = [[self cacheDirectory].URLByResolvingSymlinksInPath.path stringByAppendingString:@"/"];
    NSString *path = source.URLByResolvingSymlinksInPath.URLByStandardizingPath.path;
    if (![path hasPrefix:root]) {
      resolve(AstryxExportResult(@"unavailable", @"", @"not-allowed", @"A namespaced runtime exports only files in its own cache"));
      return;
    }
  }
  NSURL *file = source;
  NSURL *temporary = nil;
  if (AstryxValidName(name) && ![name isEqualToString:source.lastPathComponent]) {
    NSURL *folder = [[NSFileManager.defaultManager.temporaryDirectory URLByAppendingPathComponent:@"AstryxFiles-export" isDirectory:YES] URLByAppendingPathComponent:NSUUID.UUID.UUIDString isDirectory:YES];
    NSError *error = nil;
    temporary = folder;
    file = [folder URLByAppendingPathComponent:name isDirectory:NO];
    if (![NSFileManager.defaultManager createDirectoryAtURL:folder withIntermediateDirectories:YES attributes:nil error:&error] || ![NSFileManager.defaultManager copyItemAtURL:source toURL:file error:&error]) {
      resolve(AstryxExportResult(@"unavailable", @"", @"error", AstryxResultText(error.localizedDescription)));
      return;
    }
  }
  dispatch_async(dispatch_get_main_queue(), ^{
    if (self->_exportResolve != nil) {
      resolve(AstryxExportResult(@"unavailable", @"", @"busy", @"Another export is open"));
      return;
    }
    UIViewController *owner = nil;
    NSString *ns = [self storageNamespace];
    UIViewController *presenter = self->_presenterProvider != nil ? self->_presenterProvider(tag, ns, &owner) : AstryxPresenterForSurfaceInNamespace(nil, tag, ns, &owner);
    if (presenter == nil) {
      resolve(AstryxExportResult(@"unavailable", @"", @"no-window", @"Nothing to present from"));
      return;
    }
    self->_exportResolve = resolve;
    self->_exportTemporary = temporary;
    if ([mode isEqualToString:@"save"]) {
      UIDocumentPickerViewController *picker = [[UIDocumentPickerViewController alloc] initForExportingURLs:@[ file ] asCopy:YES];
      picker.delegate = self;
      picker.presentationController.delegate = self;
      __weak AstryxFilesService *weakFiles = self;
      AstryxPresentForOwnerOrFail(presenter, picker, owner, YES, nil, ^{
        [weakFiles finishExport:AstryxExportResult(@"unavailable", @"", @"no-window", @"Nothing to present from")];
      });
    } else {
      UIActivityViewController *sheet = [[UIActivityViewController alloc] initWithActivityItems:@[ file ] applicationActivities:nil];
      __weak AstryxFilesService *weakSelf = self;
      sheet.completionWithItemsHandler = ^(UIActivityType activityType, BOOL completed, NSArray *returnedItems, NSError *activityError) {
        os_log_debug(AstryxFilesLog(), "share finished: %{public}@ completed=%d", activityType ?: @"none", completed);
        // `isCompleted` (0.1, an optional result key): iOS saw the activity complete. Android cannot say and leaves the
        // key out, so JavaScript reads its absence as "unknown" (`isCompleted: null`), never as a completion.
        [weakSelf finishExport:[[AstryxFilesSeamExportResult alloc] initWithStatus:completed ? @"shared" : @"cancelled"
                                                                               uri:@""
                                                                       isCompleted:completed ? @YES : nil
                                                                            reason:@""
                                                                           message:AstryxResultText(activityError.localizedDescription) ?: @""]];
      };
      UIPopoverPresentationController *popover = sheet.popoverPresentationController;
      if (popover != nil) {
        popover.sourceView = presenter.view;
        CGRect bounds = presenter.view.bounds;
        popover.sourceRect = CGRectMake(CGRectGetMidX(bounds), CGRectGetMaxY(bounds) - 1, 1, 1);
        popover.permittedArrowDirections = UIPopoverArrowDirectionDown;
      }
      AstryxPresentForOwnerOrFail(presenter, sheet, owner, YES, nil, ^{
        [weakSelf finishExport:AstryxExportResult(@"unavailable", @"", @"no-window", @"Nothing to present from")];
      });
    }
  });
}

/** Main queue: settles the open export once and removes its renamed copy. */
- (void)finishExport:(AstryxFilesSeamExportResult *)result
{
  void (^resolve)(AstryxFilesSeamExportResult *) = _exportResolve;
  _exportResolve = nil;
  NSURL *temporary = _exportTemporary;
  _exportTemporary = nil;
  if (temporary != nil) [NSFileManager.defaultManager removeItemAtURL:temporary error:nil];
  if (resolve != nil) resolve(result);
}

- (void)documentPicker:(UIDocumentPickerViewController *)controller didPickDocumentsAtURLs:(NSArray<NSURL *> *)urls
{
  [self finishExport:AstryxExportResult(@"saved", urls.firstObject.absoluteString ?: @"", @"", @"")];
}

- (void)documentPickerWasCancelled:(UIDocumentPickerViewController *)controller
{
  [self finishExport:AstryxExportResult(@"cancelled", @"", @"", @"")];
}

- (void)presentationControllerDidDismiss:(UIPresentationController *)presentationController
{
  [self finishExport:AstryxExportResult(@"cancelled", @"", @"", @"")];
}

- (void)invalidate
{
  dispatch_async(dispatch_get_main_queue(), ^{
    [self finishExport:AstryxExportResult(@"cancelled", @"", @"", @"")];
  });
}

@end

#pragma mark - Tests

#if ASTRYX_TEST_SEAMS
id<NSURLSessionTaskDelegate> AstryxFilesDownloadDelegateForTesting(NSURLSessionTask *task, NSString *ns)
{
  AstryxDownloadCenter *center = [AstryxDownloadCenter shared];
  [center astryx_registerTaskForTesting:task ns:ns];
  return center;
}
#endif
