// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxPhotoLibraryWork: AstryxPhotoLibrary's work on iOS, the person's photo library,
// read (src/specs/photos/NativeAstryxPhotoLibrary.ts; the Android twin is
// android/…/photos/AstryxPhotoLibraryModule.kt). PhotoKit, read-write access level (reading needs it).
//
// - `getAccess` / `requestAccess`: PHPhotoLibrary's authorization for PHAccessLevelReadWrite; the request asks only while
//   it is not determined (the system shows its prompt once; then only Settings changes it).
// - `presentLimitedPicker` (iOS 15+): PHPhotoLibrary's limited-library picker over the app runtime's presenter (AstryxPresenterForSurface), only
//   with `limited` access; resolves when it closes (the change observer then reports the new selection).
// - `listAssets`: one PHFetchResult per media-type set, newest first by creation date, kept until the library changes so
//   a cursor (`g<generation>:o<offset>`, opaque to JavaScript) pages through one consistent list and a cursor from before
//   a change answers `stale-cursor`; a page reads only its own range. With `albumId` (feature `albums`) the fetch is of
//   that collection's assets, same order and cursor rules; an id PhotoKit does not resolve answers `not-found`.
// - `listAlbums` (feature `albums`): the smart albums PhotoKit lists (not the whole library, Recently Deleted or
//   Hidden), then the person's own albums in their order, each with the count of its assets of the asked types the app
//   can see (a limited app sees only its selection); empty albums are left out. Read on a queue of its own, so counting
//   every album never holds a page of `listAssets`.
// - `getAssetInfo` (feature `asset-info`): the asset's current resource (as `exportAssets` streams it): its original
//   file name and media type. PhotoKit has no public size without reading the file, so `size` is -1.
// - `exportAssets`: one export at a time per module on its own serial queue, each asset in turn, into the runtime's
//   AstryxFiles cache (a hidden temporary file, renamed only if the cache was not cleared since the export was asked:
//   AstryxFilesCache.h). Images: `original` streams the asset's current photo resource (PHAssetResourceManager: an edited
//   photo's full-size render, else the original; HEIC stays HEIC); `jpeg` asks PhotoKit for the current image data and
//   re-encodes it with ImageIO upright (orientation applied), its longest side at most `maxPixels`. Videos: `original` and
//   an MPEG-4 resource stream the stored file; any other container is re-encoded to MP4 (AVAssetExportSession, highest
//   quality). `allowNetwork` lets PhotoKit download an iCloud-only original first; its progress is the first half of an
//   asset's fraction where a download happens; ten minutes without progress fails that asset `download-failed`. Each asset's failure is its own entry; the export goes on.
// - `cancelExport`: marks the export cancelled, cancels the PhotoKit request or export session in flight; the export
//   answers `cancelled` with the files already committed.
// - Change events: the module registers as a PHPhotoLibraryChangeObserver once the app can read (after its first
//   `getAccess`, `requestAccess` or `listAssets`) and re-reads the access when the app becomes active; both coalesce to
//   one `onLibraryChange` a second. The PHAsset and thumbnail caches are dropped on a change.
// - `saveToLibrary` (feature `save-to-library`): one image or video file added with add-only access, never read access
//   (AstryxPhotoSaveRules.h): refused `not-declared` unless Info.plist has NSPhotoLibraryAddUsageDescription (iOS ends an
//   app that asks without it); the add-only authorization (PHAccessLevelAddOnly) asked once when not determined; then a
//   PHAssetCreationRequest adds the file as a photo or video resource (copied, never moved) and the answer names the new
//   asset's local identifier. The media type is the caller's, else the file's extension.
// - A hosted project's runtime gets `not-allowed` from every method (the photo library is the app's alone).
// - Teardown (`invalidate`): the observer goes, running exports are cancelled and answered `unavailable`.
//
// This file has no React Native type: the work answers in the seam's records (AstryxPhotoLibraryModule, seam/README.md)
// and reports its events to its `eventSink`. React Native's Turbo Native Module (AstryxPhotoLibrary.mm) holds one,
// converts each call's request into the seam's record, and answers with the module's payload; another engine
// calls the work directly.
#import "AstryxPhotoLibraryWork.h"
#import "AstryxPhotoAssets.h"
#import "AstryxPhotoSaveRules.h"

#import <AVFoundation/AVFoundation.h>
#import <AstryxPlatform/AstryxFilesCache.h>
#import <AstryxPlatform/AstryxStorageNamespace.h>
#import <AstryxPlatform/AstryxSurfacePresenter.h>
#import <CommonCrypto/CommonDigest.h>
#import <ImageIO/ImageIO.h>
#import <PhotosUI/PhotosUI.h>
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>

static const double kModuleVersion = 1;

static NSDictionary *AstryxPhotoResult(NSString *status, NSString *reason, NSString *message)
{
  return @{@"status" : status, @"reason" : reason, @"message" : message};
}

static NSDictionary *AstryxPhotoAccessAnswer(void)
{
  PHAuthorizationStatus status = AstryxPhotoCurrentStatus();
  return @{@"status" : @"ok", @"reason" : @"", @"message" : @"", @"access" : AstryxPhotoAccessName(status), @"canAsk" : @(status == PHAuthorizationStatusNotDetermined)};
}

static NSDictionary *AstryxPhotoAccessFailure(NSString *reason, NSString *message)
{
  return @{@"status" : @"error", @"reason" : reason, @"message" : message, @"access" : AstryxPhotoAccessName(AstryxPhotoCurrentStatus()), @"canAsk" : @NO};
}

static BOOL AstryxPhotoIsFullDisk(NSError *_Nullable error)
{
  for (NSError *e = error; e != nil; e = e.userInfo[NSUnderlyingErrorKey]) {
    if ([e.domain isEqualToString:NSCocoaErrorDomain] && e.code == NSFileWriteOutOfSpaceError) return YES;
    if ([e.domain isEqualToString:NSPOSIXErrorDomain] && e.code == ENOSPC) return YES;
  }
  return NO;
}

/** An iCloud original PhotoKit could not (or was not allowed to) download. */
static BOOL AstryxPhotoIsCloudFailure(NSError *_Nullable error, NSDictionary *_Nullable info)
{
  if ([info[PHImageResultIsInCloudKey] boolValue]) return YES;
  for (NSError *e = error; e != nil; e = e.userInfo[NSUnderlyingErrorKey]) {
    if ([e.domain isEqualToString:PHPhotosErrorDomain] && e.code == PHPhotosErrorNetworkAccessRequired) return YES;
    if ([e.domain isEqualToString:NSURLErrorDomain]) return YES;
    if ([e.domain isEqualToString:@"CloudPhotoLibraryErrorDomain"]) return YES;
  }
  return NO;
}

// PHAsset's record dates (when the photo was taken, when its record last changed) come from the photo library's database,
// not from a file: they are not the file-timestamp required-reason API (no privacy manifest entry), so they are read
// through these two functions rather than property syntax the privacy check matches on file APIs.
static NSNumber *AstryxPhotoTakenMillis(PHAsset *asset)
{
  NSDate *taken = [asset creationDate];
  return taken != nil ? @(floor(taken.timeIntervalSince1970 * 1000)) : @(-1);
}

static NSTimeInterval AstryxPhotoChangedSeconds(PHAsset *asset)
{
  return [[asset modificationDate] timeIntervalSince1970];
}

static PHAssetResource *_Nullable AstryxPhotoResource(PHAsset *asset, BOOL video);

/** Newest first by creation date, only the asked media types (`image`, `video`). */
static PHFetchOptions *AstryxPhotoFetchOptions(NSSet<NSString *> *types)
{
  PHFetchOptions *options = [PHFetchOptions new];
  options.sortDescriptors = @[ [NSSortDescriptor sortDescriptorWithKey:@"creationDate" ascending:NO] ];
  NSMutableArray<NSNumber *> *mediaTypes = [NSMutableArray array];
  if ([types containsObject:@"image"]) [mediaTypes addObject:@(PHAssetMediaTypeImage)];
  if ([types containsObject:@"video"]) [mediaTypes addObject:@(PHAssetMediaTypeVideo)];
  options.predicate = [NSPredicate predicateWithFormat:@"mediaType IN %@", mediaTypes];
  return options;
}

