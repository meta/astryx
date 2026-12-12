// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. See AstryxPhotoAssets.h.
#import "AstryxPhotoAssets.h"

typedef void (^AstryxPhotoThumbnailCompletion)(UIImage *_Nullable image, BOOL final, NSString *_Nullable reason);

/** How close a request's cell is to the screen: what the loader decodes first. */
typedef NS_ENUM(NSUInteger, AstryxPhotoThumbnailPriority) {
  /** On screen (or asked for by a caller with no cell). */
  AstryxPhotoThumbnailPriorityVisible = 0,
  /** Within a screen of it, in any direction: next in a scroll. */
  AstryxPhotoThumbnailPriorityNear = 1,
  /** Further off, or not in a window. */
  AstryxPhotoThumbnailPriorityFar = 2,
};

@interface AstryxPhotoThumbnailRequest ()
- (instancetype)initWithIdentifier:(NSString *)identifier
                         pixelSize:(CGSize)pixelSize
                              fill:(BOOL)fill
                            viewer:(nullable UIView *)viewer
                        completion:(AstryxPhotoThumbnailCompletion)completion;
- (void)setRequestID:(PHImageRequestID)requestID;
/** The PhotoKit request in flight, which no longer belongs to this request (a slot handed to a cell on screen). */
- (PHImageRequestID)takeRequestID;
@property (nonatomic, readonly, getter=isCancelled) BOOL cancelled;
// The loader's bookkeeping, main thread only.
@property (nonatomic, readonly) NSString *identifier;
@property (nonatomic, readonly) CGSize pixelSize;
@property (nonatomic, readonly) BOOL fill;
@property (nonatomic, readonly) BOOL hasViewer;
@property (nonatomic, weak, readonly) UIView *viewer;
@property (nonatomic, copy, readonly) AstryxPhotoThumbnailCompletion completion;
@property (nonatomic, strong, nullable) PHAsset *asset;
@property (nonatomic) uint64_t sequence;
@property (nonatomic) AstryxPhotoThumbnailPriority priority;
/** Bumped whenever the request leaves a decode slot: a PhotoKit answer for an earlier start is stale. */
@property (nonatomic) NSUInteger startToken;
@property (nonatomic) BOOL running;
@end

@interface AstryxPhotoThumbnails ()
@property (nonatomic, readonly) PHCachingImageManager *manager;
- (void)requestWasCancelled:(AstryxPhotoThumbnailRequest *)request;
#if ASTRYX_TEST_SEAMS
- (void)resetSchedulerForTesting;
- (NSArray<NSString *> *)runningIdentifiersForTesting;
- (NSUInteger)waitingCountForTesting;
- (BOOL)answerRunning:(NSString *)identifier image:(UIImage *)image final:(BOOL)final;
#endif
@end

NSString *AstryxPhotoAccessName(PHAuthorizationStatus status)
{
  switch (status) {
    case PHAuthorizationStatusAuthorized:
      return @"full";
    case PHAuthorizationStatusLimited:
      return @"limited";
    case PHAuthorizationStatusDenied:
      return @"denied";
    case PHAuthorizationStatusRestricted:
      return @"restricted";
    case PHAuthorizationStatusNotDetermined:
      return @"undetermined";
  }
  return @"denied";
}

PHAuthorizationStatus AstryxPhotoCurrentStatus(void)
{
  return [PHPhotoLibrary authorizationStatusForAccessLevel:PHAccessLevelReadWrite];
}

BOOL AstryxPhotoCanRead(void)
{
  PHAuthorizationStatus status = AstryxPhotoCurrentStatus();
  return status == PHAuthorizationStatusAuthorized || status == PHAuthorizationStatusLimited;
}

static NSCache<NSString *, PHAsset *> *AstryxPhotoAssetCache(void)
{
  static NSCache *cache;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    cache = [NSCache new];
    cache.name = @"org.astryx.platform.photos.assets";
  });
  return cache;
}

static NSCache<NSString *, UIImage *> *AstryxPhotoImageCache(void)
{
  static NSCache *cache;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    cache = [NSCache new];
    cache.name = @"org.astryx.platform.photos.thumbnails";
    // A cost of decoded bytes: NSCache evicts under memory pressure on its own; this keeps the steady state to a few
    // screens of a grid (a soft target the system may exceed or shrink, not a limit on what may be shown).
    cache.totalCostLimit = 64 * 1024 * 1024;
  });
  return cache;
}

