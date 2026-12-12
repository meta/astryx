// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxImagePipeline: the app runtime's image loads for AstryxImageView (AstryxImagePipeline.h).
//
// - Memory: one NSCache of decoded pictures keyed by URL, costed in bytes (decoded pixels, plus an animated picture's
//   encoded bytes), bounded at a sixteenth of the device's memory and at most 160 MB; NSCache gives entries back under
//   memory pressure and the whole cache is emptied on a memory warning. An entry serves any load whose view needs no
//   more pixels than it holds (a picture decoded at its own size serves every view), so a grid cell and a full-screen
//   view of one URL decode at most twice.
// - Disk: the downloaded bytes of http(s) pictures under Caches/AstryxImages, one file per URL (SHA-256 of the URL),
//   bounded at 256 MB: past the bound the least recently used files go until 192 MB remain (a read marks a file used).
//   Under the app's memory-only HTTP cache policy (Info.plist AstryxHTTPCache = memory) nothing is written and a store
//   an earlier launch left is removed. The app's cache clear (AstryxClearAppCaches) empties both caches; a download that
//   started before a clear is not written after it.
// - Network: one request per URL, shared by every load waiting for it, over a session with the app's cookie jar and no
//   URL cache (the disk cache above is the only store), presenting the app runtime's client identity to the host the
//   load asked for (never a redirect's), as React Native's request handler does in the app's runtime. The request's
//   priority is the highest of its waiters'; it stops when the last waiter cancels.
// - Decode: ImageIO off the main queue, at the size the view needs (CGImageSourceCreateThumbnailAtIndex: downsampled,
//   EXIF orientation applied, decoded before it reaches the main queue). GIF, APNG, animated WebP and HEICS with more
//   than one frame keep their bytes for playback; their first frame is the still picture.
// - Only the app's runtime loads here: AstryxImageView refuses a Preview project's runtime before it asks.
#import "AstryxImagePipeline.h"

#import "../AstryxLogRedaction.h"
#import "AstryxClientIdentityStore.h"
#import "AstryxProjectNetworking.h"
#import "AstryxStorageNamespace.h"

#import <ImageIO/ImageIO.h>
#import <os/log.h>

#include <atomic>

static const unsigned long long kDiskLimit = 256ull * 1024 * 1024;
static const unsigned long long kDiskTrimTarget = 192ull * 1024 * 1024;
static const NSUInteger kMemoryCeiling = 160u * 1024 * 1024;

static os_log_t AstryxImagesLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "images");
  });
  return log;
}

CGFloat AstryxImageDecodeMaxPixel(CGSize natural, CGSize pixelSize, AstryxImageDecodeFit fit)
{
  if (natural.width <= 0 || natural.height <= 0 || pixelSize.width <= 0 || pixelSize.height <= 0) return 0;
  CGFloat sx = pixelSize.width / natural.width, sy = pixelSize.height / natural.height;
  CGFloat scale;
  switch (fit) {
    case AstryxImageDecodeFitContain:
    case AstryxImageDecodeFitScaleDown:
      scale = MIN(sx, sy);
      break;
    case AstryxImageDecodeFitNone:
      return 0;
    default:
      scale = MAX(sx, sy);
  }
  if (scale >= 1) return 0;
  return ceil(MAX(natural.width, natural.height) * scale);
}

CGRect AstryxImageFrame(CGSize natural, CGRect bounds, AstryxImageDecodeFit fit, CGFloat positionX, CGFloat positionY)
{
  CGFloat width = bounds.size.width, height = bounds.size.height;
  if (fit == AstryxImageDecodeFitFill || natural.width <= 0 || natural.height <= 0) return bounds;
  CGFloat sx = width / natural.width, sy = height / natural.height;
  CGFloat scale;
  switch (fit) {
    case AstryxImageDecodeFitContain:
      scale = MIN(sx, sy);
      break;
    case AstryxImageDecodeFitNone:
      scale = 1;
      break;
    case AstryxImageDecodeFitScaleDown:
      scale = MIN(1, MIN(sx, sy));
      break;
    default:
      scale = MAX(sx, sy);
  }
  CGFloat w = natural.width * scale, h = natural.height * scale;
  CGFloat px = MIN(MAX(positionX, 0), 1), py = MIN(MAX(positionY, 0), 1);
  return CGRectMake(bounds.origin.x + (width - w) * px, bounds.origin.y + (height - h) * py, w, h);
}

