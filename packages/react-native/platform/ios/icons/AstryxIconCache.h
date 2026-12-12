// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The process-wide decoded cache behind AstryxIconView and the AstryxIcons module.
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

typedef void (^AstryxIconLoadCompletion)(UIImage *_Nullable image);

/**
 * Theme icon masks, decoded once per process. `cachedImageForURI:` answers at once (the synchronous path a view takes
 * in updateProps); `loadURI:scale:completion:` fills a miss — a `file:`/bundle/`data:` mask is decoded on the caller's
 * thread and returned synchronously through the completion, an http(s) mask is fetched once (requests for the same
 * URI share one fetch) and the completion runs on the main queue when it arrives.
 */
@interface AstryxIconCache : NSObject
+ (instancetype)shared;
/** Whether `uri` is remote (http or https): the only kind worth prefetching; a local mask decodes synchronously when asked. */
+ (BOOL)isRemoteURI:(NSString *)uri;
/**
 * Whether a view of the runtime namespace `ns` may draw `uri` (Preview boundary): the app's runtime (`ns` nil or `app`)
 * any mask; a Preview project's runtime a bundled name, `data:`, and a file path or `file:` only where the project may
 * read that file (AstryxNamespaceMayReadFile: its own cache, captures and picker results). A remote (http or https, any
 * letter case) mask is neither fetched nor answered from the shared cache for a project, so a project under `network:
 * block` cannot make a request through an icon, never reads a mask the app fetched, and cannot draw (or probe) an app file.
 */
+ (BOOL)mayLoadURI:(NSString *)uri inNamespace:(nullable NSString *)ns;
/** The decoded mask for (uri, scale), or nil. */
- (nullable UIImage *)cachedImageForURI:(NSString *)uri scale:(CGFloat)scale;
- (void)loadURI:(NSString *)uri scale:(CGFloat)scale completion:(AstryxIconLoadCompletion)completion;
/** How many masks the cache holds now (kept in step with NSCache's evictions). */
- (NSUInteger)count;
@end

NS_ASSUME_NONNULL_END