/**
 * The last final picture of each asset and fit at any size: the stand-in a cell draws while its picture at a new size
 * decodes. Mostly the very images the size-keyed cache holds (shared, not copied), kept a little longer, plus the
 * pictures cells let go of when they are reused (a fling reuses cells faster than the new size decodes).
 */
static NSCache<NSString *, UIImage *> *AstryxPhotoLatestCache(void)
{
  static NSCache *cache;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    cache = [NSCache new];
    cache.name = @"org.astryx.platform.photos.latest";
    // Mostly the very images the size-keyed cache holds (shared, not copied): this bounds only what it keeps past them.
    cache.totalCostLimit = 32 * 1024 * 1024;
  });
  return cache;
}

static NSString *AstryxPhotoLatestKey(NSString *identifier, BOOL fill)
{
  return [NSString stringWithFormat:@"%@|%d", identifier, fill ? 1 : 0];
}

static NSUInteger AstryxPhotoImageCost(UIImage *image)
{
  CGImageRef cg = image.CGImage;
  return cg != NULL ? CGImageGetBytesPerRow(cg) * CGImageGetHeight(cg) : 0;
}

/** Looks up, in one PhotoKit fetch, the assets of `identifiers` the asset cache does not hold yet (any thread). */
static void AstryxPhotoPrefetchAssets(NSArray<NSString *> *identifiers)
{
  NSMutableOrderedSet<NSString *> *missing = [NSMutableOrderedSet orderedSet];
  for (NSString *identifier in identifiers) {
    if (identifier.length > 0 && [AstryxPhotoAssetCache() objectForKey:identifier] == nil) [missing addObject:identifier];
  }
  if (missing.count == 0) return;
  PHFetchResult<PHAsset *> *found = [PHAsset fetchAssetsWithLocalIdentifiers:missing.array options:nil];
  [found enumerateObjectsUsingBlock:^(PHAsset *asset, NSUInteger index, BOOL *stop) {
    [AstryxPhotoAssetCache() setObject:asset forKey:asset.localIdentifier];
  }];
}

/** Where thumbnail requests look up their assets: off the main thread, one batch at a time. */
static dispatch_queue_t AstryxPhotoLookupQueue(void)
{
  static dispatch_queue_t queue;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    queue = dispatch_queue_create("org.astryx.platform.photos.lookup", dispatch_queue_attr_make_with_qos_class(DISPATCH_QUEUE_SERIAL, QOS_CLASS_USER_INITIATED, 0));
  });
  return queue;
}

PHAsset *_Nullable AstryxPhotoAssetForIdentifier(NSString *identifier)
{
  if (identifier.length == 0) return nil;
  PHAsset *cached = [AstryxPhotoAssetCache() objectForKey:identifier];
  if (cached != nil) return cached;
  PHAsset *asset = [PHAsset fetchAssetsWithLocalIdentifiers:@[ identifier ] options:nil].firstObject;
  if (asset != nil) [AstryxPhotoAssetCache() setObject:asset forKey:identifier];
  return asset;
}

/**
 * Each asset's latest final picture that is still alive anywhere (a view shows it, a cache holds it), by asset and fit:
 * weak values, so it keeps nothing alive itself. A cell given an asset another cell shows (a column change moves photos
 * between cells) finds it here whatever the bounded caches let go.
 */
static NSMapTable<NSString *, UIImage *> *AstryxPhotoLiveTable(void)
{
  static NSMapTable *table;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    table = [NSMapTable strongToWeakObjectsMapTable];
  });
  return table;
}

/** Pictures views dropped during this main-queue turn, kept until it ends (main thread). */
static NSMutableArray<UIImage *> *AstryxPhotoDroppedThisTurn(void)
{
  static NSMutableArray *dropped;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    dropped = [NSMutableArray array];
  });
  return dropped;
}

static void AstryxPhotoForgetLive(void)
{
  NSMapTable *table = AstryxPhotoLiveTable();
  @synchronized(table) {
    [table removeAllObjects];
  }
  if (NSThread.isMainThread) [AstryxPhotoDroppedThisTurn() removeAllObjects];
  else dispatch_async(dispatch_get_main_queue(), ^{
    [AstryxPhotoDroppedThisTurn() removeAllObjects];
  });
}