static NSString *AstryxPhotoSha256(NSString *text)
{
  NSData *data = [text dataUsingEncoding:NSUTF8StringEncoding];
  unsigned char digest[CC_SHA256_DIGEST_LENGTH];
  CC_SHA256(data.bytes, (CC_LONG)data.length, digest);
  NSMutableString *hex = [NSMutableString stringWithCapacity:CC_SHA256_DIGEST_LENGTH * 2];
  for (int i = 0; i < CC_SHA256_DIGEST_LENGTH; i++) [hex appendFormat:@"%02x", digest[i]];
  return hex;
}

#pragma mark - An export

@interface AstryxPhotoExport : NSObject
@property (nonatomic, copy) NSString *requestId;
@property (atomic) BOOL cancelled;
/** What to stop on cancel: the PhotoKit image or data request, or the export session, in flight. */
@property (atomic) PHImageRequestID imageRequest;
@property (atomic) PHAssetResourceDataRequestID dataRequest;
@property (atomic, strong, nullable) AVAssetExportSession *session;
/** The last time the asset in flight made progress (a download or a write), and whether it went too long without. */
@property (atomic) CFAbsoluteTime lastActivity;
@property (atomic) BOOL timedOut;
@end

/** How long an asset may go without progress (a stalled iCloud download) before it fails `download-failed`. A time bound, never a size one. */
static const CFAbsoluteTime kStallSeconds = 600;

@implementation AstryxPhotoExport
- (instancetype)init
{
  if (self = [super init]) {
    _imageRequest = PHInvalidImageRequestID;
    _dataRequest = PHInvalidAssetResourceDataRequestID;
  }
  return self;
}

/**
 * Waits for `done` while the asset makes progress: after kStallSeconds without any, `stall()` stops the request (its
 * handler then signals `done` as cancelled) and the asset is marked timed out.
 */
- (void)wait:(dispatch_semaphore_t)done stall:(dispatch_block_t)stall
{
  self.lastActivity = CFAbsoluteTimeGetCurrent();
  while (dispatch_semaphore_wait(done, dispatch_time(DISPATCH_TIME_NOW, (int64_t)(1 * NSEC_PER_SEC))) != 0) {
    if (!self.timedOut && CFAbsoluteTimeGetCurrent() - self.lastActivity > kStallSeconds) {
      self.timedOut = YES;
      stall();
    }
  }
}

- (void)stop
{
  self.cancelled = YES;
  PHImageRequestID image = self.imageRequest;
  if (image != PHInvalidImageRequestID) [PHImageManager.defaultManager cancelImageRequest:image];
  PHAssetResourceDataRequestID data = self.dataRequest;
  if (data != PHInvalidAssetResourceDataRequestID) [PHAssetResourceManager.defaultManager cancelDataRequest:data];
  [self.session cancelExport];
}
@end

// The work answers in dictionaries internally and in the seam's records at its edge (defined with the module below).
static AstryxPhotoLibrarySeamPhotoAccessResult *AstryxPhotoAccessRecord(NSDictionary *answer);
static AstryxPhotoLibrarySeamPhotoListResult *AstryxPhotoListRecord(NSDictionary *answer);
static AstryxPhotoLibrarySeamPhotoAlbumResult *AstryxPhotoAlbumsRecord(NSDictionary *answer);
static AstryxPhotoLibrarySeamPhotoAssetInfoResult *AstryxPhotoInfoRecord(NSDictionary *answer);
static AstryxPhotoLibrarySeamPhotoExportResult *AstryxPhotoExportRecord(NSDictionary *answer);
static AstryxPhotoLibrarySeamPhotoCancelExportResult *AstryxPhotoCancelRecord(NSDictionary *answer);
static AstryxPhotoLibrarySeamPhotoSaveResult *AstryxPhotoSaveRecord(NSDictionary *answer);

@implementation AstryxPhotoLibraryWork {
  NSString * (^_storageNamespace)(void);
  dispatch_queue_t _listQueue;
  /** Album counts read on their own queue: a first count of every album (right after access is granted) never holds a page. */
  dispatch_queue_t _albumQueue;
  dispatch_queue_t _exportQueue;
  NSMutableDictionary<NSString *, PHFetchResult<PHAsset *> *> *_fetches;
  NSMutableDictionary<NSString *, AstryxPhotoExport *> *_exports;
  BOOL _observing;
  BOOL _changePending;
  BOOL _invalidated;
  NSString *_lastAccess;
  /** Bumped on every library change (on _listQueue): a cursor names the generation its page came from. */
  uint64_t _listGeneration;
}

@synthesize eventSink = _eventSink;

- (instancetype)initWithStorageNamespace:(NSString * (^)(void))storageNamespace
{
  if (self = [super init]) {
    _storageNamespace = [storageNamespace copy];
    _listQueue = dispatch_queue_create("org.astryx.platform.photos.list", dispatch_queue_attr_make_with_qos_class(DISPATCH_QUEUE_SERIAL, QOS_CLASS_USER_INITIATED, 0));
    _albumQueue = dispatch_queue_create("org.astryx.platform.photos.albums", dispatch_queue_attr_make_with_qos_class(DISPATCH_QUEUE_SERIAL, QOS_CLASS_UTILITY, 0));
    _exportQueue = dispatch_queue_create("org.astryx.platform.photos.export", dispatch_queue_attr_make_with_qos_class(DISPATCH_QUEUE_SERIAL, QOS_CLASS_USER_INITIATED, 0));
    _fetches = [NSMutableDictionary dictionary];
    _exports = [NSMutableDictionary dictionary];
  }
  return self;
}

- (void)invalidate
{
  @synchronized(self) {
    _invalidated = YES;
    for (AstryxPhotoExport *job in _exports.allValues) [job stop];
  }
  if (_observing) [PHPhotoLibrary.sharedPhotoLibrary unregisterChangeObserver:self];
  [NSNotificationCenter.defaultCenter removeObserver:self];
}

/** The app's own runtime only: a hosted project's runtime never reads the person's photo library. */
- (BOOL)isProject
{
  return ![_storageNamespace() isEqualToString:@"app"];
}

#pragma mark - Change events

- (void)startObservingIfReadable
{
  @synchronized(self) {
    if (_lastAccess == nil) _lastAccess = AstryxPhotoAccessName(AstryxPhotoCurrentStatus());
    if (_observing || _invalidated || !AstryxPhotoCanRead()) return;
    _observing = YES;
  }
  [PHPhotoLibrary.sharedPhotoLibrary registerChangeObserver:self];
  dispatch_async(dispatch_get_main_queue(), ^{
    [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(appBecameActive) name:UIApplicationDidBecomeActiveNotification object:nil];
  });
}

- (void)appBecameActive
{
  NSString *now = AstryxPhotoAccessName(AstryxPhotoCurrentStatus());
  BOOL changed;
  @synchronized(self) {
    changed = _lastAccess != nil && ![_lastAccess isEqualToString:now];
    _lastAccess = now;
  }
  if (changed) [self libraryChanged:@"access"];
}

- (void)photoLibraryDidChange:(PHChange *)changeInstance
{
  [self libraryChanged:@"library"];
}

/** Drops the fetches and caches at once; one event a second at most (the first goes after a short settle). */
- (void)libraryChanged:(NSString *)reason
{
  AstryxPhotoForgetCaches();
  dispatch_async(_listQueue, ^{
    [self->_fetches removeAllObjects];
    self->_listGeneration += 1;
  });
  @synchronized(self) {
    if (_changePending || _invalidated) return;
    _changePending = YES;
  }
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(1 * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
    @synchronized(self) {
      self->_changePending = NO;
      if (self->_invalidated) return;
    }
    [self.eventSink onLibraryChange:reason];
  });
  // Access turned on from Settings while the module was not observing yet: start now.
  if ([reason isEqualToString:@"access"]) [self startObservingIfReadable];
}

#pragma mark - Access

- (AstryxPhotoLibrarySeamConstants *)constants
{
  return [[AstryxPhotoLibrarySeamConstants alloc] initWithVersion:kModuleVersion];
}

- (void)getAccess:(void (^)(AstryxPhotoLibrarySeamPhotoAccessResult *))resolveResult reject:(AstryxSeamReject)reject
{
  void (^resolve)(NSDictionary *) = ^(NSDictionary *answer) {
    resolveResult(AstryxPhotoAccessRecord(answer));
  };
  if (self.isProject) return resolve(AstryxPhotoAccessFailure(@"not-allowed", @"A hosted project may not read the photo library"));
  [self startObservingIfReadable];
  resolve(AstryxPhotoAccessAnswer());
}