#pragma mark - Results and entries

@implementation AstryxImageResult

- (instancetype)initWithImage:(UIImage *)image natural:(CGSize)natural data:(nullable NSData *)data animated:(BOOL)animated cacheType:(AstryxImageCacheType)cacheType
{
  if (self = [super init]) {
    _image = image;
    _naturalSize = natural;
    _animatedData = data;
    _isAnimated = animated;
    _cacheType = cacheType;
  }
  return self;
}

@end

/** A decoded picture: its still image (decoded at `maxPixel` on the longer side, or `full` size), the picture's own size, and an animated picture's bytes when kept for playback. */
@interface AstryxImageEntry : NSObject
@property (nonatomic, strong) UIImage *image;
@property (nonatomic) CGSize natural;
@property (nonatomic) CGFloat maxPixel;
@property (nonatomic) BOOL full;
@property (nonatomic) BOOL animated;
@property (nonatomic, strong, nullable) NSData *data;
@end

@implementation AstryxImageEntry
@end

/** Whether `entry` serves a view of `pixelSize` under `fit` (and, for playback, holds an animated picture's bytes). */
static BOOL AstryxEntryServes(AstryxImageEntry *entry, CGSize pixelSize, AstryxImageDecodeFit fit, BOOL animated)
{
  if (animated && entry.animated && entry.data == nil) return NO;
  if (entry.full) return YES;
  CGFloat need = AstryxImageDecodeMaxPixel(entry.natural, pixelSize, fit);
  return need > 0 && need <= entry.maxPixel + 0.5;
}

static AstryxImageResult *AstryxResultFromEntry(AstryxImageEntry *entry, AstryxImageCacheType type, BOOL animated)
{
  return [[AstryxImageResult alloc] initWithImage:entry.image natural:entry.natural data:animated ? entry.data : nil animated:entry.animated cacheType:type];
}

/** The animated formats ImageIO plays (CGAnimateImageDataWithBlock). */
static BOOL AstryxIsAnimatedType(CFStringRef type)
{
  if (type == NULL) return NO;
  NSString *uti = (__bridge NSString *)type;
  return [uti isEqualToString:@"com.compuserve.gif"] || [uti isEqualToString:@"public.png"] || [uti isEqualToString:@"org.webmproject.webp"] || [uti isEqualToString:@"public.heics"];
}

/** Decodes `data` for a view of `pixelSize` under `fit`; nil when ImageIO cannot read it. Any queue. */
static AstryxImageEntry *_Nullable AstryxDecode(NSData *data, CGSize pixelSize, AstryxImageDecodeFit fit, BOOL keepAnimated)
{
  CGImageSourceRef source = CGImageSourceCreateWithData((__bridge CFDataRef)data, (__bridge CFDictionaryRef) @{(id)kCGImageSourceShouldCache : @NO});
  if (source == NULL) return nil;
  size_t count = CGImageSourceGetCount(source);
  NSDictionary *properties = count > 0 ? CFBridgingRelease(CGImageSourceCopyPropertiesAtIndex(source, 0, NULL)) : nil;
  CGFloat width = [properties[(id)kCGImagePropertyPixelWidth] doubleValue];
  CGFloat height = [properties[(id)kCGImagePropertyPixelHeight] doubleValue];
  NSInteger orientation = [properties[(id)kCGImagePropertyOrientation] integerValue];
  if (orientation >= 5 && orientation <= 8) {
    CGFloat swap = width;
    width = height;
    height = swap;
  }
  if (width <= 0 || height <= 0) {
    CFRelease(source);
    return nil;
  }
  CGSize natural = CGSizeMake(width, height);
  CGFloat maxPixel = AstryxImageDecodeMaxPixel(natural, pixelSize, fit);
  BOOL full = maxPixel <= 0 || maxPixel >= MAX(width, height);
  NSDictionary *options = @{
    (id)kCGImageSourceCreateThumbnailFromImageAlways : @YES,
    (id)kCGImageSourceCreateThumbnailWithTransform : @YES,
    (id)kCGImageSourceShouldCacheImmediately : @YES,
    (id)kCGImageSourceThumbnailMaxPixelSize : @(full ? MAX(width, height) : maxPixel),
  };
  CGImageRef picture = CGImageSourceCreateThumbnailAtIndex(source, 0, (__bridge CFDictionaryRef)options);
  BOOL animated = count > 1 && AstryxIsAnimatedType(CGImageSourceGetType(source));
  CFRelease(source);
  if (picture == NULL) return nil;
  AstryxImageEntry *entry = [AstryxImageEntry new];
  entry.image = [UIImage imageWithCGImage:picture scale:1 orientation:UIImageOrientationUp];
  entry.maxPixel = MAX(CGImageGetWidth(picture), CGImageGetHeight(picture));
  CGImageRelease(picture);
  entry.natural = natural;
  entry.full = full;
  entry.animated = animated;
  entry.data = animated && keepAnimated ? data : nil;
  return entry;
}

