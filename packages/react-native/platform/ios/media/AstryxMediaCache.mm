// Copyright (c) Meta Platforms, Inc. and affiliates.

// See AstryxMediaCache.h.
#import "AstryxMediaCache.h"

#import <AstryxPlatform/AstryxProjectNetworking.h>

#import <CommonCrypto/CommonDigest.h>
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>
#import <objc/runtime.h>

static NSString *const kSchemePrefix = @"astryxcache-";

/** One cached URL: its data file, its index and the bytes held. Shared by every loader of the URL (cache queue only). */
@interface AstryxMediaCacheFile : NSObject
@property (nonatomic, copy) NSString *key;
@property (nonatomic, copy) NSURL *dataURL;
@property (nonatomic, copy) NSURL *indexURL;
@property (nonatomic) long long length; // -1 until known
@property (nonatomic, copy) NSString *mime;
@property (nonatomic, strong) NSMutableIndexSet *ranges;
@property (nonatomic, strong, nullable) NSFileHandle *handle;
@property (nonatomic) unsigned long long unsaved;
/** When an asset last opened it (seconds since 1970, kept in the index): the eviction order. */
@property (nonatomic) double opened;
@end

@implementation AstryxMediaCacheFile
- (BOOL)isComplete
{
  return _length > 0 && [_ranges containsIndexesInRange:NSMakeRange(0, (NSUInteger)_length)];
}
- (void)save
{
  NSMutableArray *runs = [NSMutableArray array];
  [_ranges enumerateRangesUsingBlock:^(NSRange range, BOOL *stop) {
    [runs addObject:@[ @(range.location), @(range.length) ]];
  }];
  NSData *json = [NSJSONSerialization dataWithJSONObject:@{@"length" : @(_length), @"mime" : _mime ?: @"", @"ranges" : runs, @"opened" : @(_opened)} options:0 error:nil];
  [json writeToURL:_indexURL atomically:YES];
  _unsaved = 0;
}
- (void)load
{
  _length = -1;
  _ranges = [NSMutableIndexSet indexSet];
  NSData *json = [NSData dataWithContentsOfURL:_indexURL];
  NSDictionary *index = json ? [NSJSONSerialization JSONObjectWithData:json options:0 error:nil] : nil;
  if (![index isKindOfClass:NSDictionary.class] || ![NSFileManager.defaultManager fileExistsAtPath:_dataURL.path]) return;
  _length = [index[@"length"] longLongValue];
  _mime = index[@"mime"];
  _opened = [index[@"opened"] doubleValue];
  for (NSArray *run in index[@"ranges"]) [_ranges addIndexesInRange:NSMakeRange([run[0] unsignedIntegerValue], [run[1] unsignedIntegerValue])];
}
- (NSFileHandle *)open
{
  if (_handle == nil) {
    if (![NSFileManager.defaultManager fileExistsAtPath:_dataURL.path]) [NSData.data writeToURL:_dataURL atomically:NO];
    _handle = [NSFileHandle fileHandleForUpdatingURL:_dataURL error:nil];
  }
  return _handle;
}
@end

@interface AstryxMediaCache () <AVAssetResourceLoaderDelegate, NSURLSessionDataDelegate>
@end

/** A loading request's fetch: where the bytes it receives land. */
@interface AstryxMediaCacheFetch : NSObject
@property (nonatomic, strong) AVAssetResourceLoadingRequest *request;
@property (nonatomic, strong) AstryxMediaCacheFile *file;
@property (nonatomic) long long position;
/** Where the request's bytes end (exclusive); -1: to the end of the resource. */
@property (nonatomic) long long end;
@end
@implementation AstryxMediaCacheFetch
@end

@implementation AstryxMediaCache {
  dispatch_queue_t _queue;
  NSURLSession *_session;
  NSMapTable<NSString *, AstryxMediaCacheFile *> *_files; // key → file, weak: alive while an asset reads it
  NSMapTable<NSURLSessionTask *, AstryxMediaCacheFetch *> *_fetches;
}

+ (AstryxMediaCache *)shared
{
  static AstryxMediaCache *cache;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    cache = [AstryxMediaCache new];
  });
  return cache;
}