void AstryxPhotoForgetCaches(void)
{
  [AstryxPhotoAssetCache() removeAllObjects];
  [AstryxPhotoImageCache() removeAllObjects];
  [AstryxPhotoLatestCache() removeAllObjects];
  AstryxPhotoForgetLive();
}

void AstryxPhotoKeepDroppedPicture(UIImage *_Nullable image, NSString *_Nullable identifier, BOOL fill)
{
  if (image == nil || identifier == nil) return;
  NSString *key = AstryxPhotoLatestKey(identifier, fill);
  NSMapTable *table = AstryxPhotoLiveTable();
  @synchronized(table) {
    // A picture still alive for the asset is as new as this one or newer (a final picture at the new size).
    if ([table objectForKey:key] == nil) [table setObject:image forKey:key];
  }
  // A reused cell's picture outlives the cell in the bounded latest cache: a fling reuses cells long before their new
  // size decodes, and the cell later given this asset draws it instead of an empty frame.
  if ([AstryxPhotoLatestCache() objectForKey:key] == nil) [AstryxPhotoLatestCache() setObject:image forKey:key cost:AstryxPhotoImageCost(image)];
  NSMutableArray *dropped = AstryxPhotoDroppedThisTurn();
  // The whole mount transaction of a column change runs in one main-queue turn: the pictures it drops stay alive for
  // the cells it gives them to, and go once the turn ends.
  if (dropped.count == 0) dispatch_async(dispatch_get_main_queue(), ^{
    [AstryxPhotoDroppedThisTurn() removeAllObjects];
  });
  [dropped addObject:image];
}

static NSString *AstryxPhotoImageKey(NSString *identifier, CGSize pixelSize, BOOL fill)
{
  return [NSString stringWithFormat:@"%@|%ldx%ld|%d", identifier, (long)lround(pixelSize.width), (long)lround(pixelSize.height), fill ? 1 : 0];
}

/** Keeps a final picture for its size and as the asset's latest (any thread: NSCache is thread-safe). */
static void AstryxPhotoRemember(UIImage *image, NSString *identifier, CGSize pixelSize, BOOL fill)
{
  NSUInteger cost = AstryxPhotoImageCost(image);
  [AstryxPhotoImageCache() setObject:image forKey:AstryxPhotoImageKey(identifier, pixelSize, fill) cost:cost];
  [AstryxPhotoLatestCache() setObject:image forKey:AstryxPhotoLatestKey(identifier, fill) cost:cost];
  NSMapTable *table = AstryxPhotoLiveTable();
  @synchronized(table) {
    [table setObject:image forKey:AstryxPhotoLatestKey(identifier, fill)];
  }
}

BOOL AstryxPhotoKeepsShownPicture(NSString *_Nullable shownAssetId, BOOL shownFill, NSString *assetId, BOOL fill)
{
  return shownAssetId != nil && [shownAssetId isEqualToString:assetId] && shownFill == fill;
}

/**
 * Where a request's cell is now: on screen, within a screen of it, or further. Read from the cell's frame in its window,
 * so a scroll or a fling moves it between classes without the cell saying anything. Main thread.
 */
static AstryxPhotoThumbnailPriority AstryxPhotoPriorityOf(AstryxPhotoThumbnailRequest *request)
{
  if (!request.hasViewer) return AstryxPhotoThumbnailPriorityVisible;
  UIView *viewer = request.viewer;
  UIWindow *window = viewer.window;
  if (viewer == nil || window == nil || viewer.hidden) return AstryxPhotoThumbnailPriorityFar;
  CGRect frame = [viewer convertRect:viewer.bounds toView:nil];
  CGRect screen = window.bounds;
  if (CGRectIntersectsRect(frame, screen)) return AstryxPhotoThumbnailPriorityVisible;
  if (CGRectIntersectsRect(frame, CGRectInset(screen, -screen.size.width, -screen.size.height))) return AstryxPhotoThumbnailPriorityNear;
  return AstryxPhotoThumbnailPriorityFar;
}