- (void)requestAccess:(void (^)(AstryxPhotoLibrarySeamPhotoAccessResult *))resolveResult reject:(AstryxSeamReject)reject
{
  void (^resolve)(NSDictionary *) = ^(NSDictionary *answer) {
    resolveResult(AstryxPhotoAccessRecord(answer));
  };
  if (self.isProject) return resolve(AstryxPhotoAccessFailure(@"not-allowed", @"A hosted project may not read the photo library"));
  if (AstryxPhotoCurrentStatus() != PHAuthorizationStatusNotDetermined) {
    [self startObservingIfReadable];
    return resolve(AstryxPhotoAccessAnswer());
  }
  [PHPhotoLibrary requestAuthorizationForAccessLevel:PHAccessLevelReadWrite
                                             handler:^(PHAuthorizationStatus status) {
                                               @synchronized(self) {
                                                 self->_lastAccess = AstryxPhotoAccessName(status);
                                               }
                                               [self startObservingIfReadable];
                                               resolve(AstryxPhotoAccessAnswer());
                                             }];
}

- (void)presentLimitedPicker:(void (^)(AstryxPhotoLibrarySeamPhotoAccessResult *))resolveResult reject:(AstryxSeamReject)reject
{
  void (^resolve)(NSDictionary *) = ^(NSDictionary *answer) {
    resolveResult(AstryxPhotoAccessRecord(answer));
  };
  if (self.isProject) return resolve(AstryxPhotoAccessFailure(@"not-allowed", @"A hosted project may not read the photo library"));
  if (@available(iOS 15.0, *)) {
    if (AstryxPhotoCurrentStatus() != PHAuthorizationStatusLimited) return resolve(AstryxPhotoAccessFailure(@"invalid-option", @"The picker changes a limited selection: access is not limited"));
    [self startObservingIfReadable];
    dispatch_async(dispatch_get_main_queue(), ^{
      // The app runtime's presenter: the key window's top controller, or the host's chrome window over a shown hosted
      // project (AstryxSurfacePresenter.h; this module serves only the app's runtime).
      UIViewController *top = AstryxPresenterForSurface(nil, nil);
      if (top == nil) return resolve(AstryxPhotoAccessFailure(@"unavailable", @"No view controller to present the picker from"));
      [PHPhotoLibrary.sharedPhotoLibrary presentLimitedLibraryPickerFromViewController:top
                                                                     completionHandler:^(NSArray<NSString *> *_Nonnull identifiers) {
                                                                       resolve(AstryxPhotoAccessAnswer());
                                                                     }];
    });
  } else {
    resolve(AstryxPhotoAccessFailure(@"unsupported", @"The limited-library picker needs iOS 15"));
  }
}

#pragma mark - Listing

- (void)listAssets:(AstryxPhotoLibrarySeamPhotoListRequest *)request resolve:(void (^)(AstryxPhotoLibrarySeamPhotoListResult *))resolveResult reject:(AstryxSeamReject)reject
{
  void (^resolve)(NSDictionary *) = ^(NSDictionary *answer) {
    resolveResult(AstryxPhotoListRecord(answer));
  };
  NSDictionary *empty = @{@"assets" : @[], @"nextCursor" : @""};
  NSMutableDictionary *(^failure)(NSString *, NSString *) = ^NSMutableDictionary *(NSString *reason, NSString *message) {
    NSMutableDictionary *answer = [AstryxPhotoResult(@"error", reason, message) mutableCopy];
    [answer addEntriesFromDictionary:empty];
    return answer;
  };
  if (self.isProject) return resolve(failure(@"not-allowed", @"A hosted project may not read the photo library"));
  double pageSize = request.pageSize;
  if (!(pageSize >= 1 && pageSize == floor(pageSize) && pageSize <= (double)NSIntegerMax)) return resolve(failure(@"invalid-option", @"pageSize: a whole number from 1"));
  NSString *cursor = request.cursor ?: @"";
  NSInteger offset = 0;
  long long cursorGeneration = -1;
  if (cursor.length > 0) {
    NSScanner *scanner = [NSScanner scannerWithString:cursor];
    if (![scanner scanString:@"g" intoString:nil] || ![scanner scanLongLong:&cursorGeneration] || ![scanner scanString:@":o" intoString:nil] || ![scanner scanInteger:&offset] || !scanner.isAtEnd || offset < 0 || cursorGeneration < 0) {
      return resolve(failure(@"invalid-option", @"cursor: a nextCursor this module answered"));
    }
  }
  NSMutableSet<NSString *> *types = [NSMutableSet set];
  for (NSString *type in request.mediaTypes) {
    if (![type isEqualToString:@"image"] && ![type isEqualToString:@"video"]) return resolve(failure(@"invalid-option", [NSString stringWithFormat:@"mediaTypes: %@", type]));
    [types addObject:type];
  }
  if (types.count == 0) [types addObjectsFromArray:@[ @"image", @"video" ]];
  NSString *albumId = request.albumId ?: @"";
  if (!AstryxPhotoCanRead()) return resolve(failure(@"denied", @"The app has no photo access"));
  [self startObservingIfReadable];
  NSInteger count = (NSInteger)pageSize;
  dispatch_async(_listQueue, ^{
    @autoreleasepool {
      // A position in the list as it was: after a library change the same offset names other assets.
      if (cursorGeneration >= 0 && (uint64_t)cursorGeneration != self->_listGeneration) {
        return resolve(failure(@"stale-cursor", @"The library changed since that page: start again from the newest"));
      }
      NSString *key = [[[types.allObjects sortedArrayUsingSelector:@selector(compare:)] componentsJoinedByString:@","] stringByAppendingFormat:@"|%@", albumId];
      PHFetchResult<PHAsset *> *fetch = self->_fetches[key];
      if (fetch == nil) {
        PHFetchOptions *options = AstryxPhotoFetchOptions(types);
        if (albumId.length > 0) {
          PHAssetCollection *album = [PHAssetCollection fetchAssetCollectionsWithLocalIdentifiers:@[ albumId ] options:nil].firstObject;
          if (album == nil) return resolve(failure(@"not-found", @"No album of that id is visible to the app"));
          fetch = [PHAsset fetchAssetsInAssetCollection:album options:options];
        } else {
          fetch = [PHAsset fetchAssetsWithOptions:options];
        }
        self->_fetches[key] = fetch;
      }
      NSInteger total = (NSInteger)fetch.count;
      NSMutableArray<NSDictionary *> *assets = [NSMutableArray array];
      if (offset < total) {
        NSInteger end = MIN(total, offset + count);
        NSIndexSet *range = [NSIndexSet indexSetWithIndexesInRange:NSMakeRange((NSUInteger)offset, (NSUInteger)(end - offset))];
        for (PHAsset *asset in [fetch objectsAtIndexes:range]) {
          BOOL video = asset.mediaType == PHAssetMediaTypeVideo;
          [assets addObject:@{
            @"id" : asset.localIdentifier,
            @"mediaType" : video ? @"video" : @"image",
            @"width" : @(asset.pixelWidth),
            @"height" : @(asset.pixelHeight),
            @"creationDate" : AstryxPhotoTakenMillis(asset),
            @"duration" : @(video ? asset.duration : 0),
          }];
        }
      }
      NSInteger next = offset + count;
      resolve(@{@"status" : @"ok", @"reason" : @"", @"message" : @"", @"assets" : assets, @"nextCursor" : next < total ? [NSString stringWithFormat:@"g%llu:o%ld", self->_listGeneration, (long)next] : @""});
    }
  });
}

#pragma mark - Albums and asset info