- (instancetype)init
{
  if (self = [super init]) {
    _queue = dispatch_queue_create("org.astryx.platform.media-cache", DISPATCH_QUEUE_SERIAL);
    NSOperationQueue *operations = [NSOperationQueue new];
    operations.underlyingQueue = _queue;
    operations.maxConcurrentOperationCount = 1;
    // The app runtime's HTTP cache, as before NSURLCache.sharedURLCache was left to the app: AstryxWebData.clear empties it.
    NSURLSessionConfiguration *configuration = NSURLSessionConfiguration.defaultSessionConfiguration;
    configuration.URLCache = AstryxAppHTTPCache();
    _session = [NSURLSession sessionWithConfiguration:configuration delegate:self delegateQueue:operations];
    _files = [NSMapTable strongToWeakObjectsMapTable];
    _fetches = [NSMapTable strongToStrongObjectsMapTable];
    _limit = 1ULL << 30;
    NSURL *caches = [NSFileManager.defaultManager URLsForDirectory:NSCachesDirectory inDomains:NSUserDomainMask].firstObject;
    _directory = [caches URLByAppendingPathComponent:@"astryx-media" isDirectory:YES];
  }
  return self;
}

static NSString *AstryxMediaCacheKey(NSURL *url)
{
  NSData *bytes = [url.absoluteString dataUsingEncoding:NSUTF8StringEncoding];
  unsigned char digest[CC_SHA256_DIGEST_LENGTH];
  CC_SHA256(bytes.bytes, (CC_LONG)bytes.length, digest);
  NSMutableString *hex = [NSMutableString stringWithCapacity:CC_SHA256_DIGEST_LENGTH * 2];
  for (int i = 0; i < CC_SHA256_DIGEST_LENGTH; i++) [hex appendFormat:@"%02x", digest[i]];
  return hex;
}

/** The URL's file (shared while alive; loaded from its index otherwise). Cache queue. */
- (AstryxMediaCacheFile *)fileFor:(NSURL *)url
{
  NSString *key = AstryxMediaCacheKey(url);
  AstryxMediaCacheFile *file = [_files objectForKey:key];
  if (file != nil) return file;
  [NSFileManager.defaultManager createDirectoryAtURL:_directory withIntermediateDirectories:YES attributes:nil error:nil];
  file = [AstryxMediaCacheFile new];
  file.key = key;
  NSString *ext = url.pathExtension.length > 0 && url.pathExtension.length <= 5 ? url.pathExtension.lowercaseString : @"mp4";
  file.dataURL = [_directory URLByAppendingPathComponent:[key stringByAppendingPathExtension:ext]];
  file.indexURL = [_directory URLByAppendingPathComponent:[key stringByAppendingPathExtension:@"json"]];
  [file load];
  [_files setObject:file forKey:key];
  return file;
}