/** The bytes of a `data:` URL (base64 or percent-encoded), or nil. */
static NSData *_Nullable AstryxDataURLBytes(NSURL *url)
{
  NSString *text = url.absoluteString;
  NSRange comma = [text rangeOfString:@","];
  if (comma.location == NSNotFound) return nil;
  NSString *header = [text substringToIndex:comma.location];
  NSString *body = [text substringFromIndex:comma.location + 1];
  if ([header.lowercaseString hasSuffix:@";base64"]) return [[NSData alloc] initWithBase64EncodedString:body.stringByRemovingPercentEncoding ?: body options:NSDataBase64DecodingIgnoreUnknownCharacters];
  return [body.stringByRemovingPercentEncoding dataUsingEncoding:NSUTF8StringEncoding];
}

#pragma mark - Tickets and fetches

@interface AstryxImageTicket ()
@property (atomic) BOOL cancelled;
@property (nonatomic, copy, nullable) void (^onCancel)(void);
@end

@implementation AstryxImageTicket

- (void)cancel
{
  if (self.cancelled) return;
  self.cancelled = YES;
  void (^onCancel)(void) = self.onCancel;
  self.onCancel = nil;
  if (onCancel != nil) onCancel();
}

@end

typedef void (^AstryxFetchCompletion)(NSData *_Nullable data, NSString *_Nullable message);

/** One request in flight for a URL and the loads waiting for it (main queue). */
@interface AstryxImageFetch : NSObject
@property (nonatomic, strong) NSURLSessionDataTask *task;
@property (nonatomic, strong) NSMutableArray<AstryxImageTicket *> *tickets;
@property (nonatomic, strong) NSMutableArray<AstryxFetchCompletion> *completions;
@end

@implementation AstryxImageFetch
@end

/** Answers a client-certificate challenge with the app runtime's identity for the host the load asked for. */
@interface AstryxImageSessionDelegate : NSObject <NSURLSessionTaskDelegate>
@end

@implementation AstryxImageSessionDelegate

- (void)URLSession:(NSURLSession *)session task:(NSURLSessionTask *)task didReceiveChallenge:(NSURLAuthenticationChallenge *)challenge completionHandler:(void (^)(NSURLSessionAuthChallengeDisposition, NSURLCredential *_Nullable))completionHandler
{
  NSURLProtectionSpace *space = challenge.protectionSpace;
  if ([space.authenticationMethod isEqualToString:NSURLAuthenticationMethodClientCertificate] && AstryxAppRuntimeClientIdentityEnabled() &&
      AstryxIdentityPresentsAtHost(task.originalRequest.URL, space.host, space.port)) {
    NSURLCredential *credential = AstryxIdentityCredentialForHost(@"app", space.host);
    completionHandler(credential != nil ? NSURLSessionAuthChallengeUseCredential : NSURLSessionAuthChallengePerformDefaultHandling, credential);
    return;
  }
  completionHandler(NSURLSessionAuthChallengePerformDefaultHandling, nil);
}

@end

#pragma mark - The pipeline

@implementation AstryxImagePipeline {
  NSCache<NSString *, AstryxImageEntry *> *_memory;
  NSURLSession *_session;
  NSMutableDictionary<NSString *, AstryxImageFetch *> *_fetches;
  dispatch_queue_t _io;
  NSURL *_diskDirectory;
  BOOL _diskEnabled;
  // _io only: the store's size (-1 until measured).
  long long _diskSize;
  // The store's generation: one more for each clear (a download records it when it starts).
  std::atomic<NSUInteger> _diskGeneration;
}