- (void)listAlbums:(AstryxPhotoLibrarySeamPhotoAlbumRequest *)request resolve:(void (^)(AstryxPhotoLibrarySeamPhotoAlbumResult *))resolveResult reject:(AstryxSeamReject)reject
{
  void (^resolve)(NSDictionary *) = ^(NSDictionary *answer) {
    resolveResult(AstryxPhotoAlbumsRecord(answer));
  };
  NSMutableDictionary *(^failure)(NSString *, NSString *) = ^NSMutableDictionary *(NSString *reason, NSString *message) {
    NSMutableDictionary *answer = [AstryxPhotoResult(@"error", reason, message) mutableCopy];
    answer[@"albums"] = @[];
    return answer;
  };
  if (self.isProject) return resolve(failure(@"not-allowed", @"A hosted project may not read the photo library"));
  NSMutableSet<NSString *> *types = [NSMutableSet set];
  for (NSString *type in request.mediaTypes) {
    if (![type isEqualToString:@"image"] && ![type isEqualToString:@"video"]) return resolve(failure(@"invalid-option", [NSString stringWithFormat:@"mediaTypes: %@", type]));
    [types addObject:type];
  }
  if (types.count == 0) [types addObjectsFromArray:@[ @"image", @"video" ]];
  if (!AstryxPhotoCanRead()) return resolve(failure(@"denied", @"The app has no photo access"));
  [self startObservingIfReadable];
  dispatch_async(_albumQueue, ^{
    @autoreleasepool {
      PHFetchOptions *options = AstryxPhotoFetchOptions(types);
      NSMutableArray<NSDictionary *> *albums = [NSMutableArray array];
      void (^add)(PHAssetCollection *, NSString *) = ^(PHAssetCollection *collection, NSString *kind) {
        NSUInteger count = [PHAsset fetchAssetsInAssetCollection:collection options:options].count;
        if (count == 0) return;
        [albums addObject:@{@"id" : collection.localIdentifier, @"title" : collection.localizedTitle ?: @"", @"kind" : kind, @"count" : @(count)}];
      };
      // The whole library is listAssets without an album; Recently Deleted and Hidden are not the app's to show.
      NSSet<NSNumber *> *skipped = [NSSet setWithArray:@[ @(PHAssetCollectionSubtypeSmartAlbumUserLibrary), @(PHAssetCollectionSubtypeSmartAlbumAllHidden), @(1000000201) ]];
      PHFetchResult<PHAssetCollection *> *smart = [PHAssetCollection fetchAssetCollectionsWithType:PHAssetCollectionTypeSmartAlbum subtype:PHAssetCollectionSubtypeAny options:nil];
      for (PHAssetCollection *collection in smart) {
        if ([skipped containsObject:@(collection.assetCollectionSubtype)]) continue;
        add(collection, @"smart");
      }
      PHFetchResult<PHCollection *> *mine = [PHCollectionList fetchTopLevelUserCollectionsWithOptions:nil];
      for (PHCollection *collection in mine) {
        if ([collection isKindOfClass:PHAssetCollection.class]) add((PHAssetCollection *)collection, @"user");
      }
      resolve(@{@"status" : @"ok", @"reason" : @"", @"message" : @"", @"albums" : albums});
    }
  });
}

- (void)getAssetInfo:(AstryxPhotoLibrarySeamPhotoAssetInfoRequest *)request resolve:(void (^)(AstryxPhotoLibrarySeamPhotoAssetInfoResult *))resolveResult reject:(AstryxSeamReject)reject
{
  void (^resolve)(NSDictionary *) = ^(NSDictionary *answer) {
    resolveResult(AstryxPhotoInfoRecord(answer));
  };
  NSString *identifier = request.idField ?: @"";
  NSMutableDictionary *(^failure)(NSString *, NSString *) = ^NSMutableDictionary *(NSString *reason, NSString *message) {
    NSMutableDictionary *answer = [AstryxPhotoResult(@"error", reason, message) mutableCopy];
    [answer addEntriesFromDictionary:@{@"id" : identifier, @"name" : @"", @"mimeType" : @"", @"size" : @(-1)}];
    return answer;
  };
  if (self.isProject) return resolve(failure(@"not-allowed", @"A hosted project may not read the photo library"));
  if (identifier.length == 0) return resolve(failure(@"invalid-option", @"id: an asset id listAssets answered"));
  if (!AstryxPhotoCanRead()) return resolve(failure(@"denied", @"The app has no photo access"));
  dispatch_async(_listQueue, ^{
    @autoreleasepool {
      PHAsset *asset = AstryxPhotoAssetForIdentifier(identifier);
      if (asset == nil) return resolve(failure(@"not-found", @"No asset of that id is visible to the app"));
      PHAssetResource *resource = AstryxPhotoResource(asset, asset.mediaType == PHAssetMediaTypeVideo);
      UTType *type = resource != nil ? [UTType typeWithIdentifier:resource.uniformTypeIdentifier] : nil;
      resolve(@{@"status" : @"ok", @"reason" : @"", @"message" : @"", @"id" : identifier, @"name" : resource.originalFilename ?: @"", @"mimeType" : type.preferredMIMEType ?: @"", @"size" : @(-1)});
    }
  });
}

#pragma mark - Export

- (void)exportAssets:(AstryxPhotoLibrarySeamPhotoExportRequest *)request resolve:(void (^)(AstryxPhotoLibrarySeamPhotoExportResult *))resolveResult reject:(AstryxSeamReject)reject
{
  void (^resolve)(NSDictionary *) = ^(NSDictionary *answer) {
    resolveResult(AstryxPhotoExportRecord(answer));
  };
  NSDictionary *(^failure)(NSString *, NSString *) = ^NSDictionary *(NSString *reason, NSString *message) {
    NSMutableDictionary *answer = [AstryxPhotoResult(@"error", reason, message) mutableCopy];
    answer[@"files"] = @[];
    answer[@"failures"] = @[];
    return answer;
  };
  if (self.isProject) return resolve(failure(@"not-allowed", @"A hosted project may not read the photo library"));
  NSString *requestId = request.requestId ?: @"";
  NSString *format = request.format ?: @"";
  double maxPixels = request.maxPixels;
  double quality = request.quality;
  BOOL allowNetwork = request.allowNetwork;
  NSMutableArray<NSString *> *ids = [NSMutableArray array];
  for (NSString *identifier in request.ids) {
    if (identifier.length > 0) [ids addObject:identifier];
  }
  if (requestId.length == 0) return resolve(failure(@"invalid-option", @"A requestId"));
  if (ids.count == 0) return resolve(failure(@"invalid-option", @"ids: one or more asset ids"));
  if (![format isEqualToString:@"jpeg"] && ![format isEqualToString:@"original"]) return resolve(failure(@"invalid-option", @"format: jpeg or original"));
  if (!(maxPixels >= 0 && maxPixels == floor(maxPixels) && maxPixels <= (double)NSIntegerMax)) return resolve(failure(@"invalid-option", @"maxPixels: a whole number from 0"));
  if (!(quality >= 0 && quality <= 1)) return resolve(failure(@"invalid-option", @"quality: 0 to 1"));
  if (!AstryxPhotoCanRead()) return resolve(failure(@"denied", @"The app has no photo access"));
  NSString *ns = _storageNamespace();
  AstryxPhotoExport *job = [AstryxPhotoExport new];
  job.requestId = requestId;
  @synchronized(self) {
    if (_invalidated) return resolve(failure(@"unavailable", @"The module was torn down"));
    if (_exports[requestId] != nil) return resolve(failure(@"invalid-option", @"An export of that requestId is still running"));
    _exports[requestId] = job;
  }
  // Read at the call's entry: a cache clear (a sign-out) after this call drops what this export writes.
  uint64_t generation = AstryxFilesCacheGeneration(ns);
  dispatch_async(_exportQueue, ^{
    NSMutableArray<NSDictionary *> *files = [NSMutableArray array];
    NSMutableArray<NSDictionary *> *failures = [NSMutableArray array];
    for (NSUInteger index = 0; index < ids.count; index++) {
      NSString *identifier = ids[index];
      if (job.cancelled) {
        [failures addObject:@{@"id" : identifier, @"reason" : @"cancelled", @"message" : @"Cancelled"}];
        continue;
      }
      @autoreleasepool {
        NSDictionary *outcome = [self exportIdentifier:identifier index:index count:ids.count job:job format:format maxPixels:(NSInteger)maxPixels quality:quality allowNetwork:allowNetwork ns:ns generation:generation];
        if (outcome[@"uri"] != nil) [files addObject:outcome];
        else [failures addObject:outcome];
      }
    }
    @synchronized(self) {
      [self->_exports removeObjectForKey:requestId];
    }
    BOOL torn;
    @synchronized(self) {
      torn = self->_invalidated;
    }
    NSString *status = job.cancelled ? (torn ? @"error" : @"cancelled") : @"ok";
    NSString *reason = job.cancelled ? (torn ? @"unavailable" : @"cancelled") : @"";
    // A full disk is reported per asset: the export answers ok with what was written (one asset's failure never fails the rest).
    resolve(@{@"status" : status, @"reason" : reason, @"message" : job.cancelled ? @"Cancelled" : @"", @"files" : files, @"failures" : failures});
  });
}