/**
 * How many PhotoKit requests of cells off screen run at once. PhotoKit answers its requests in the order they arrive; a
 * column change asks for every live cell of the draw distance at its new size at once (hundreds, most of them off
 * screen), and a fling right after it brings cells into view whose requests would queue behind all of those (a page of
 * empty cells for seconds). The loader keeps the rest itself and hands each free slot to the cell closest to the screen,
 * newest first. Enough slots that the rows just off screen (small pictures decode fast) are ready when a fling right
 * after a change reveals them; few enough that a cell a fling reaches waits behind a handful, not hundreds.
 */
static const NSUInteger AstryxPhotoMaxInFlight = 24;

/**
 * Cells on screen are not held to that, nor counted in it: a screen of the densest grid starts at once beside the few
 * off-screen requests, up to this many requests in all. Past the cap above, each one on screen that starts takes a slot
 * from a cell now far off screen, so what PhotoKit works on stays about the screen.
 */
static const NSUInteger AstryxPhotoMaxVisibleInFlight = 128;

/** How many waiting requests one off-main asset lookup takes, those closest to the screen first. */
static const NSUInteger AstryxPhotoLookupBatch = 64;

#if ASTRYX_TEST_SEAMS
static BOOL sHoldRequestsForTesting = NO;
static BOOL sRecordStartsForTesting = NO;

/** Waiting requests: @[identifier, request, pixel size, fill, completion]. Main thread. */
static NSMutableArray<NSArray *> *AstryxPhotoHeldRequests(void)
{
  static NSMutableArray *held;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    held = [NSMutableArray array];
  });
  return held;
}

/** Identifiers of the requests the loader started while recording, in start order. Main thread. */
static NSMutableArray<NSString *> *AstryxPhotoStartLog(void)
{
  static NSMutableArray *log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = [NSMutableArray array];
  });
  return log;
}

void AstryxPhotoThumbnailsDropBoundedCachesForTesting(void)
{
  [AstryxPhotoImageCache() removeAllObjects];
  [AstryxPhotoLatestCache() removeAllObjects];
}

void AstryxPhotoThumbnailsHoldRequestsForTesting(BOOL hold)
{
  sHoldRequestsForTesting = hold;
  if (!hold) [AstryxPhotoHeldRequests() removeAllObjects];
}

NSUInteger AstryxPhotoThumbnailsDeliverForTesting(NSString *identifier, UIImage *image, BOOL final)
{
  NSUInteger answered = 0;
  for (NSArray *held in [AstryxPhotoHeldRequests() copy]) {
    if (![held[0] isEqualToString:identifier]) continue;
    AstryxPhotoThumbnailRequest *request = held[1];
    if (final || request.isCancelled) [AstryxPhotoHeldRequests() removeObjectIdenticalTo:held];
    if (request.isCancelled) continue;
    if (final) AstryxPhotoRemember(image, identifier, [held[2] CGSizeValue], [held[3] boolValue]);
    answered += 1;
    ((void (^)(UIImage *_Nullable, BOOL, NSString *_Nullable))held[4])(image, final, nil);
  }
  return answered;
}
#endif

@implementation AstryxPhotoThumbnailRequest {
  PHImageRequestID _requestID;
  BOOL _cancelled;
}

- (instancetype)initWithIdentifier:(NSString *)identifier
                         pixelSize:(CGSize)pixelSize
                              fill:(BOOL)fill
                            viewer:(nullable UIView *)viewer
                        completion:(AstryxPhotoThumbnailCompletion)completion
{
  if (self = [super init]) {
    _requestID = PHInvalidImageRequestID;
    _identifier = [identifier copy];
    _pixelSize = pixelSize;
    _fill = fill;
    _hasViewer = viewer != nil;
    _viewer = viewer;
    _completion = [completion copy];
  }
  return self;
}

- (void)setRequestID:(PHImageRequestID)requestID
{
  BOOL cancelled;
  @synchronized(self) {
    _requestID = requestID;
    cancelled = _cancelled;
  }
  // Cancelled while PhotoKit was being asked: the PhotoKit request goes as soon as it exists.
  if (cancelled && requestID != PHInvalidImageRequestID) [AstryxPhotoThumbnails.shared.manager cancelImageRequest:requestID];
}