- (AVURLAsset *)assetForURL:(NSURL *)url
{
  NSString *scheme = url.scheme.lowercaseString;
  if (![scheme isEqualToString:@"https"] && ![scheme isEqualToString:@"http"]) return [AVURLAsset URLAssetWithURL:url options:nil];
  __block AstryxMediaCacheFile *file;
  dispatch_sync(_queue, ^{
    file = [self fileFor:url];
    file.opened = NSDate.date.timeIntervalSince1970;
    if (file.length >= 0) [file save];
  });
  if (file.isComplete) {
    AVURLAsset *asset = [AVURLAsset URLAssetWithURL:file.dataURL options:nil];
    objc_setAssociatedObject(asset, @selector(assetForURL:), file, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
    return asset;
  }
  NSURLComponents *components = [NSURLComponents componentsWithURL:url resolvingAgainstBaseURL:NO];
  components.scheme = [kSchemePrefix stringByAppendingString:scheme];
  AVURLAsset *asset = [AVURLAsset URLAssetWithURL:components.URL options:nil];
  [asset.resourceLoader setDelegate:self queue:_queue];
  // The asset keeps its file alive (and so out of `clear`) for as long as it lives.
  objc_setAssociatedObject(asset, @selector(assetForURL:), file, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
  dispatch_async(_queue, ^{
    [self evictKeeping:file.key];
  });
  return asset;
}

#pragma mark - Resource loader

static NSURL *AstryxMediaCacheRemoteURL(NSURL *url)
{
  NSURLComponents *components = [NSURLComponents componentsWithURL:url resolvingAgainstBaseURL:NO];
  if (![components.scheme hasPrefix:kSchemePrefix]) return nil;
  components.scheme = [components.scheme substringFromIndex:kSchemePrefix.length];
  return components.URL;
}

- (BOOL)resourceLoader:(AVAssetResourceLoader *)resourceLoader shouldWaitForLoadingOfRequestedResource:(AVAssetResourceLoadingRequest *)request
{
  NSURL *remote = AstryxMediaCacheRemoteURL(request.request.URL);
  if (remote == nil) return NO;
  [self serve:request file:[self fileFor:remote] remote:remote];
  return YES;
}

- (void)resourceLoader:(AVAssetResourceLoader *)resourceLoader didCancelLoadingRequest:(AVAssetResourceLoadingRequest *)request
{
  for (NSURLSessionTask *task in _fetches.keyEnumerator.allObjects) {
    if ([_fetches objectForKey:task].request == request) {
      [_fetches removeObjectForKey:task];
      [task cancel];
    }
  }
}

static void AstryxMediaCacheFillInfo(AVAssetResourceLoadingRequest *request, AstryxMediaCacheFile *file)
{
  AVAssetResourceLoadingContentInformationRequest *info = request.contentInformationRequest;
  if (info == nil || file.length < 0) return;
  info.contentType = (file.mime.length > 0 ? [UTType typeWithMIMEType:file.mime].identifier : nil) ?: UTTypeMPEG4Movie.identifier;
  info.contentLength = file.length;
  info.byteRangeAccessSupported = YES;
}

/** Answers what the file holds from the request's current offset, then fetches the rest. Cache queue. */
- (void)serve:(AVAssetResourceLoadingRequest *)request file:(AstryxMediaCacheFile *)file remote:(NSURL *)remote
{
  AstryxMediaCacheFillInfo(request, file);
  AVAssetResourceLoadingDataRequest *data = request.dataRequest;
  long long offset = data != nil ? data.currentOffset : 0;
  // The request's end (exclusive): an information-only request fetches 2 bytes to learn the type and length.
  long long end = data == nil ? 2 : data.requestsAllDataToEndOfResource ? -1 : data.requestedOffset + data.requestedLength;
  if (file.length >= 0) end = end < 0 ? file.length : MIN(end, file.length);
  if (data != nil && file.length >= 0) {
    NSFileHandle *handle = [file open];
    while (offset < end && [file.ranges containsIndex:(NSUInteger)offset]) {
      // The held run from `offset`, answered in reads of at most 1 MiB.
      __block long long runEnd = offset;
      [file.ranges enumerateRangesUsingBlock:^(NSRange range, BOOL *stop) {
        if ((long long)range.location <= offset && offset < (long long)NSMaxRange(range)) {
          runEnd = (long long)NSMaxRange(range);
          *stop = YES;
        }
      }];
      NSUInteger held = (NSUInteger)MIN(MIN(runEnd, end) - offset, (long long)(1u << 20));
      [handle seekToOffset:(unsigned long long)offset error:nil];
      NSData *bytes = [handle readDataUpToLength:held error:nil];
      if (bytes.length == 0) break;
      [data respondWithData:bytes];
      offset += (long long)bytes.length;
    }
  }
  if (file.length >= 0 && (data == nil || offset >= end)) {
    [request finishLoading];
    return;
  }
  NSMutableURLRequest *fetch = [NSMutableURLRequest requestWithURL:remote];
  NSString *last = end > offset ? [NSString stringWithFormat:@"%lld", end - 1] : @"";
  [fetch setValue:[NSString stringWithFormat:@"bytes=%lld-%@", offset, last] forHTTPHeaderField:@"Range"];
  NSURLSessionDataTask *task = [_session dataTaskWithRequest:fetch];
  AstryxMediaCacheFetch *entry = [AstryxMediaCacheFetch new];
  entry.request = request;
  entry.file = file;
  entry.position = offset;
  entry.end = end;
  [_fetches setObject:entry forKey:task];
  [task resume];
}

- (void)URLSession:(NSURLSession *)session dataTask:(NSURLSessionDataTask *)task didReceiveResponse:(NSURLResponse *)response completionHandler:(void (^)(NSURLSessionResponseDisposition))completionHandler
{
  AstryxMediaCacheFetch *entry = [_fetches objectForKey:task];
  NSHTTPURLResponse *http = [response isKindOfClass:NSHTTPURLResponse.class] ? (NSHTTPURLResponse *)response : nil;
  if (entry == nil || http == nil || (http.statusCode != 200 && http.statusCode != 206)) {
    completionHandler(NSURLSessionResponseCancel);
    if (entry != nil) [entry.request finishLoadingWithError:[NSError errorWithDomain:NSURLErrorDomain code:NSURLErrorBadServerResponse userInfo:nil]];
    [_fetches removeObjectForKey:task];
    return;
  }
  AstryxMediaCacheFile *file = entry.file;
  NSString *range = [http valueForHTTPHeaderField:@"Content-Range"];
  NSRange slash = range ? [range rangeOfString:@"/"] : NSMakeRange(NSNotFound, 0);
  if (http.statusCode == 206 && slash.location != NSNotFound) {
    long long total = [[range substringFromIndex:slash.location + 1] longLongValue];
    if (total > 0) file.length = total;
  } else {
    // The server sent the whole file from byte 0.
    entry.position = 0;
    if (http.expectedContentLength > 0) file.length = http.expectedContentLength;
  }
  if (http.MIMEType.length > 0) file.mime = http.MIMEType;
  AstryxMediaCacheFillInfo(entry.request, file);
  if (entry.request.dataRequest == nil) {
    completionHandler(NSURLSessionResponseCancel);
    [_fetches removeObjectForKey:task];
    [entry.request finishLoading];
    [file save];
    return;
  }
  completionHandler(NSURLSessionResponseAllow);
}

- (void)URLSession:(NSURLSession *)session dataTask:(NSURLSessionDataTask *)task didReceiveData:(NSData *)bytes
{
  AstryxMediaCacheFetch *entry = [_fetches objectForKey:task];
  if (entry == nil) return;
  AstryxMediaCacheFile *file = entry.file;
  NSFileHandle *handle = [file open];
  [handle seekToOffset:(unsigned long long)entry.position error:nil];
  if ([handle writeData:bytes error:nil]) {
    [file.ranges addIndexesInRange:NSMakeRange((NSUInteger)entry.position, bytes.length)];
    file.unsaved += bytes.length;
    if (file.unsaved >= (1u << 20)) [file save];
  }
  AVAssetResourceLoadingDataRequest *data = entry.request.dataRequest;
  long long current = data.currentOffset;
  long long start = entry.position;
  entry.position += (long long)bytes.length;
  // Only the request's own bytes: a whole-file answer starts before it and may run past its end.
  long long stop = entry.end < 0 ? entry.position : MIN(entry.position, entry.end);
  if (stop > current && current >= start) [data respondWithData:[bytes subdataWithRange:NSMakeRange((NSUInteger)(current - start), (NSUInteger)(stop - current))]];
  if (entry.end >= 0 && entry.position >= entry.end) {
    [_fetches removeObjectForKey:task];
    [task cancel];
    [file save];
    [entry.request finishLoading];
  }
}

- (void)URLSession:(NSURLSession *)session task:(NSURLSessionTask *)task didCompleteWithError:(NSError *)error
{
  AstryxMediaCacheFetch *entry = [_fetches objectForKey:task];
  if (entry == nil) return;
  [_fetches removeObjectForKey:task];
  [entry.file save];
  if (error != nil) [entry.request finishLoadingWithError:error];
  else [entry.request finishLoading];
}

#pragma mark - Preload, size, clear

- (void)preloadURL:(NSURL *)url done:(void (^)(NSError *_Nullable))done
{
  dispatch_async(_queue, ^{
    AstryxMediaCacheFile *file = [self fileFor:url];
    if (file.isComplete) {
      dispatch_async(dispatch_get_main_queue(), ^{ done(nil); });
      return;
    }
    NSURLSessionDownloadTask *task = [self->_session downloadTaskWithURL:url completionHandler:^(NSURL *location, NSURLResponse *response, NSError *error) {
      NSInteger status = [response isKindOfClass:NSHTTPURLResponse.class] ? ((NSHTTPURLResponse *)response).statusCode : 0;
      if (error == nil && status != 200) error = [NSError errorWithDomain:NSURLErrorDomain code:NSURLErrorBadServerResponse userInfo:@{NSLocalizedDescriptionKey : [NSString stringWithFormat:@"HTTP %ld", (long)status]}];
      if (error == nil) {
        [file.handle closeFile];
        file.handle = nil;
        [NSFileManager.defaultManager removeItemAtURL:file.dataURL error:nil];
        [NSFileManager.defaultManager moveItemAtURL:location toURL:file.dataURL error:&error];
        NSNumber *size = nil;
        [file.dataURL getResourceValue:&size forKey:NSURLFileSizeKey error:nil];
        long long length = size.longLongValue;
        file.length = length;
        file.mime = response.MIMEType ?: @"";
        file.ranges = [NSMutableIndexSet indexSetWithIndexesInRange:NSMakeRange(0, (NSUInteger)length)];
        file.opened = NSDate.date.timeIntervalSince1970;
        [file save];
        [self evictKeeping:file.key];
      }
      dispatch_async(dispatch_get_main_queue(), ^{ done(error); });
    }];
    // The completion runs on the session's queue (this one), so `file` stays alive until it lands.
    objc_setAssociatedObject(task, @selector(preloadURL:done:), file, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
    [task resume];
  });
}

/** Every cached key's files with their total size and last open (from its index), least recent first. */
- (NSArray<NSDictionary *> *)entries
{
  NSArray<NSURL *> *urls = [NSFileManager.defaultManager contentsOfDirectoryAtURL:_directory includingPropertiesForKeys:@[ NSURLFileSizeKey ] options:0 error:nil];
  NSMutableDictionary<NSString *, NSMutableDictionary *> *byKey = [NSMutableDictionary dictionary];
  for (NSURL *url in urls) {
    NSString *key = url.lastPathComponent.stringByDeletingPathExtension;
    NSMutableDictionary *entry = byKey[key] ?: (byKey[key] = [@{@"key" : key, @"size" : @0ULL, @"opened" : @0, @"urls" : [NSMutableArray array]} mutableCopy]);
    NSNumber *size = nil;
    [url getResourceValue:&size forKey:NSURLFileSizeKey error:nil];
    entry[@"size"] = @([entry[@"size"] unsignedLongLongValue] + size.unsignedLongLongValue);
    if ([url.pathExtension isEqualToString:@"json"]) {
      NSData *json = [NSData dataWithContentsOfURL:url];
      NSDictionary *index = json ? [NSJSONSerialization JSONObjectWithData:json options:0 error:nil] : nil;
      if ([index isKindOfClass:NSDictionary.class] && index[@"opened"] != nil) entry[@"opened"] = index[@"opened"];
    }
    [entry[@"urls"] addObject:url];
  }
  return [byKey.allValues sortedArrayUsingComparator:^NSComparisonResult(NSDictionary *a, NSDictionary *b) {
    return [a[@"opened"] compare:b[@"opened"]];
  }];
}

- (BOOL)isFetching:(NSString *)key
{
  for (AstryxMediaCacheFetch *fetch in _fetches.objectEnumerator) {
    if ([fetch.file.key isEqualToString:key]) return YES;
  }
  return NO;
}

- (void)evictKeeping:(NSString *)keep
{
  NSArray<NSDictionary *> *entries = [self entries];
  unsigned long long total = 0;
  for (NSDictionary *entry in entries) total += [entry[@"size"] unsignedLongLongValue];
  for (NSDictionary *entry in entries) {
    if (total <= _limit) break;
    if ([entry[@"key"] isEqualToString:keep] || [self isFetching:entry[@"key"]]) continue;
    for (NSURL *url in entry[@"urls"]) [NSFileManager.defaultManager removeItemAtURL:url error:nil];
    total -= [entry[@"size"] unsignedLongLongValue];
  }
}

- (unsigned long long)size
{
  __block unsigned long long total = 0;
  dispatch_sync(_queue, ^{
    for (NSDictionary *entry in [self entries]) total += [entry[@"size"] unsignedLongLongValue];
  });
  return total;
}

- (void)clear
{
  dispatch_sync(_queue, ^{
    // A player reading a removed file keeps its open file until it lets go; the next open starts afresh.
    for (NSDictionary *entry in [self entries]) {
      for (NSURL *url in entry[@"urls"]) [NSFileManager.defaultManager removeItemAtURL:url error:nil];
    }
    [self->_files removeAllObjects];
  });
}

- (void)setLimit:(unsigned long long)limit
{
  _limit = limit > 0 ? limit : 1ULL << 30;
  dispatch_async(_queue, ^{
    [self evictKeeping:@""];
  });
}

@end