- (void)cancelExport:(AstryxPhotoLibrarySeamPhotoCancelExportRequest *)request resolve:(void (^)(AstryxPhotoLibrarySeamPhotoCancelExportResult *))resolveResult reject:(AstryxSeamReject)reject
{
  void (^resolve)(NSDictionary *) = ^(NSDictionary *answer) {
    resolveResult(AstryxPhotoCancelRecord(answer));
  };
  NSString *requestId = request.requestId ?: @"";
  AstryxPhotoExport *job;
  @synchronized(self) {
    job = _exports[requestId];
  }
  if (job == nil) return resolve(AstryxPhotoResult(@"error", @"not-found", [NSString stringWithFormat:@"No export %@", requestId]));
  [job stop];
  resolve(AstryxPhotoResult(@"ok", @"", @""));
}

/** Progress for one asset, at most ten a second (the last, 1, always goes). */
- (void)progress:(AstryxPhotoExport *)job identifier:(NSString *)identifier index:(NSUInteger)index count:(NSUInteger)count fraction:(double)fraction last:(CFAbsoluteTime *)last
{
  CFAbsoluteTime now = CFAbsoluteTimeGetCurrent();
  job.lastActivity = now;
  if (fraction < 1 && now - *last < 0.1) return;
  *last = now;
  NSString *requestId = job.requestId;
  double clamped = MIN(1, MAX(0, fraction));
  dispatch_async(dispatch_get_main_queue(), ^{
    [self.eventSink onExportProgress:requestId idValue:identifier index:(double)index count:(double)count fraction:clamped];
  });
}

static NSDictionary *AstryxPhotoItemFailure(NSString *identifier, NSString *reason, NSString *message)
{
  return @{@"id" : identifier, @"reason" : reason, @"message" : message};
}

/** The asset's current resource of the kind asked (an edit's full-size render first, else the original). */
static PHAssetResource *_Nullable AstryxPhotoResource(PHAsset *asset, BOOL video)
{
  NSArray<PHAssetResource *> *resources = [PHAssetResource assetResourcesForAsset:asset];
  PHAssetResourceType full = video ? PHAssetResourceTypeFullSizeVideo : PHAssetResourceTypeFullSizePhoto;
  PHAssetResourceType original = video ? PHAssetResourceTypeVideo : PHAssetResourceTypePhoto;
  for (PHAssetResource *resource in resources) {
    if (resource.type == full) return resource;
  }
  for (PHAssetResource *resource in resources) {
    if (resource.type == original) return resource;
  }
  return nil;
}

- (NSDictionary *)exportIdentifier:(NSString *)identifier
                             index:(NSUInteger)index
                             count:(NSUInteger)count
                               job:(AstryxPhotoExport *)job
                            format:(NSString *)format
                         maxPixels:(NSInteger)maxPixels
                           quality:(double)quality
                      allowNetwork:(BOOL)allowNetwork
                                ns:(NSString *)ns
                        generation:(uint64_t)generation
{
  PHAsset *asset = AstryxPhotoAssetForIdentifier(identifier);
  if (asset == nil) return AstryxPhotoItemFailure(identifier, @"missing", @"No such asset, or not visible to this app");
  BOOL video = asset.mediaType == PHAssetMediaTypeVideo;
  if (!video && asset.mediaType != PHAssetMediaTypeImage) return AstryxPhotoItemFailure(identifier, @"unreadable", @"Not a photo or a video");
  CFAbsoluteTime last = 0;
  // The file's name: the asset, its last change and the export's options, so the same export lands on the same file.
  NSTimeInterval modified = AstryxPhotoChangedSeconds(asset);
  NSString *base = AstryxPhotoSha256([NSString stringWithFormat:@"%@|%.3f|%@|%ld|%.3f", identifier, modified, format, (long)maxPixels, quality]);
  BOOL stream = [format isEqualToString:@"original"];
  PHAssetResource *resource = nil;
  if (video) {
    resource = AstryxPhotoResource(asset, YES);
    UTType *type = resource != nil ? [UTType typeWithIdentifier:resource.uniformTypeIdentifier] : nil;
    // An MPEG-4 file is already what `jpeg` asks for a video: streamed, not re-encoded.
    if (!stream && type != nil && [type conformsToType:UTTypeMPEG4Movie]) stream = YES;
  } else if (stream) {
    resource = AstryxPhotoResource(asset, NO);
  }
  if (stream) {
    if (resource == nil) return AstryxPhotoItemFailure(identifier, @"unreadable", @"The asset has no stored resource");
    return [self streamResource:resource asset:asset identifier:identifier video:video index:index count:count job:job allowNetwork:allowNetwork base:base ns:ns generation:generation last:&last];
  }
  if (video) return [self encodeVideo:asset identifier:identifier index:index count:count job:job allowNetwork:allowNetwork base:base ns:ns generation:generation last:&last];
  return [self encodeImage:asset identifier:identifier index:index count:count job:job maxPixels:maxPixels quality:quality allowNetwork:allowNetwork base:base ns:ns generation:generation last:&last];
}

- (NSDictionary *)commit:(NSURL *)temporary
                    name:(NSString *)name
              identifier:(NSString *)identifier
                mimeType:(NSString *)mimeType
                   video:(BOOL)video
                    size:(CGSize)size
                   bytes:(unsigned long long)bytes
                     job:(AstryxPhotoExport *)job
                      ns:(NSString *)ns
              generation:(uint64_t)generation
{
  if (job.cancelled) {
    [NSFileManager.defaultManager removeItemAtURL:temporary error:nil];
    return AstryxPhotoItemFailure(identifier, @"cancelled", @"Cancelled");
  }
  NSURL *committed = AstryxFilesCommitIfGeneration(ns, generation, temporary, name);
  if (committed == nil) return AstryxPhotoItemFailure(identifier, @"cancelled", @"The cache was cleared while the export ran");
  return @{
    @"id" : identifier,
    @"uri" : committed.absoluteString,
    @"name" : name,
    @"mimeType" : mimeType,
    @"mediaType" : video ? @"video" : @"image",
    @"width" : @((NSInteger)size.width),
    @"height" : @((NSInteger)size.height),
    @"size" : @(bytes),
  };
}