+ (instancetype)shared
{
  static AstryxImagePipeline *shared;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    shared = [AstryxImagePipeline new];
  });
  return shared;
}

- (instancetype)init
{
  if (self = [super init]) {
    _memory = [NSCache new];
    _memory.name = @"org.astryx.platform.images";
    _memory.totalCostLimit = (NSUInteger)MIN((unsigned long long)kMemoryCeiling, NSProcessInfo.processInfo.physicalMemory / 16);
    _fetches = [NSMutableDictionary dictionary];
    _io = dispatch_queue_create("org.astryx.platform.images.disk", DISPATCH_QUEUE_SERIAL);
    _diskSize = -1;
    NSURL *caches = [NSFileManager.defaultManager URLsForDirectory:NSCachesDirectory inDomains:NSUserDomainMask].firstObject;
    _diskDirectory = [caches URLByAppendingPathComponent:@"AstryxImages" isDirectory:YES];
    _diskEnabled = AstryxHTTPCachePolicyFromInfoPlist() != AstryxHTTPCachePolicyMemory;
    if (!_diskEnabled) {
      NSURL *directory = _diskDirectory;
      dispatch_async(_io, ^{
        [NSFileManager.defaultManager removeItemAtURL:directory error:nil];
      });
    }
    NSURLSessionConfiguration *configuration = AstryxSessionConfigurationForNamespace(@"app");
    configuration.URLCache = nil;
    configuration.requestCachePolicy = NSURLRequestReloadIgnoringLocalCacheData;
    _session = [NSURLSession sessionWithConfiguration:configuration delegate:[AstryxImageSessionDelegate new] delegateQueue:nil];
    [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(clearMemory) name:UIApplicationDidReceiveMemoryWarningNotification object:nil];
  }
  return self;
}

+ (BOOL)canLoadURL:(NSURL *)url
{
  NSString *scheme = url.scheme.lowercaseString;
  return [scheme isEqualToString:@"https"] || [scheme isEqualToString:@"http"] || [scheme isEqualToString:@"file"] || [scheme isEqualToString:@"data"];
}

+ (nullable NSURL *)URLForURI:(NSString *)uri
{
  if (uri.length == 0) return nil;
  if ([uri hasPrefix:@"/"]) return [NSURL fileURLWithPath:uri];
  return [NSURL URLWithString:uri];
}

/** The cache key of a URL: its text (a `data:` URL by its digest). */
static NSString *AstryxImageKey(NSURL *url)
{
  NSString *text = url.absoluteString;
  return [url.scheme.lowercaseString isEqualToString:@"data"] ? [@"data:" stringByAppendingString:AstryxSHA256Hex(text)] : text;
}

static BOOL AstryxIsRemote(NSURL *url)
{
  NSString *scheme = url.scheme.lowercaseString;
  return [scheme isEqualToString:@"https"] || [scheme isEqualToString:@"http"];
}

- (nullable AstryxImageResult *)memoryResultForURL:(NSURL *)url pixelSize:(CGSize)pixelSize fit:(AstryxImageDecodeFit)fit animated:(BOOL)animated
{
  AstryxImageEntry *entry = [_memory objectForKey:AstryxImageKey(url)];
  return entry != nil && AstryxEntryServes(entry, pixelSize, fit, animated) ? AstryxResultFromEntry(entry, AstryxImageCacheTypeMemory, animated) : nil;
}

