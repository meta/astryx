// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The photos capability's shared PhotoKit parts (AstryxPhotoAssets.mm): the access a
// module and the thumbnail view read, the asset lookup by local identifier (with a small process-wide cache of PHAsset
// objects), and the thumbnail loader the grid's views share — one PHCachingImageManager and one memory cache of decoded
// pictures keyed by asset and pixel size, so a grid scrolled back and forth decodes each cell once, plus each asset's
// latest picture at any size (the stand-in a cell draws while its picture at a new size decodes). The loader decodes
// the cells on screen first: a few PhotoKit requests at a time, handed to the waiting cells closest to the screen,
// newest first.
#import <Foundation/Foundation.h>
#import <Photos/Photos.h>
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

#ifdef __cplusplus
extern "C" {
#endif

/** The read-write authorization as the spec names it: `full`, `limited`, `denied`, `restricted`, `undetermined`. */
NSString *AstryxPhotoAccessName(PHAuthorizationStatus status);

/** The current read-write authorization (never asks). */
PHAuthorizationStatus AstryxPhotoCurrentStatus(void);

/** Whether the app can read assets now (`full` or `limited`). */
BOOL AstryxPhotoCanRead(void);

/** The asset with this local identifier the app can see, or nil (cached; the cache is dropped on a library change). */
PHAsset *_Nullable AstryxPhotoAssetForIdentifier(NSString *identifier);

/** Forgets every cached PHAsset and decoded thumbnail, stand-ins included (a library change, a memory warning). */
void AstryxPhotoForgetCaches(void);

/**
 * Whether a thumbnail cell keeps the picture it shows (`shownAssetId`, nil: none, decoded for `shownFill`) while the
 * picture of `assetId` at its new size decodes: only a picture of the same asset and fit. Any other picture goes at once
 * (a cell never shows another asset's photo); the cell then draws the asset's last picture if one is held
 * (`latestIdentifier:fill:`), else nothing.
 */
BOOL AstryxPhotoKeepsShownPicture(NSString *_Nullable shownAssetId, BOOL shownFill, NSString *assetId, BOOL fill);

/**
 * A cell that lets go of a final picture of an asset (at its size or an earlier one: it is given another asset, or
 * recycled) hands it here: it stays alive until the current main-queue turn ends, stays findable by
 * `latestIdentifier:fill:` while anything else holds it, and is kept in the bounded latest cache unless a newer picture of
 * the asset is there. A newer picture still alive is never replaced. Main thread.
 */
void AstryxPhotoKeepDroppedPicture(UIImage *_Nullable image, NSString *_Nullable identifier, BOOL fill);

#if ASTRYX_TEST_SEAMS
/** Tests: empties the bounded caches (the size-keyed one and the latest pictures), as memory pressure may. */
void AstryxPhotoThumbnailsDropBoundedCachesForTesting(void);
/**
 * Tests: a request the memory cache cannot answer waits instead of asking PhotoKit, until
 * AstryxPhotoThumbnailsDeliverForTesting answers it (NO: PhotoKit again; also drops the waiting ones). XCTest build only
 * (ASTRYX_TEST_SEAMS). Main thread.
 */
void AstryxPhotoThumbnailsHoldRequestsForTesting(BOOL hold);
/**
 * Tests: answers every waiting, uncancelled request for `identifier` with `image` as PhotoKit's handler does (`final` NO:
 * the quick degraded picture; YES: the final one, cached for its size and as the asset's latest). Answers how many were
 * waiting. Main thread.
 */
NSUInteger AstryxPhotoThumbnailsDeliverForTesting(NSString *identifier, UIImage *image, BOOL final);
/**
 * Tests: the loader schedules as in the app (decode slots, cells on screen first, newest first, slots taken back from
 * cells far off screen, cancels) but asks PhotoKit nothing and looks up no asset: each start is logged
 * (AstryxPhotoThumbnailsStartLogForTesting) and the request holds its slot until AstryxPhotoThumbnailsAnswerRunningForTesting
 * answers it or it is cancelled. Either call empties the loader's queue and the log. Main thread.
 */
void AstryxPhotoThumbnailsRecordStartsForTesting(BOOL record);
/** Tests: the identifiers the loader started while recording, in start order. */
NSArray<NSString *> *AstryxPhotoThumbnailsStartLogForTesting(void);
/** Tests: the identifiers holding a decode slot now, in start order. */
NSArray<NSString *> *AstryxPhotoThumbnailsRunningForTesting(void);
/** Tests: how many uncancelled requests wait for a slot. */
NSUInteger AstryxPhotoThumbnailsWaitingCountForTesting(void);
/** Tests: answers the running request for `identifier` as PhotoKit does (`final` YES frees its slot). NO: none runs. */
BOOL AstryxPhotoThumbnailsAnswerRunningForTesting(NSString *identifier, UIImage *image, BOOL final);
/** Tests: how many PhotoKit requests of cells off screen the loader runs at once. */
NSUInteger AstryxPhotoThumbnailsMaxInFlightForTesting(void);
/** Tests: how many PhotoKit requests the loader runs at most, cells on screen included. */
NSUInteger AstryxPhotoThumbnailsMaxVisibleInFlightForTesting(void);
#endif

#ifdef __cplusplus
}
#endif

