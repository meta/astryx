// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxIconCache: theme icon masks decoded once per process (see AstryxIconCache.h, AstryxIconView.mm).
//
// - Synchronous sources: `file://` paths and bare paths (a release build's bundled assets, resolveAssetSource's
//   `uri`), `data:` URIs, and the app bundle (a name that is not a path is tried with imageNamed:). These decode on the
//   caller's thread — a 24–72 px PNG, well under a millisecond — so a view asking in updateProps draws in its first
//   frame even before any prefetch.
// - http(s) (Metro's `/assets/…` in a development bundle or a namespaced runtime): fetched once with NSURLSession;
//   every waiter for the same URI is called from that one fetch. Nothing is ever refetched (Metro sends no cache
//   headers, so the system URL cache would not keep them).
// - Project boundary (mayLoadURI:inNamespace:): a namespaced runtime's views draw local masks only; AstryxIconView asks
//   before it loads, so a project's remote mask is never fetched or served from this process-wide cache.
// - The cache is an NSCache keyed by (URI, scale) with a 12 MB cost limit (bytes; about 1/16 of a small device's
//   memory class, as Android's LruCache); an evicted mask is reloaded when next asked. `count` follows evictions
//   through the cache's delegate.
#import "AstryxIconCache.h"
#import "AstryxProjectNetworking.h"

#import "../AstryxLogRedaction.h"
#import <os/log.h>

static os_log_t AstryxIconLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "icons");
  });
  return log;
}

/** The cache key for a mask: its URI at a pixel scale (the same PNG at @2x and @3x are two bitmaps). */
static NSString *AstryxIconKey(NSString *uri, CGFloat scale)
{
  return [NSString stringWithFormat:@"%@#%.2f", uri, scale > 0 ? scale : 1];
}

static const NSUInteger kTotalCostLimit = 12 * 1024 * 1024;

@interface AstryxIconCache () <NSCacheDelegate>
@end

static BOOL AstryxBundledNameInsidePackage(NSString *name);

@implementation AstryxIconCache {
  NSCache<NSString *, UIImage *> *_images;
  NSMutableDictionary<NSString *, NSMutableArray<AstryxIconLoadCompletion> *> *_waiters;
  NSURLSession *_session;
  NSUInteger _count;
}

+ (BOOL)isRemoteURI:(NSString *)uri
{
  return [uri hasPrefix:@"http://"] || [uri hasPrefix:@"https://"];
}

+ (BOOL)mayLoadURI:(NSString *)uri inNamespace:(nullable NSString *)ns
{
  if (ns == nil || [ns isEqualToString:@"app"]) return YES;
  // Wider than isRemoteURI on purpose (any letter case): what a project may not draw is a superset of what is fetched.
  const NSStringCompareOptions prefix = NSAnchoredSearch | NSCaseInsensitiveSearch;
  if ([uri rangeOfString:@"http://" options:prefix].location != NSNotFound || [uri rangeOfString:@"https://" options:prefix].location != NSNotFound) return NO;
  // A file path or file: URL passes the project file rule every other local read takes (its own AstryxFiles cache, its
  // camera captures and picker results; nothing else of the app's), so a project cannot draw an app file as a mask or
  // probe that it exists. A bundled name and data: stay allowed.
  if ([uri rangeOfString:@"file:" options:prefix].location != NSNotFound) return AstryxNamespaceMayReadFile(ns, [NSURL URLWithString:uri]);
  if ([uri hasPrefix:@"/"]) return AstryxNamespaceMayReadFile(ns, [NSURL fileURLWithPath:uri]);
  if ([uri rangeOfString:@"data:" options:prefix].location != NSNotFound) return YES;
  if ([uri containsString:@"://"]) return NO;
  return AstryxBundledNameInsidePackage(uri);
}

/**
 * A bare (bundled) name, as AstryxLoadLocal resolves it: the file NSBundle's relative lookup finds must lie inside the
 * app package once symlinks are resolved and the path standardized (as AstryxProjectAssetImageLoader requires), so a
 * relative traversal (`../../Library/Caches/AstryxFiles/<other>/x.png`) cannot reach another file. A name the bundle
 * does not have (an asset catalog image, imageNamed:) is allowed only without a `..` component.
 */
static BOOL AstryxBundledNameInsidePackage(NSString *name)
{
  NSString *resolved = [NSBundle.mainBundle pathForResource:name ofType:nil];
  if (resolved == nil) return ![name.pathComponents containsObject:@".."];
  NSString *path = [NSURL fileURLWithPath:resolved].URLByResolvingSymlinksInPath.URLByStandardizingPath.path;
  NSString *package = NSBundle.mainBundle.bundleURL.URLByResolvingSymlinksInPath.URLByStandardizingPath.path;
  if (path.length == 0 || package.length == 0) return NO;
  return [path hasPrefix:[package hasSuffix:@"/"] ? package : [package stringByAppendingString:@"/"]];
}

+ (instancetype)shared
{
  static AstryxIconCache *shared;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    shared = [AstryxIconCache new];
  });
  return shared;
}