- (AstryxImageTicket *)loadURL:(NSURL *)url
                     pixelSize:(CGSize)pixelSize
                           fit:(AstryxImageDecodeFit)fit
                        caches:(AstryxImageCaches)caches
                      priority:(float)priority
                      animated:(BOOL)animated
                    completion:(AstryxImageCompletion)completion
{
  AstryxImageTicket *ticket = [AstryxImageTicket new];
  void (^finish)(AstryxImageResult *, NSString *, NSString *) = ^(AstryxImageResult *result, NSString *reason, NSString *message) {
    dispatch_async(dispatch_get_main_queue(), ^{
      if (!ticket.cancelled) completion(result, reason, message);
    });
  };
  if (![AstryxImagePipeline canLoadURL:url]) {
    finish(nil, @"unsupported-source", @"This image view loads http, https, file and data URLs");
    return ticket;
  }
  NSString *key = AstryxImageKey(url);
  if (caches & AstryxImageCachesMemory) {
    AstryxImageResult *hit = [self memoryResultForURL:url pixelSize:pixelSize fit:fit animated:animated];
    if (hit != nil) {
      finish(hit, nil, nil);
      return ticket;
    }
  }
  NSCache *memory = _memory;
  qos_class_t qos = priority > 0.6 ? QOS_CLASS_USER_INITIATED : priority < 0.4 ? QOS_CLASS_UTILITY : QOS_CLASS_DEFAULT;
  void (^decode)(NSData *, AstryxImageCacheType) = ^(NSData *data, AstryxImageCacheType type) {
    dispatch_async(dispatch_get_global_queue(qos, 0), ^{
      if (ticket.cancelled) return;
      AstryxImageEntry *entry = AstryxDecode(data, pixelSize, fit, animated);
      if (entry == nil) {
        finish(nil, @"unreadable", @"The data is not a picture this device decodes");
        return;
      }
      if (caches & AstryxImageCachesMemory) {
        CGImageRef picture = entry.image.CGImage;
        NSUInteger cost = CGImageGetBytesPerRow(picture) * CGImageGetHeight(picture) + entry.data.length;
        [memory setObject:entry forKey:key cost:cost];
      }
      finish(AstryxResultFromEntry(entry, type, animated), nil, nil);
    });
  };
  if (!AstryxIsRemote(url)) {
    dispatch_async(dispatch_get_global_queue(qos, 0), ^{
      if (ticket.cancelled) return;
      NSData *data = [url.scheme.lowercaseString isEqualToString:@"data"] ? AstryxDataURLBytes(url) : [NSData dataWithContentsOfURL:url options:NSDataReadingMappedIfSafe error:nil];
      if (data.length == 0) {
        finish(nil, @"unreadable", @"The file could not be read");
        return;
      }
      decode(data, AstryxImageCacheTypeDisk);
    });
    return ticket;
  }
  BOOL disk = _diskEnabled && (caches & AstryxImageCachesDisk);
  __weak AstryxImagePipeline *weakSelf = self;
  void (^network)(void) = ^{
    dispatch_async(dispatch_get_main_queue(), ^{
      AstryxImagePipeline *strongSelf = weakSelf;
      if (strongSelf == nil || ticket.cancelled) return;
      [strongSelf fetchURL:url key:key priority:priority ticket:ticket store:disk completion:^(NSData *data, NSString *message) {
        if (data == nil) {
          finish(nil, @"network", message ?: @"The request failed");
          return;
        }
        decode(data, AstryxImageCacheTypeNetwork);
      }];
    });
  };
  if (!disk) {
    network();
    return ticket;
  }
  dispatch_async(_io, ^{
    AstryxImagePipeline *strongSelf = weakSelf;
    if (strongSelf == nil || ticket.cancelled) return;
    NSData *data = [strongSelf readDiskForKey:key];
    if (data != nil) {
      decode(data, AstryxImageCacheTypeDisk);
    } else {
      network();
    }
  });
  return ticket;
}