- (PHImageRequestID)takeRequestID
{
  @synchronized(self) {
    PHImageRequestID requestID = _requestID;
    _requestID = PHInvalidImageRequestID;
    return requestID;
  }
}

- (BOOL)isCancelled
{
  @synchronized(self) {
    return _cancelled;
  }
}

- (void)cancel
{
  PHImageRequestID requestID;
  @synchronized(self) {
    if (_cancelled) return;
    _cancelled = YES;
    requestID = _requestID;
    _requestID = PHInvalidImageRequestID;
  }
  if (requestID != PHInvalidImageRequestID) [AstryxPhotoThumbnails.shared.manager cancelImageRequest:requestID];
  // Its decode slot (or its place in the queue) goes at once: PhotoKit need not answer a cancelled request.
  if (NSThread.isMainThread) [AstryxPhotoThumbnails.shared requestWasCancelled:self];
  else dispatch_async(dispatch_get_main_queue(), ^{
    [AstryxPhotoThumbnails.shared requestWasCancelled:self];
  });
}

@end

@implementation AstryxPhotoThumbnails {
  // Main thread only: requests waiting for a decode slot, the ones in a slot, and the scheduling state.
  NSMutableArray<AstryxPhotoThumbnailRequest *> *_waiting;
  NSMutableArray<AstryxPhotoThumbnailRequest *> *_running;
  uint64_t _sequence;
  BOOL _pumpScheduled;
  BOOL _lookupRunning;
}

+ (AstryxPhotoThumbnails *)shared
{
  static AstryxPhotoThumbnails *shared;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    shared = [AstryxPhotoThumbnails new];
  });
  return shared;
}

- (instancetype)init
{
  if (self = [super init]) {
    _manager = [PHCachingImageManager new];
    _waiting = [NSMutableArray array];
    _running = [NSMutableArray array];
    // Cells ask with the same options and sizes as they scroll; PhotoKit keeps its own cache of those decodes.
    _manager.allowsCachingHighQualityImages = NO;
    [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(memoryWarning) name:UIApplicationDidReceiveMemoryWarningNotification object:nil];
  }
  return self;
}

- (void)memoryWarning
{
  [AstryxPhotoImageCache() removeAllObjects];
  [AstryxPhotoLatestCache() removeAllObjects];
  AstryxPhotoForgetLive();
  [_manager stopCachingImagesForAllAssets];
}

- (nullable UIImage *)cachedIdentifier:(NSString *)identifier pixelSize:(CGSize)pixelSize fill:(BOOL)fill
{
  return [AstryxPhotoImageCache() objectForKey:AstryxPhotoImageKey(identifier, pixelSize, fill)];
}

- (nullable UIImage *)latestIdentifier:(NSString *)identifier fill:(BOOL)fill
{
  NSString *key = AstryxPhotoLatestKey(identifier, fill);
  NSMapTable *table = AstryxPhotoLiveTable();
  UIImage *live;
  @synchronized(table) {
    live = [table objectForKey:key];
  }
  return live ?: [AstryxPhotoLatestCache() objectForKey:key];
}

- (nullable AstryxPhotoThumbnailRequest *)requestIdentifier:(NSString *)identifier
                                                  pixelSize:(CGSize)pixelSize
                                                       fill:(BOOL)fill
                                                 completion:(AstryxPhotoThumbnailCompletion)completion
{
  return [self requestIdentifier:identifier pixelSize:pixelSize fill:fill viewer:nil completion:completion];
}

- (nullable AstryxPhotoThumbnailRequest *)requestIdentifier:(NSString *)identifier
                                                  pixelSize:(CGSize)pixelSize
                                                       fill:(BOOL)fill
                                                     viewer:(nullable UIView *)viewer
                                                 completion:(AstryxPhotoThumbnailCompletion)completion
{
  NSString *key = AstryxPhotoImageKey(identifier, pixelSize, fill);
  UIImage *cached = [AstryxPhotoImageCache() objectForKey:key];
  if (cached != nil) {
    completion(cached, YES, nil);
    return nil;
  }
  AstryxPhotoThumbnailRequest *request = [[AstryxPhotoThumbnailRequest alloc] initWithIdentifier:identifier pixelSize:pixelSize fill:fill viewer:viewer completion:completion];
#if ASTRYX_TEST_SEAMS
  if (sHoldRequestsForTesting) {
    [AstryxPhotoHeldRequests() addObject:@[ identifier, request, [NSValue valueWithCGSize:pixelSize], @(fill), request.completion ]];
    return request;
  }
#endif
  // Queued, never started in the turn that asks: the whole mount (a column change asks for hundreds) is laid out by
  // the time the loader reads where each cell is.
  dispatch_block_t enqueue = ^{
    if (request.isCancelled) return;
    request.sequence = ++self->_sequence;
    [self->_waiting addObject:request];
    [self schedulePump];
  };
  if (NSThread.isMainThread) enqueue();
  else dispatch_async(dispatch_get_main_queue(), enqueue);
  return request;
}