- (instancetype)init
{
  if (self = [super init]) {
    _images = [NSCache new];
    _images.name = @"org.astryx.platform.icons";
    _images.totalCostLimit = kTotalCostLimit;
    _images.delegate = self;
    _waiters = [NSMutableDictionary new];
    NSURLSessionConfiguration *configuration = [NSURLSessionConfiguration ephemeralSessionConfiguration];
    configuration.requestCachePolicy = NSURLRequestReloadIgnoringLocalCacheData;
    configuration.timeoutIntervalForRequest = 20;
    _session = [NSURLSession sessionWithConfiguration:configuration];
  }
  return self;
}

- (nullable UIImage *)cachedImageForURI:(NSString *)uri scale:(CGFloat)scale
{
  return [_images objectForKey:AstryxIconKey(uri, scale)];
}

- (NSUInteger)count
{
  @synchronized(self) {
    return _count;
  }
}

- (void)cache:(NSCache *)cache willEvictObject:(id)object
{
  @synchronized(self) {
    if (_count > 0) _count -= 1;
  }
}

- (void)store:(UIImage *)image forKey:(NSString *)key
{
  CGImageRef cg = image.CGImage;
  NSUInteger cost = cg ? CGImageGetBytesPerRow(cg) * CGImageGetHeight(cg) : 4096;
  @synchronized(self) {
    // setObject evicts what it replaces (and whatever the cost limit pushes out), each through willEvictObject's
    // decrement, synchronously; so the stored mask is the one increment, whether or not the key was there.
    [_images setObject:image forKey:key cost:cost];
    _count += 1;
  }
}

/** A template image (the PNG's alpha is the shape; the view's tint colours it) at the asset's scale. */
static UIImage *_Nullable AstryxTemplateImage(NSData *_Nullable data, CGFloat scale)
{
  if (data == nil) return nil;
  UIImage *image = [UIImage imageWithData:data scale:scale > 0 ? scale : 1];
  return [image imageWithRenderingMode:UIImageRenderingModeAlwaysTemplate];
}

/** The synchronous sources; nil for an http(s) URI or a source that cannot be read. */
static UIImage *_Nullable AstryxLoadLocal(NSString *uri, CGFloat scale)
{
  if ([uri hasPrefix:@"data:"]) {
    NSURL *url = [NSURL URLWithString:uri];
    return url ? AstryxTemplateImage([NSData dataWithContentsOfURL:url], scale) : nil;
  }
  NSString *path = nil;
  if ([uri hasPrefix:@"file://"]) {
    path = [NSURL URLWithString:uri].path;
  } else if ([uri hasPrefix:@"/"]) {
    path = uri;
  } else if (![uri containsString:@"://"]) {
    // A bundled asset by name (React Native's release assets are files in the bundle, named by resolveAssetSource).
    NSString *inBundle = [NSBundle.mainBundle pathForResource:uri ofType:nil];
    if (inBundle != nil) path = inBundle;
    else {
      UIImage *named = [UIImage imageNamed:uri];
      return named ? [named imageWithRenderingMode:UIImageRenderingModeAlwaysTemplate] : nil;
    }
  }
  if (path == nil) return nil;
  return AstryxTemplateImage([NSData dataWithContentsOfFile:path], scale);
}

- (void)loadURI:(NSString *)uri scale:(CGFloat)scale completion:(AstryxIconLoadCompletion)completion
{
  NSString *key = AstryxIconKey(uri, scale);
  UIImage *cached = [_images objectForKey:key];
  if (cached != nil) {
    completion(cached);
    return;
  }
  if (![AstryxIconCache isRemoteURI:uri]) {
    UIImage *image = AstryxLoadLocal(uri, scale);
    if (image != nil) [self store:image forKey:key];
    else os_log_error(AstryxIconLog(), "no icon mask at %{public}@", AstryxLogURL(uri));
    completion(image);
    return;
  }
  BOOL inFlight;
  @synchronized(self) {
    NSMutableArray *waiters = _waiters[key];
    inFlight = waiters != nil;
    if (!inFlight) {
      waiters = [NSMutableArray new];
      _waiters[key] = waiters;
    }
    [waiters addObject:[completion copy]];
  }
  if (inFlight) return;
  NSURL *url = [NSURL URLWithString:uri];
  if (url == nil) {
    [self finish:key image:nil];
    return;
  }
  __weak AstryxIconCache *weakSelf = self;
  [[_session dataTaskWithURL:url completionHandler:^(NSData *_Nullable data, NSURLResponse *_Nullable response, NSError *_Nullable error) {
    NSInteger status = [response isKindOfClass:[NSHTTPURLResponse class]] ? ((NSHTTPURLResponse *)response).statusCode : 200;
    UIImage *image = error == nil && status == 200 ? AstryxTemplateImage(data, scale) : nil;
    if (image == nil) os_log_error(AstryxIconLog(), "icon mask %{public}@ did not load (%ld): %{public}@", AstryxLogURL(uri), (long)status, AstryxLogText(error.localizedDescription));
    dispatch_async(dispatch_get_main_queue(), ^{
      [weakSelf finish:key image:image];
    });
  }] resume];
}

- (void)finish:(NSString *)key image:(UIImage *_Nullable)image
{
  NSArray<AstryxIconLoadCompletion> *waiters;
  @synchronized(self) {
    if (image != nil) [self store:image forKey:key];
    waiters = [_waiters[key] copy];
    [_waiters removeObjectForKey:key];
  }
  for (AstryxIconLoadCompletion completion in waiters) completion(image);
}

@end