/** Joins (or starts) the one request for `key`; main queue. `store`: write the bytes to disk. */
- (void)fetchURL:(NSURL *)url key:(NSString *)key priority:(float)priority ticket:(AstryxImageTicket *)ticket store:(BOOL)store completion:(AstryxFetchCompletion)completion
{
  AstryxImageFetch *fetch = _fetches[key];
  if (fetch == nil) {
    fetch = [AstryxImageFetch new];
    fetch.tickets = [NSMutableArray array];
    fetch.completions = [NSMutableArray array];
    NSUInteger generation = _diskGeneration.load();
    __weak AstryxImagePipeline *weakSelf = self;
    NSURLRequest *request = [NSURLRequest requestWithURL:url];
    fetch.task = [_session dataTaskWithRequest:request
                             completionHandler:^(NSData *data, NSURLResponse *response, NSError *error) {
                               NSInteger status = [response isKindOfClass:NSHTTPURLResponse.class] ? ((NSHTTPURLResponse *)response).statusCode : 200;
                               NSString *message = nil;
                               if (error != nil) {
                                 message = AstryxResultText(error.localizedDescription);
                                 data = nil;
                               } else if (status < 200 || status > 299) {
                                 message = [NSString stringWithFormat:@"The server answered HTTP %ld", (long)status];
                                 data = nil;
                               } else if (data.length == 0) {
                                 message = @"The server answered no data";
                                 data = nil;
                               }
                               AstryxImagePipeline *strongSelf = weakSelf;
                               if (data != nil && store && strongSelf != nil) [strongSelf writeDisk:data key:key generation:generation];
                               dispatch_async(dispatch_get_main_queue(), ^{
                                 AstryxImagePipeline *owner = weakSelf;
                                 AstryxImageFetch *done = owner != nil ? owner->_fetches[key] : nil;
                                 if (done == nil) return;
                                 [owner->_fetches removeObjectForKey:key];
                                 for (AstryxFetchCompletion each in done.completions) each(data, message);
                               });
                             }];
    fetch.task.priority = priority;
    _fetches[key] = fetch;
    [fetch.task resume];
  } else if (priority > fetch.task.priority) {
    fetch.task.priority = priority;
  }
  [fetch.tickets addObject:ticket];
  [fetch.completions addObject:[completion copy]];
  __weak AstryxImagePipeline *weakSelf = self;
  __weak AstryxImageFetch *weakFetch = fetch;
  __weak AstryxImageTicket *weakTicket = ticket;
  ticket.onCancel = ^{
    dispatch_async(dispatch_get_main_queue(), ^{
      AstryxImagePipeline *strongSelf = weakSelf;
      AstryxImageFetch *strongFetch = weakFetch;
      if (strongSelf == nil || strongFetch == nil || strongSelf->_fetches[key] != strongFetch) return;
      NSUInteger index = [strongFetch.tickets indexOfObjectIdenticalTo:weakTicket];
      if (index != NSNotFound) {
        [strongFetch.tickets removeObjectAtIndex:index];
        [strongFetch.completions removeObjectAtIndex:index];
      }
      if (strongFetch.tickets.count == 0) {
        [strongSelf->_fetches removeObjectForKey:key];
        [strongFetch.task cancel];
      }
    });
  };
}

- (void)prefetchURL:(NSURL *)url decode:(BOOL)decode completion:(void (^)(BOOL loaded))completion
{
  if (![AstryxImagePipeline canLoadURL:url]) {
    dispatch_async(dispatch_get_main_queue(), ^{
      completion(NO);
    });
    return;
  }
  if (decode || !AstryxIsRemote(url)) {
    // A decode at the picture's own size (a zero pixel size) serves every view; a local picture without a decode has
    // nothing to cache, so it only needs to be readable.
    AstryxImageCaches caches = decode ? (AstryxImageCachesMemory | AstryxImageCachesDisk) : AstryxImageCachesNone;
    [self loadURL:url pixelSize:CGSizeZero fit:AstryxImageDecodeFitCover caches:caches priority:0.25 animated:YES completion:^(AstryxImageResult *result, NSString *reason, NSString *message) {
      completion(result != nil);
    }];
    return;
  }
  if (!_diskEnabled) {
    dispatch_async(dispatch_get_main_queue(), ^{
      completion(NO);
    });
    return;
  }
  NSString *key = AstryxImageKey(url);
  __weak AstryxImagePipeline *weakSelf = self;
  dispatch_async(_io, ^{
    AstryxImagePipeline *strongSelf = weakSelf;
    BOOL stored = strongSelf != nil && [NSFileManager.defaultManager fileExistsAtPath:[strongSelf fileForKey:key].path];
    dispatch_async(dispatch_get_main_queue(), ^{
      AstryxImagePipeline *owner = weakSelf;
      if (stored || owner == nil) {
        completion(stored);
        return;
      }
      [owner fetchURL:url key:key priority:0.25 ticket:[AstryxImageTicket new] store:YES completion:^(NSData *data, NSString *message) {
        completion(data != nil);
      }];
    });
  });
}

#pragma mark Disk

/** The file of `key` in the store. */
- (NSURL *)fileForKey:(NSString *)key
{
  return [_diskDirectory URLByAppendingPathComponent:AstryxSHA256Hex(key) isDirectory:NO];
}