/** Runs the scheduler once the current main-queue turn ends (at most once per turn). Main thread. */
- (void)schedulePump
{
  if (_pumpScheduled) return;
  _pumpScheduled = YES;
  dispatch_async(dispatch_get_main_queue(), ^{
    self->_pumpScheduled = NO;
    [self pump];
  });
}

- (BOOL)isReady:(AstryxPhotoThumbnailRequest *)request
{
#if ASTRYX_TEST_SEAMS
  if (sRecordStartsForTesting) return YES;
#endif
  return request.asset != nil;
}

/**
 * Hands the free decode slots to the waiting requests closest to the screen (on screen, then within a screen, then
 * further), newest first among equals: the cells a fling has just reached come before the ones it passed. Cells on
 * screen start at once; past the off-screen cap each takes a slot from a request whose cell is now far off screen,
 * which waits again. Main thread.
 */
- (void)pump
{
  NSMutableArray<AstryxPhotoThumbnailRequest *> *live = [NSMutableArray arrayWithCapacity:_waiting.count];
  for (AstryxPhotoThumbnailRequest *request in _waiting) {
    // A request whose cell is gone was dropped with it.
    if (request.isCancelled || (request.hasViewer && request.viewer == nil)) continue;
    request.priority = AstryxPhotoPriorityOf(request);
    [live addObject:request];
  }
  [live sortUsingComparator:^NSComparisonResult(AstryxPhotoThumbnailRequest *a, AstryxPhotoThumbnailRequest *b) {
    if (a.priority != b.priority) return a.priority < b.priority ? NSOrderedAscending : NSOrderedDescending;
    if (a.sequence != b.sequence) return a.sequence > b.sequence ? NSOrderedAscending : NSOrderedDescending;
    return NSOrderedSame;
  }];
  [_waiting setArray:live];
  [self lookUpAssets];
  // The running requests whose cells are off screen now: the ones the off-screen cap counts.
  NSUInteger offScreen = 0;
  for (AstryxPhotoThumbnailRequest *request in _running) offScreen += AstryxPhotoPriorityOf(request) != AstryxPhotoThumbnailPriorityVisible ? 1 : 0;
  for (AstryxPhotoThumbnailRequest *request in [_waiting copy]) {
    if (![self isReady:request]) continue;
    if (request.priority != AstryxPhotoThumbnailPriorityVisible) {
      if (offScreen >= AstryxPhotoMaxInFlight || _running.count >= AstryxPhotoMaxVisibleInFlight) break;
      [self start:request];
      offScreen += 1;
      continue;
    }
    if (_running.count >= AstryxPhotoMaxInFlight) {
      AstryxPhotoThumbnailRequest *victim = [self farthestRunning];
      if (victim != nil) {
        [self yieldSlot:victim];
        offScreen -= 1;
      } else if (_running.count >= AstryxPhotoMaxVisibleInFlight) {
        break;
      }
    }
    [self start:request];
  }
}

/** The running request whose cell is now far off screen and was asked for earliest, if any. Main thread. */
- (nullable AstryxPhotoThumbnailRequest *)farthestRunning
{
  AstryxPhotoThumbnailRequest *victim = nil;
  for (AstryxPhotoThumbnailRequest *request in _running) {
    if (AstryxPhotoPriorityOf(request) != AstryxPhotoThumbnailPriorityFar) continue;
    if (victim == nil || request.sequence < victim.sequence) victim = request;
  }
  return victim;
}