/** The stored bytes of `resource`, streamed to a hidden temporary file (iCloud downloaded first when allowed). */
- (NSDictionary *)streamResource:(PHAssetResource *)resource
                           asset:(PHAsset *)asset
                      identifier:(NSString *)identifier
                           video:(BOOL)video
                           index:(NSUInteger)index
                           count:(NSUInteger)count
                             job:(AstryxPhotoExport *)job
                    allowNetwork:(BOOL)allowNetwork
                            base:(NSString *)base
                              ns:(NSString *)ns
                      generation:(uint64_t)generation
                            last:(CFAbsoluteTime *)last
{
  UTType *type = [UTType typeWithIdentifier:resource.uniformTypeIdentifier];
  NSString *extension = type.preferredFilenameExtension ?: resource.originalFilename.pathExtension.lowercaseString ?: (video ? @"mov" : @"jpg");
  NSString *mimeType = type.preferredMIMEType ?: (video ? @"video/quicktime" : @"application/octet-stream");
  NSString *name = [NSString stringWithFormat:@"photo-%@.%@", base, extension];
  NSURL *temporary = AstryxFilesTemporaryURLForName(ns, name);
  if (temporary == nil) return AstryxPhotoItemFailure(identifier, @"io", @"The cache folder could not be created");
  if (![NSFileManager.defaultManager createFileAtPath:temporary.path contents:nil attributes:nil]) return AstryxPhotoItemFailure(identifier, @"io", @"The file could not be created");
  NSFileHandle *handle = [NSFileHandle fileHandleForWritingToURL:temporary error:nil];
  if (handle == nil) return AstryxPhotoItemFailure(identifier, @"io", @"The file could not be opened");
  PHAssetResourceRequestOptions *options = [PHAssetResourceRequestOptions new];
  options.networkAccessAllowed = allowNetwork;
  __block unsigned long long written = 0;
  __block NSError *writeError = nil;
  __block CFAbsoluteTime lastProgress = *last;
  options.progressHandler = ^(double progress) {
    [self progress:job identifier:identifier index:index count:count fraction:progress * 0.99 last:&lastProgress];
  };
  dispatch_semaphore_t done = dispatch_semaphore_create(0);
  __block NSError *requestError = nil;
  PHAssetResourceDataRequestID requestID = [PHAssetResourceManager.defaultManager requestDataForAssetResource:resource
      options:options
      dataReceivedHandler:^(NSData *_Nonnull data) {
        if (writeError != nil || job.cancelled) return;
        job.lastActivity = CFAbsoluteTimeGetCurrent();
        NSError *error = nil;
        if (![handle writeData:data error:&error]) {
          writeError = error ?: [NSError errorWithDomain:NSCocoaErrorDomain code:NSFileWriteUnknownError userInfo:nil];
          [job stop];
          return;
        }
        written += data.length;
      }
      completionHandler:^(NSError *_Nullable error) {
        requestError = error;
        dispatch_semaphore_signal(done);
      }];
  job.dataRequest = requestID;
  if (job.cancelled) [PHAssetResourceManager.defaultManager cancelDataRequest:requestID];
  job.timedOut = NO;
  [job wait:done
      stall:^{
        [PHAssetResourceManager.defaultManager cancelDataRequest:requestID];
      }];
  job.dataRequest = PHInvalidAssetResourceDataRequestID;
  [handle closeAndReturnError:nil];
  *last = lastProgress;
  if (writeError != nil || requestError != nil || job.cancelled || job.timedOut) {
    [NSFileManager.defaultManager removeItemAtURL:temporary error:nil];
    if (job.timedOut && !job.cancelled) return AstryxPhotoItemFailure(identifier, @"download-failed", @"The iCloud original made no progress for ten minutes");
    if (writeError != nil) return AstryxPhotoItemFailure(identifier, AstryxPhotoIsFullDisk(writeError) ? @"no-space" : @"io", @"The file could not be written");
    if (job.cancelled) return AstryxPhotoItemFailure(identifier, @"cancelled", @"Cancelled");
    if (AstryxPhotoIsCloudFailure(requestError, nil)) return AstryxPhotoItemFailure(identifier, @"download-failed", requestError.localizedDescription ?: @"The iCloud original did not download");
    return AstryxPhotoItemFailure(identifier, @"unreadable", requestError.localizedDescription ?: @"The asset could not be read");
  }
  [self progress:job identifier:identifier index:index count:count fraction:1 last:last];
  return [self commit:temporary name:name identifier:identifier mimeType:mimeType video:video size:CGSizeMake(asset.pixelWidth, asset.pixelHeight) bytes:written job:job ns:ns generation:generation];
}

/** An image as an upright JPEG, its longest side at most `maxPixels` (0 = full size). */
- (NSDictionary *)encodeImage:(PHAsset *)asset
                   identifier:(NSString *)identifier
                        index:(NSUInteger)index
                        count:(NSUInteger)count
                          job:(AstryxPhotoExport *)job
                    maxPixels:(NSInteger)maxPixels
                      quality:(double)quality
                 allowNetwork:(BOOL)allowNetwork
                         base:(NSString *)base
                           ns:(NSString *)ns
                   generation:(uint64_t)generation
                         last:(CFAbsoluteTime *)last
{
  PHImageRequestOptions *options = [PHImageRequestOptions new];
  options.networkAccessAllowed = allowNetwork;
  options.version = PHImageRequestOptionsVersionCurrent;
  options.deliveryMode = PHImageRequestOptionsDeliveryModeHighQualityFormat;
  __block CFAbsoluteTime lastProgress = *last;
  options.progressHandler = ^(double progress, NSError *_Nullable error, BOOL *stop, NSDictionary *_Nullable info) {
    if (job.cancelled) *stop = YES;
    [self progress:job identifier:identifier index:index count:count fraction:progress * 0.9 last:&lastProgress];
  };
  dispatch_semaphore_t done = dispatch_semaphore_create(0);
  __block NSData *imageData = nil;
  __block NSDictionary *imageInfo = nil;
  PHImageRequestID requestID = [PHImageManager.defaultManager requestImageDataAndOrientationForAsset:asset
                                                                                             options:options
                                                                                       resultHandler:^(NSData *_Nullable data, NSString *_Nullable uti, CGImagePropertyOrientation orientation, NSDictionary *_Nullable info) {
                                                                                         imageData = data;
                                                                                         imageInfo = info;
                                                                                         dispatch_semaphore_signal(done);
                                                                                       }];
  job.imageRequest = requestID;
  if (job.cancelled) [PHImageManager.defaultManager cancelImageRequest:requestID];
  job.timedOut = NO;
  [job wait:done
      stall:^{
        [PHImageManager.defaultManager cancelImageRequest:requestID];
      }];
  job.imageRequest = PHInvalidImageRequestID;
  *last = lastProgress;
  if (job.timedOut && !job.cancelled) return AstryxPhotoItemFailure(identifier, @"download-failed", @"The iCloud original made no progress for ten minutes");
  if (job.cancelled || [imageInfo[PHImageCancelledKey] boolValue]) return AstryxPhotoItemFailure(identifier, @"cancelled", @"Cancelled");
  if (imageData == nil) {
    NSError *error = imageInfo[PHImageErrorKey];
    if (AstryxPhotoIsCloudFailure(error, imageInfo)) return AstryxPhotoItemFailure(identifier, @"download-failed", error.localizedDescription ?: @"The iCloud original did not download");
    return AstryxPhotoItemFailure(identifier, @"unreadable", error.localizedDescription ?: @"The image could not be read");
  }
  CGImageSourceRef source = CGImageSourceCreateWithData((__bridge CFDataRef)imageData, NULL);
  if (source == NULL) return AstryxPhotoItemFailure(identifier, @"unreadable", @"Not an image ImageIO reads");
  NSDictionary *properties = CFBridgingRelease(CGImageSourceCopyPropertiesAtIndex(source, 0, NULL));
  double width = [properties[(NSString *)kCGImagePropertyPixelWidth] doubleValue];
  double height = [properties[(NSString *)kCGImagePropertyPixelHeight] doubleValue];
  double longest = MAX(width, height);
  if (longest <= 0) longest = MAX(asset.pixelWidth, asset.pixelHeight);
  double bound = maxPixels > 0 ? MIN((double)maxPixels, longest) : longest;
  // One decode at the asked size with the orientation applied (an upright JPEG; a full-size export decodes it whole).
  NSDictionary *thumbnailOptions = @{
    (NSString *)kCGImageSourceCreateThumbnailFromImageAlways : @YES,
    (NSString *)kCGImageSourceCreateThumbnailWithTransform : @YES,
    (NSString *)kCGImageSourceShouldCacheImmediately : @YES,
    (NSString *)kCGImageSourceThumbnailMaxPixelSize : @(bound),
  };
  CGImageRef image = CGImageSourceCreateThumbnailAtIndex(source, 0, (__bridge CFDictionaryRef)thumbnailOptions);
  CFRelease(source);
  imageData = nil;
  if (image == NULL) return AstryxPhotoItemFailure(identifier, @"unreadable", @"The image could not be decoded");
  if (job.cancelled) {
    CGImageRelease(image);
    return AstryxPhotoItemFailure(identifier, @"cancelled", @"Cancelled");
  }
  CGSize size = CGSizeMake(CGImageGetWidth(image), CGImageGetHeight(image));
  NSString *name = [NSString stringWithFormat:@"photo-%@.jpg", base];
  NSURL *temporary = AstryxFilesTemporaryURLForName(ns, name);
  if (temporary == nil) {
    CGImageRelease(image);
    return AstryxPhotoItemFailure(identifier, @"io", @"The cache folder could not be created");
  }
  NSMutableData *jpeg = [NSMutableData data];
  CGImageDestinationRef destination = CGImageDestinationCreateWithData((__bridge CFMutableDataRef)jpeg, (__bridge CFStringRef)UTTypeJPEG.identifier, 1, NULL);
  BOOL encoded = NO;
  if (destination != NULL) {
    CGImageDestinationAddImage(destination, image, (__bridge CFDictionaryRef) @{(NSString *)kCGImageDestinationLossyCompressionQuality : @(quality)});
    encoded = CGImageDestinationFinalize(destination);
    CFRelease(destination);
  }
  CGImageRelease(image);
  if (!encoded) {
    [NSFileManager.defaultManager removeItemAtURL:temporary error:nil];
    return AstryxPhotoItemFailure(identifier, @"error", @"The JPEG encoder failed");
  }
  NSError *writeError = nil;
  if (![jpeg writeToURL:temporary options:0 error:&writeError]) {
    [NSFileManager.defaultManager removeItemAtURL:temporary error:nil];
    return AstryxPhotoItemFailure(identifier, AstryxPhotoIsFullDisk(writeError) ? @"no-space" : @"io", @"The file could not be written");
  }
  [self progress:job identifier:identifier index:index count:count fraction:1 last:last];
  return [self commit:temporary name:name identifier:identifier mimeType:@"image/jpeg" video:NO size:size bytes:jpeg.length job:job ns:ns generation:generation];
}