/** One thumbnail request: cancel it when the cell goes or shows another asset. */
@interface AstryxPhotoThumbnailRequest : NSObject
- (void)cancel;
@end

/**
 * The grid's thumbnails: `requestIdentifier:pixelSize:fill:viewer:completion:` answers from the memory cache at once when
 * it can, else queues the request and, once the main-queue turn ends, asks PhotoKit's caching image manager (network
 * allowed: an iCloud-only photo shows once its thumbnail arrives). Waiting requests go to PhotoKit closest to the
 * screen first (their `viewer` on screen, within a screen, further; read from its frame in its window whenever the loader
 * hands out slots, so a scroll reorders them), newest first among equals. Cells on screen start at once (up to a bound);
 * cells off screen take one of a few slots, and past those each cell on screen that starts takes the slot of a cell now
 * far off screen, which waits again. A request with no viewer counts as on screen. Assets are looked up off the main thread in batches, closest to the screen first.
 * `completion` runs on the main queue, maybe twice: a quick degraded picture first (`final` NO), then the final one
 * (`final` YES, cached), or once with `image` nil and `reason` (`missing`, `denied`, `unreadable`). Cancelling a request
 * frees its place at once; a request whose viewer is gone is dropped.
 */
@interface AstryxPhotoThumbnails : NSObject
@property (class, nonatomic, readonly) AstryxPhotoThumbnails *shared;
- (nullable AstryxPhotoThumbnailRequest *)requestIdentifier:(NSString *)identifier
                                                  pixelSize:(CGSize)pixelSize
                                                       fill:(BOOL)fill
                                                     viewer:(nullable UIView *)viewer
                                                 completion:(void (^)(UIImage *_Nullable image, BOOL final, NSString *_Nullable reason))completion;
/** As above with no viewer (decoded as if on screen). */
- (nullable AstryxPhotoThumbnailRequest *)requestIdentifier:(NSString *)identifier
                                                  pixelSize:(CGSize)pixelSize
                                                       fill:(BOOL)fill
                                                 completion:(void (^)(UIImage *_Nullable image, BOOL final, NSString *_Nullable reason))completion;
/** The cached final picture for this asset and size, if any. */
- (nullable UIImage *)cachedIdentifier:(NSString *)identifier pixelSize:(CGSize)pixelSize fill:(BOOL)fill;
/**
 * The last final picture decoded for this asset and fit at any size, if still held: the stand-in a cell draws while the
 * picture at its new size decodes (a grid that changes its column count shows the same photos at another size). Found
 * while anything holds it (a cell that shows it, a cell that let go of it this turn, the size-keyed cache), else from a
 * memory cache of its own (about 32 MB of decoded bytes, mostly the very images the size-keyed cache holds); all of it
 * is emptied with the others on a memory warning or a library change.
 */
- (nullable UIImage *)latestIdentifier:(NSString *)identifier fill:(BOOL)fill;
@end

NS_ASSUME_NONNULL_END