/** _io: the store's bytes, measured once. */
- (void)measureDisk
{
  if (_diskSize >= 0) return;
  long long total = 0;
  NSArray<NSURL *> *files = [NSFileManager.defaultManager contentsOfDirectoryAtURL:_diskDirectory includingPropertiesForKeys:@[ NSURLFileSizeKey ] options:0 error:nil];
  for (NSURL *file in files) {
    NSNumber *size = nil;
    [file getResourceValue:&size forKey:NSURLFileSizeKey error:nil];
    total += size.longLongValue;
  }
  _diskSize = total;
}

/** _io: the stored bytes of `key` (marked used), or nil. */
- (nullable NSData *)readDiskForKey:(NSString *)key
{
  NSURL *file = [self fileForKey:key];
  NSData *data = [NSData dataWithContentsOfURL:file options:NSDataReadingMappedIfSafe error:nil];
  if (data != nil) [file setResourceValue:[NSDate date] forKey:NSURLContentModificationDateKey error:nil];
  return data;
}

/** Any queue: stores `data` for `key` unless the store was cleared since `generation`, then trims past the bound. */
- (void)writeDisk:(NSData *)data key:(NSString *)key generation:(NSUInteger)generation
{
  dispatch_async(_io, ^{
    if (generation != self->_diskGeneration.load()) return;
    [self measureDisk];
    [NSFileManager.defaultManager createDirectoryAtURL:self->_diskDirectory withIntermediateDirectories:YES attributes:nil error:nil];
    NSURL *file = [self fileForKey:key];
    NSNumber *previous = nil;
    [file getResourceValue:&previous forKey:NSURLFileSizeKey error:nil];
    if (![data writeToURL:file options:NSDataWritingAtomic error:nil]) return;
    self->_diskSize += (long long)data.length - previous.longLongValue;
    if ((unsigned long long)self->_diskSize > kDiskLimit) [self trimDisk];
  });
}

/** _io: removes the least recently used files until the store is under the trim target. */
- (void)trimDisk
{
  NSArray<NSURLResourceKey> *keys = @[ NSURLFileSizeKey, NSURLContentModificationDateKey ];
  NSArray<NSURL *> *files = [NSFileManager.defaultManager contentsOfDirectoryAtURL:_diskDirectory includingPropertiesForKeys:keys options:0 error:nil];
  NSMutableDictionary<NSURL *, NSDate *> *used = [NSMutableDictionary dictionaryWithCapacity:files.count];
  NSMutableDictionary<NSURL *, NSNumber *> *sizes = [NSMutableDictionary dictionaryWithCapacity:files.count];
  long long total = 0;
  for (NSURL *file in files) {
    NSDictionary<NSURLResourceKey, id> *values = [file resourceValuesForKeys:keys error:nil];
    NSNumber *size = values[NSURLFileSizeKey] ?: @0;
    sizes[file] = size;
    used[file] = values[NSURLContentModificationDateKey] ?: NSDate.distantPast;
    total += size.longLongValue;
  }
  NSArray<NSURL *> *oldestFirst = [files sortedArrayUsingComparator:^NSComparisonResult(NSURL *a, NSURL *b) {
    return [used[a] ?: NSDate.distantPast compare:used[b] ?: NSDate.distantPast];
  }];
  for (NSURL *file in oldestFirst) {
    if ((unsigned long long)total <= kDiskTrimTarget) break;
    if ([NSFileManager.defaultManager removeItemAtURL:file error:nil]) total -= sizes[file].longLongValue;
  }
  _diskSize = total;
  os_log_info(AstryxImagesLog(), "disk cache trimmed to %lld bytes", total);
}

- (void)clearMemory
{
  [_memory removeAllObjects];
}

- (void)clearDiskWithCompletion:(void (^_Nullable)(void))completion
{
  _diskGeneration += 1;
  dispatch_async(_io, ^{
    [NSFileManager.defaultManager removeItemAtURL:self->_diskDirectory error:nil];
    self->_diskSize = 0;
    if (completion != nil) dispatch_async(dispatch_get_main_queue(), (dispatch_block_t _Nonnull)completion);
  });
}

@end

void AstryxImagePipelineClearAppCaches(void)
{
  AstryxImagePipeline *pipeline = AstryxImagePipeline.shared;
  [pipeline clearMemory];
  [pipeline clearDiskWithCompletion:nil];
}