/** Looks up the assets of the waiting requests closest to the screen, off the main thread, one batch at a time. */
- (void)lookUpAssets
{
  NSMutableArray<AstryxPhotoThumbnailRequest *> *batch = [NSMutableArray array];
  for (AstryxPhotoThumbnailRequest *request in _waiting) {
    if ([self isReady:request]) continue;
    PHAsset *known = [AstryxPhotoAssetCache() objectForKey:request.identifier];
    if (known != nil) {
      request.asset = known;
    } else if (!_lookupRunning && batch.count < AstryxPhotoLookupBatch) {
      [batch addObject:request];
    }
  }
  if (batch.count == 0) return;
  _lookupRunning = YES;
  NSMutableArray<NSString *> *identifiers = [NSMutableArray arrayWithCapacity:batch.count];
  for (AstryxPhotoThumbnailRequest *request in batch) [identifiers addObject:request.identifier];
  dispatch_async(AstryxPhotoLookupQueue(), ^{
    BOOL canRead = AstryxPhotoCanRead();
    if (canRead) AstryxPhotoPrefetchAssets(identifiers);
    NSMutableArray *assets = [NSMutableArray arrayWithCapacity:identifiers.count];
    for (NSString *identifier in identifiers) {
      PHAsset *asset = canRead ? AstryxPhotoAssetForIdentifier(identifier) : nil;
      [assets addObject:asset != nil ? (id)asset : (id)NSNull.null];
    }
    dispatch_async(dispatch_get_main_queue(), ^{
      self->_lookupRunning = NO;
      [batch enumerateObjectsUsingBlock:^(AstryxPhotoThumbnailRequest *request, NSUInteger index, BOOL *stop) {
        if (request.isCancelled) return;
        id asset = assets[index];
        if (asset != NSNull.null) {
          request.asset = asset;
          return;
        }
        [self->_waiting removeObjectIdenticalTo:request];
        request.completion(nil, YES, canRead ? @"missing" : @"denied");
      }];
      [self pump];
    });
  });
}

/** Gives `request` a decode slot and asks PhotoKit. Main thread. */
- (void)start:(AstryxPhotoThumbnailRequest *)request
{
  [_waiting removeObjectIdenticalTo:request];
  request.running = YES;
  [_running addObject:request];
  NSUInteger token = ++request.startToken;
#if ASTRYX_TEST_SEAMS
  if (sRecordStartsForTesting) {
    [AstryxPhotoStartLog() addObject:request.identifier];
    return;
  }
#endif
  PHImageRequestOptions *options = [PHImageRequestOptions new];
  // A quick degraded picture first, then the one at the cell's size; decoded by PhotoKit off the main thread.
  options.deliveryMode = PHImageRequestOptionsDeliveryModeOpportunistic;
  options.resizeMode = PHImageRequestOptionsResizeModeFast;
  options.networkAccessAllowed = YES;
  options.version = PHImageRequestOptionsVersionCurrent;
  NSString *identifier = request.identifier;
  CGSize pixelSize = request.pixelSize;
  BOOL fill = request.fill;
  PHImageRequestID requestID = [_manager requestImageForAsset:request.asset
                                                   targetSize:pixelSize
                                                  contentMode:fill ? PHImageContentModeAspectFill : PHImageContentModeAspectFit
                                                      options:options
                                                resultHandler:^(UIImage *_Nullable image, NSDictionary *_Nullable info) {
                                                  BOOL cancelled = [info[PHImageCancelledKey] boolValue];
                                                  BOOL degraded = [info[PHImageResultIsDegradedKey] boolValue];
                                                  BOOL failed = info[PHImageErrorKey] != nil;
                                                  if (!cancelled && image != nil && !degraded) AstryxPhotoRemember(image, identifier, pixelSize, fill);
                                                  dispatch_block_t deliver = ^{
                                                    [self answer:request token:token image:image degraded:degraded cancelled:cancelled failed:failed];
                                                  };
                                                  if (NSThread.isMainThread) deliver();
                                                  else dispatch_async(dispatch_get_main_queue(), deliver);
                                                }];
  [request setRequestID:requestID];
}

