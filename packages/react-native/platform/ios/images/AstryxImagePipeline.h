// Copyright (c) Meta Platforms, Inc. and affiliates.

// The app runtime's image pipeline behind AstryxImageView: fetch, two caches, decode. See AstryxImagePipeline.mm.
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/** Where a picture came from. */
typedef NS_ENUM(NSInteger, AstryxImageCacheType) {
  AstryxImageCacheTypeNetwork = 0,
  AstryxImageCacheTypeMemory = 1,
  AstryxImageCacheTypeDisk = 2,
};

/** How the view fits the picture; it decides the pixel size a decode needs. */
typedef NS_ENUM(NSInteger, AstryxImageDecodeFit) {
  AstryxImageDecodeFitCover = 0,
  AstryxImageDecodeFitContain = 1,
  AstryxImageDecodeFitFill = 2,
  AstryxImageDecodeFitNone = 3,
  AstryxImageDecodeFitScaleDown = 4,
};

/** Which caches a load reads and writes. */
typedef NS_OPTIONS(NSUInteger, AstryxImageCaches) {
  AstryxImageCachesNone = 0,
  AstryxImageCachesMemory = 1 << 0,
  AstryxImageCachesDisk = 1 << 1,
};

/** One decoded picture. */
@interface AstryxImageResult : NSObject
/** The still picture (an animated picture's first frame), decoded at the size the load asked for. */
@property (nonatomic, readonly) UIImage *image;
/** The picture's own pixels (EXIF orientation applied), whatever size `image` was decoded at. */
@property (nonatomic, readonly) CGSize naturalSize;
/** An animated picture's encoded bytes, for playback (CGAnimateImageDataWithBlock); nil for a still one or when not asked. */
@property (nonatomic, readonly, nullable) NSData *animatedData;
@property (nonatomic, readonly) BOOL isAnimated;
@property (nonatomic, readonly) AstryxImageCacheType cacheType;
@end

/** What a load answers: a result, or a failure `reason` (`network`, `unreadable`, `unsupported-source`) and a message. */
typedef void (^AstryxImageCompletion)(AstryxImageResult *_Nullable result, NSString *_Nullable reason, NSString *_Nullable message);

/** A load in flight; `cancel` drops its completion (the fetch stops once no load waits for it). */
@interface AstryxImageTicket : NSObject
- (void)cancel;
@end

@interface AstryxImagePipeline : NSObject

+ (instancetype)shared;

/** Whether a URL is one this pipeline loads: http(s), file (or an absolute path), data. */
+ (BOOL)canLoadURL:(NSURL *)url;

/** The URL a `uri` prop names (an absolute path becomes a file URL), or nil. */
+ (nullable NSURL *)URLForURI:(NSString *)uri;

/** A picture already decoded in memory that serves `pixelSize` under `fit`, synchronously (main queue), or nil. */
- (nullable AstryxImageResult *)memoryResultForURL:(NSURL *)url pixelSize:(CGSize)pixelSize fit:(AstryxImageDecodeFit)fit animated:(BOOL)animated;

/**
 * Loads `url`: the memory cache, then the disk cache (http(s)), then the network (one request per URL, shared by every
 * load waiting for it). Decodes off the main queue at the pixel size `pixelSize` needs under `fit` (zero: the picture's
 * own size). `priority` 0–1 (NSURLSessionTask priority). `completion` runs once on the main queue unless cancelled.
 */
- (AstryxImageTicket *)loadURL:(NSURL *)url
                     pixelSize:(CGSize)pixelSize
                           fit:(AstryxImageDecodeFit)fit
                        caches:(AstryxImageCaches)caches
                      priority:(float)priority
                      animated:(BOOL)animated
                    completion:(AstryxImageCompletion)completion;

/**
 * Loads `url` into the caches with no view waiting (AstryxImages.prefetch): its bytes to the disk cache (http(s), unless
 * the policy keeps nothing on disk), and with `decode` the picture at its own size into the memory cache, which serves
 * a view of any size. `completion` (main queue) says whether it is in the caches asked for.
 */
- (void)prefetchURL:(NSURL *)url decode:(BOOL)decode completion:(void (^)(BOOL loaded))completion;

/** Empties the memory cache. */
- (void)clearMemory;

/** Empties the disk cache (off the main queue); `completion` (main queue) once done. */
- (void)clearDiskWithCompletion:(void (^_Nullable)(void))completion;

@end

/** The decode size: the picture's longer side in pixels that `pixelSize` needs under `fit` (0: its own size). Pure. */
FOUNDATION_EXPORT CGFloat AstryxImageDecodeMaxPixel(CGSize natural, CGSize pixelSize, AstryxImageDecodeFit fit);

/** The picture's frame inside `bounds` for `fit` and a position 0–1 per axis (CSS object-fit / object-position). Pure. */
FOUNDATION_EXPORT CGRect AstryxImageFrame(CGSize natural, CGRect bounds, AstryxImageDecodeFit fit, CGFloat positionX, CGFloat positionY);

/** Empties the pipeline's memory and disk caches: the app's cache clear calls it (AstryxClearAppCaches). */
FOUNDATION_EXPORT void AstryxImagePipelineClearAppCaches(void);

NS_ASSUME_NONNULL_END