/** A video in a container other than MPEG-4, re-encoded to MP4 (AVAssetExportSession, highest quality). */
- (NSDictionary *)encodeVideo:(PHAsset *)asset
                   identifier:(NSString *)identifier
                        index:(NSUInteger)index
                        count:(NSUInteger)count
                          job:(AstryxPhotoExport *)job
                 allowNetwork:(BOOL)allowNetwork
                         base:(NSString *)base
                           ns:(NSString *)ns
                   generation:(uint64_t)generation
                         last:(CFAbsoluteTime *)last
{
  PHVideoRequestOptions *options = [PHVideoRequestOptions new];
  options.networkAccessAllowed = allowNetwork;
  options.version = PHVideoRequestOptionsVersionCurrent;
  options.deliveryMode = PHVideoRequestOptionsDeliveryModeHighQualityFormat;
  __block CFAbsoluteTime lastProgress = *last;
  // The download (if any) is the first half of the asset's progress; the encode the second.
  options.progressHandler = ^(double progress, NSError *_Nullable error, BOOL *stop, NSDictionary *_Nullable info) {
    if (job.cancelled) *stop = YES;
    [self progress:job identifier:identifier index:index count:count fraction:progress * 0.5 last:&lastProgress];
  };
  dispatch_semaphore_t ready = dispatch_semaphore_create(0);
  __block AVAssetExportSession *session = nil;
  __block NSDictionary *sessionInfo = nil;
  PHImageRequestID requestID = [PHImageManager.defaultManager requestExportSessionForVideo:asset
                                                                                   options:options
                                                                              exportPreset:AVAssetExportPresetHighestQuality
                                                                             resultHandler:^(AVAssetExportSession *_Nullable exportSession, NSDictionary *_Nullable info) {
                                                                               session = exportSession;
                                                                               sessionInfo = info;
                                                                               dispatch_semaphore_signal(ready);
                                                                             }];
  job.imageRequest = requestID;
  if (job.cancelled) [PHImageManager.defaultManager cancelImageRequest:requestID];
  job.timedOut = NO;
  [job wait:ready
      stall:^{
        [PHImageManager.defaultManager cancelImageRequest:requestID];
      }];
  job.imageRequest = PHInvalidImageRequestID;
  if (job.timedOut && !job.cancelled) return AstryxPhotoItemFailure(identifier, @"download-failed", @"The iCloud original made no progress for ten minutes");
  if (job.cancelled || [sessionInfo[PHImageCancelledKey] boolValue]) return AstryxPhotoItemFailure(identifier, @"cancelled", @"Cancelled");
  if (session == nil) {
    NSError *error = sessionInfo[PHImageErrorKey];
    if (AstryxPhotoIsCloudFailure(error, sessionInfo)) return AstryxPhotoItemFailure(identifier, @"download-failed", error.localizedDescription ?: @"The iCloud original did not download");
    return AstryxPhotoItemFailure(identifier, @"unreadable", error.localizedDescription ?: @"The video could not be read");
  }
  NSString *name = [NSString stringWithFormat:@"photo-%@.mp4", base];
  NSURL *temporary = AstryxFilesTemporaryURLForName(ns, name);
  if (temporary == nil) return AstryxPhotoItemFailure(identifier, @"io", @"The cache folder could not be created");
  // The session writes the file itself and refuses an existing one: the reserved temporary name is free.
  [NSFileManager.defaultManager removeItemAtURL:temporary error:nil];
  session.outputURL = temporary;
  session.outputFileType = AVFileTypeMPEG4;
  session.shouldOptimizeForNetworkUse = YES;
  job.session = session;
  dispatch_semaphore_t done = dispatch_semaphore_create(0);
  [session exportAsynchronouslyWithCompletionHandler:^{
    dispatch_semaphore_signal(done);
  }];
  if (job.cancelled) [session cancelExport];
  while (dispatch_semaphore_wait(done, dispatch_time(DISPATCH_TIME_NOW, (int64_t)(0.1 * NSEC_PER_SEC))) != 0) {
    [self progress:job identifier:identifier index:index count:count fraction:0.5 + session.progress * 0.49 last:&lastProgress];
  }
  job.session = nil;
  *last = lastProgress;
  if (session.status != AVAssetExportSessionStatusCompleted || job.cancelled) {
    [NSFileManager.defaultManager removeItemAtURL:temporary error:nil];
    if (job.cancelled || session.status == AVAssetExportSessionStatusCancelled) return AstryxPhotoItemFailure(identifier, @"cancelled", @"Cancelled");
    return AstryxPhotoItemFailure(identifier, AstryxPhotoIsFullDisk(session.error) ? @"no-space" : @"io", session.error.localizedDescription ?: @"The video could not be written");
  }
  NSNumber *bytes = nil;
  [temporary getResourceValue:&bytes forKey:NSURLFileSizeKey error:nil];
  [self progress:job identifier:identifier index:index count:count fraction:1 last:last];
  return [self commit:temporary name:name identifier:identifier mimeType:@"video/mp4" video:YES size:CGSizeMake(asset.pixelWidth, asset.pixelHeight) bytes:bytes.unsignedLongLongValue job:job ns:ns generation:generation];
}


#pragma mark - Save (add-only)