/** A PhotoKit answer for the start `token` of `request`. Main thread. */
- (void)answer:(AstryxPhotoThumbnailRequest *)request
         token:(NSUInteger)token
         image:(nullable UIImage *)image
      degraded:(BOOL)degraded
     cancelled:(BOOL)cancelled
        failed:(BOOL)failed
{
  // An answer for a start the request has left (its slot went to a cell on screen, or it was cancelled).
  if (request.startToken != token || !request.running) return;
  // The final answer, an error or PhotoKit's own cancel gives the slot back.
  if (cancelled || failed || !degraded) [self releaseSlot:request];
  if (cancelled || request.isCancelled) return;
  if (image == nil) {
    if (degraded && !failed) return;
    request.completion(nil, YES, @"unreadable");
    return;
  }
  request.completion(image, !degraded, nil);
}

/** Frees the slot `request` holds and lets the next waiting request have it. Main thread. */
- (void)releaseSlot:(AstryxPhotoThumbnailRequest *)request
{
  request.running = NO;
  request.startToken += 1;
  [_running removeObjectIdenticalTo:request];
  if (_waiting.count > 0) [self schedulePump];
}

/** Takes the slot from a running request whose cell went far off screen: its PhotoKit request goes and it waits again. */
- (void)yieldSlot:(AstryxPhotoThumbnailRequest *)request
{
  PHImageRequestID requestID = [request takeRequestID];
  if (requestID != PHInvalidImageRequestID) [_manager cancelImageRequest:requestID];
  request.running = NO;
  request.startToken += 1;
  [_running removeObjectIdenticalTo:request];
  [_waiting addObject:request];
}

- (void)requestWasCancelled:(AstryxPhotoThumbnailRequest *)request
{
  if (request.running) {
    [self releaseSlot:request];
  } else {
    [_waiting removeObjectIdenticalTo:request];
  }
}

#if ASTRYX_TEST_SEAMS
- (void)resetSchedulerForTesting
{
  [_waiting removeAllObjects];
  [_running removeAllObjects];
  [AstryxPhotoStartLog() removeAllObjects];
}

- (NSArray<NSString *> *)runningIdentifiersForTesting
{
  NSMutableArray *identifiers = [NSMutableArray arrayWithCapacity:_running.count];
  for (AstryxPhotoThumbnailRequest *request in _running) [identifiers addObject:request.identifier];
  return identifiers;
}

- (NSUInteger)waitingCountForTesting
{
  NSUInteger count = 0;
  for (AstryxPhotoThumbnailRequest *request in _waiting) count += request.isCancelled ? 0 : 1;
  return count;
}

- (BOOL)answerRunning:(NSString *)identifier image:(UIImage *)image final:(BOOL)final
{
  for (AstryxPhotoThumbnailRequest *request in [_running copy]) {
    if (![request.identifier isEqualToString:identifier]) continue;
    if (final) AstryxPhotoRemember(image, identifier, request.pixelSize, request.fill);
    [self answer:request token:request.startToken image:image degraded:!final cancelled:NO failed:NO];
    return YES;
  }
  return NO;
}
#endif

@end

#if ASTRYX_TEST_SEAMS
void AstryxPhotoThumbnailsRecordStartsForTesting(BOOL record)
{
  sRecordStartsForTesting = record;
  [AstryxPhotoThumbnails.shared resetSchedulerForTesting];
}

NSArray<NSString *> *AstryxPhotoThumbnailsStartLogForTesting(void)
{
  return [AstryxPhotoStartLog() copy];
}

NSArray<NSString *> *AstryxPhotoThumbnailsRunningForTesting(void)
{
  return [AstryxPhotoThumbnails.shared runningIdentifiersForTesting];
}

NSUInteger AstryxPhotoThumbnailsWaitingCountForTesting(void)
{
  return [AstryxPhotoThumbnails.shared waitingCountForTesting];
}

BOOL AstryxPhotoThumbnailsAnswerRunningForTesting(NSString *identifier, UIImage *image, BOOL final)
{
  return [AstryxPhotoThumbnails.shared answerRunning:identifier image:image final:final];
}

NSUInteger AstryxPhotoThumbnailsMaxInFlightForTesting(void)
{
  return AstryxPhotoMaxInFlight;
}

NSUInteger AstryxPhotoThumbnailsMaxVisibleInFlightForTesting(void)
{
  return AstryxPhotoMaxVisibleInFlight;
}
#endif
