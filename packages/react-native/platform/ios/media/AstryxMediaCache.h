// Copyright (c) Meta Platforms, Inc. and affiliates.

// The app's media cache on iOS (AstryxAudio feature `cache`): progressive http(s) files, kept in Caches/astryx-media as
// `<sha256 of the URL>.<ext>` beside a `.json` index (length, MIME type, the byte ranges held). A source opened with
// `cache` plays from the finished file, or through an AVAssetResourceLoader delegate that answers AVPlayer's range
// requests from the file and fetches only the bytes it lacks (each written once, so the first play downloads nothing
// twice). `preload` downloads a whole file. Least recently opened files go past the limit (default 1 GiB). HLS is not
// cached (AVFoundation fetches its segments itself). Eviction skips a file still being fetched. App runtime only: a namespaced runtime's `cache` is ignored. No UIKit
// or React Native dependency.
#import <AVFoundation/AVFoundation.h>

NS_ASSUME_NONNULL_BEGIN

@interface AstryxMediaCache : NSObject

/** The process's cache (main-thread callers; its file work runs on its own queue). */
@property (class, nonatomic, readonly) AstryxMediaCache *shared;

/** The cache folder (tests point it elsewhere before first use). */
@property (nonatomic, copy) NSURL *directory;
/** Bytes kept before the least recently opened files go; default 1 GiB. */
@property (nonatomic) unsigned long long limit;

/** An asset for `url` that plays from and fills the cache (a non-http(s) URL: a plain asset). */
- (AVURLAsset *)assetForURL:(NSURL *)url;
/** Downloads `url` whole into the cache; `done(nil)` on success (already cached included), else the error. */
- (void)preloadURL:(NSURL *)url done:(void (^)(NSError *_Nullable error))done;
/** Bytes on disk. */
- (unsigned long long)size;
/** Removes every cached file (a player reading one keeps its open file until it lets go). */
- (void)clear;

@end

NS_ASSUME_NONNULL_END