- (void)saveToLibrary:(AstryxPhotoLibrarySeamPhotoSaveRequest *)request resolve:(void (^)(AstryxPhotoLibrarySeamPhotoSaveResult *))resolveResult reject:(AstryxSeamReject)reject
{
  void (^resolve)(NSDictionary *) = ^(NSDictionary *answer) {
    resolveResult(AstryxPhotoSaveRecord(answer));
  };
  NSMutableDictionary *(^failure)(NSString *, NSString *) = ^NSMutableDictionary *(NSString *reason, NSString *message) {
    NSMutableDictionary *answer = [AstryxPhotoResult(@"error", reason, message) mutableCopy];
    [answer addEntriesFromDictionary:@{@"id" : @"", @"mediaType" : @""}];
    return answer;
  };
  if (self.isProject) return resolve(failure(@"not-allowed", @"A hosted project may not add to the photo library"));
  @synchronized(self) {
    if (_invalidated) return resolve(failure(@"unavailable", @"The module was torn down"));
  }
  if (!AstryxPhotoSaveDeclared(NSBundle.mainBundle.infoDictionary)) {
    return resolve(failure(@"not-declared", @"Info.plist has no NSPhotoLibraryAddUsageDescription: turn on the config plugin's photos option saveToLibrary"));
  }
  NSString *requested = request.mediaType ?: @"";
  if (requested.length > 0 && ![requested isEqualToString:@"image"] && ![requested isEqualToString:@"video"]) {
    return resolve(failure(@"invalid-option", [NSString stringWithFormat:@"mediaType: %@", requested]));
  }
  NSURL *url = [NSURL URLWithString:request.uri ?: @""];
  if (url == nil || !url.isFileURL || url.path.length == 0) return resolve(failure(@"invalid-option", @"uri: a file:// URI"));
  BOOL directory = NO;
  if (![NSFileManager.defaultManager fileExistsAtPath:url.path isDirectory:&directory] || directory || ![NSFileManager.defaultManager isReadableFileAtPath:url.path]) {
    return resolve(failure(@"not-found", @"No readable file at that URI"));
  }
  NSString *mediaType = AstryxPhotoSaveMediaType(requested, url.pathExtension);
  if (mediaType == nil) {
    return resolve(failure(@"unsupported-type", [NSString stringWithFormat:@"Neither an image nor a video: .%@ (pass mediaType when the file has no telling extension)", url.pathExtension]));
  }
  BOOL video = [mediaType isEqualToString:@"video"];
  void (^write)(void) = ^{
    __block NSString *identifier = @"";
    [PHPhotoLibrary.sharedPhotoLibrary
        performChanges:^{
          PHAssetCreationRequest *creation = [PHAssetCreationRequest creationRequestForAsset];
          PHAssetResourceCreationOptions *options = [PHAssetResourceCreationOptions new];
          options.shouldMoveFile = NO;
          [creation addResourceWithType:video ? PHAssetResourceTypeVideo : PHAssetResourceTypePhoto fileURL:url options:options];
          identifier = creation.placeholderForCreatedAsset.localIdentifier ?: @"";
        }
        completionHandler:^(BOOL success, NSError *_Nullable error) {
          if (success) return resolve(@{@"status" : @"ok", @"reason" : @"", @"message" : @"", @"id" : identifier, @"mediaType" : mediaType});
          NSString *reason = AstryxPhotoSaveReasonForError(error);
          resolve(failure(reason, error.localizedDescription ?: @"The photo library did not add the file"));
        }];
  };
  void (^decide)(PHAuthorizationStatus, BOOL) = ^(PHAuthorizationStatus status, BOOL asked) {
    switch (AstryxPhotoSaveAccessStepFor((NSInteger)status)) {
      case AstryxPhotoSaveAccessStepWrite:
        return write();
      case AstryxPhotoSaveAccessStepRestricted:
        return resolve(failure(@"denied", @"A device policy does not allow adding to the photo library"));
      case AstryxPhotoSaveAccessStepDenied:
        return resolve(failure(@"denied", asked ? @"The person did not allow adding to the photo library" : @"Adding to the photo library is off for this app: only Settings changes it"));
      case AstryxPhotoSaveAccessStepAsk:
        // Asked once and still not determined (the prompt could not show): never a write without an answer.
        return resolve(failure(@"denied", @"The add-only prompt was not answered"));
    }
  };
  PHAuthorizationStatus status = [PHPhotoLibrary authorizationStatusForAccessLevel:PHAccessLevelAddOnly];
  if (AstryxPhotoSaveAccessStepFor((NSInteger)status) != AstryxPhotoSaveAccessStepAsk) return decide(status, NO);
  [PHPhotoLibrary requestAuthorizationForAccessLevel:PHAccessLevelAddOnly
                                             handler:^(PHAuthorizationStatus answered) {
                                               decide(answered, YES);
                                             }];
}
@end


static NSString *AstryxText(id value)
{
  return [value isKindOfClass:NSString.class] ? value : @"";
}

static double AstryxNumber(id value, double fallback)
{
  return [value isKindOfClass:NSNumber.class] ? [value doubleValue] : fallback;
}

/** The answer dictionaries the work builds, as the seam's records (the same fields, read defensively). */
static AstryxPhotoLibrarySeamPhotoAccessResult *AstryxPhotoAccessRecord(NSDictionary *answer)
{
  return [[AstryxPhotoLibrarySeamPhotoAccessResult alloc] initWithStatus:AstryxText(answer[@"status"]) reason:AstryxText(answer[@"reason"]) message:AstryxText(answer[@"message"]) access:AstryxText(answer[@"access"]) canAsk:[answer[@"canAsk"] boolValue]];
}

static AstryxPhotoLibrarySeamPhotoListResult *AstryxPhotoListRecord(NSDictionary *answer)
{
  NSMutableArray<AstryxPhotoLibrarySeamPhotoAssetRecord *> *assets = [NSMutableArray array];
  for (NSDictionary *asset in answer[@"assets"]) {
    [assets addObject:[[AstryxPhotoLibrarySeamPhotoAssetRecord alloc] initWithIdField:AstryxText(asset[@"id"]) mediaType:AstryxText(asset[@"mediaType"]) width:AstryxNumber(asset[@"width"], 0) height:AstryxNumber(asset[@"height"], 0) creationDate:AstryxNumber(asset[@"creationDate"], -1) duration:AstryxNumber(asset[@"duration"], 0)]];
  }
  return [[AstryxPhotoLibrarySeamPhotoListResult alloc] initWithStatus:AstryxText(answer[@"status"]) reason:AstryxText(answer[@"reason"]) message:AstryxText(answer[@"message"]) assets:assets nextCursor:AstryxText(answer[@"nextCursor"])];
}

static AstryxPhotoLibrarySeamPhotoAlbumResult *AstryxPhotoAlbumsRecord(NSDictionary *answer)
{
  NSMutableArray<AstryxPhotoLibrarySeamPhotoAlbumRecord *> *albums = [NSMutableArray array];
  for (NSDictionary *album in answer[@"albums"]) {
    [albums addObject:[[AstryxPhotoLibrarySeamPhotoAlbumRecord alloc] initWithIdField:AstryxText(album[@"id"]) title:AstryxText(album[@"title"]) kind:AstryxText(album[@"kind"]) count:AstryxNumber(album[@"count"], 0)]];
  }
  return [[AstryxPhotoLibrarySeamPhotoAlbumResult alloc] initWithStatus:AstryxText(answer[@"status"]) reason:AstryxText(answer[@"reason"]) message:AstryxText(answer[@"message"]) albums:albums];
}

static AstryxPhotoLibrarySeamPhotoAssetInfoResult *AstryxPhotoInfoRecord(NSDictionary *answer)
{
  return [[AstryxPhotoLibrarySeamPhotoAssetInfoResult alloc] initWithStatus:AstryxText(answer[@"status"]) reason:AstryxText(answer[@"reason"]) message:AstryxText(answer[@"message"]) idField:AstryxText(answer[@"id"]) name:AstryxText(answer[@"name"]) mimeType:AstryxText(answer[@"mimeType"]) size:AstryxNumber(answer[@"size"], -1)];
}

static AstryxPhotoLibrarySeamPhotoExportResult *AstryxPhotoExportRecord(NSDictionary *answer)
{
  NSMutableArray<AstryxPhotoLibrarySeamPhotoExportedFile *> *files = [NSMutableArray array];
  for (NSDictionary *file in answer[@"files"]) {
    [files addObject:[[AstryxPhotoLibrarySeamPhotoExportedFile alloc] initWithIdField:AstryxText(file[@"id"]) uri:AstryxText(file[@"uri"]) name:AstryxText(file[@"name"]) mimeType:AstryxText(file[@"mimeType"]) mediaType:AstryxText(file[@"mediaType"]) width:AstryxNumber(file[@"width"], 0) height:AstryxNumber(file[@"height"], 0) size:AstryxNumber(file[@"size"], 0)]];
  }
  NSMutableArray<AstryxPhotoLibrarySeamPhotoExportFailure *> *failures = [NSMutableArray array];
  for (NSDictionary *failure in answer[@"failures"]) {
    [failures addObject:[[AstryxPhotoLibrarySeamPhotoExportFailure alloc] initWithIdField:AstryxText(failure[@"id"]) reason:AstryxText(failure[@"reason"]) message:AstryxText(failure[@"message"])]];
  }
  return [[AstryxPhotoLibrarySeamPhotoExportResult alloc] initWithStatus:AstryxText(answer[@"status"]) reason:AstryxText(answer[@"reason"]) message:AstryxText(answer[@"message"]) files:files failures:failures];
}

static AstryxPhotoLibrarySeamPhotoCancelExportResult *AstryxPhotoCancelRecord(NSDictionary *answer)
{
  return [[AstryxPhotoLibrarySeamPhotoCancelExportResult alloc] initWithStatus:AstryxText(answer[@"status"]) reason:AstryxText(answer[@"reason"]) message:AstryxText(answer[@"message"])];
}

static AstryxPhotoLibrarySeamPhotoSaveResult *AstryxPhotoSaveRecord(NSDictionary *answer)
{
  return [[AstryxPhotoLibrarySeamPhotoSaveResult alloc] initWithStatus:AstryxText(answer[@"status"]) reason:AstryxText(answer[@"reason"]) message:AstryxText(answer[@"message"]) idField:AstryxText(answer[@"id"]) mediaType:AstryxText(answer[@"mediaType"])];
}
