// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxFilesService: AstryxFiles' work behind the engine-neutral AstryxFilesModule (the
// runtime's file cache, downloads into it, bundled assets, and saving or sharing a file). React Native's Turbo Native
// Module
// (AstryxFiles.mm) holds one and forwards to it; another engine creates one and calls it directly. Plain Objective-C:
// this header needs neither React Native nor C++. See AstryxFilesService.mm for the rules each method follows.
#import <AstryxPlatform/AstryxFilesModule.h>
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/**
 * Answers the controller an export presents from for the calling surface `rootTag` (nil: the request named none), or nil
 * when there is nothing to present from (`no-window`). `owner` gets who the presentation is for: a namespaced runtime's
 * view-controller boundary, or nil for the app's runtime (AstryxSurfacePresenter.h, AstryxViewControllerBoundary.h).
 * Main queue.
 */
typedef UIViewController *_Nullable (^AstryxFilesPresenterProvider)(NSNumber *_Nullable rootTag, NSString *ns, UIViewController *_Nullable __autoreleasing *_Nonnull owner);

@interface AstryxFilesService : NSObject <AstryxFilesModule>
/**
 * `namespaceProvider` answers the calling runtime's storage namespace (`app`, or a namespaced runtime's), read at each call.
 * `bundleURLProvider` answers the runtime's own script URL (nil: none), which `readBundledAsset` resolves the near-bundle
 * assets of an update against. `presenterProvider` answers the controller an export presents from; nil uses the key
 * window's top-most controller for the app's runtime and refuses (`no-window`) for a project's.
 *
 * Calls arrive on AstryxFilesCacheQueue() (AstryxFilesCache.h), in the order the runtime made them; each result settles
 * once through its resolve block (`readBundledAsset` and downloads from another queue, exports from the main queue).
 * Download progress leaves through `eventSink` from the downloads' delegate queue.
 */
- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider
                        bundleURLProvider:(NSURL *_Nullable (^_Nullable)(void))bundleURLProvider
                        presenterProvider:(AstryxFilesPresenterProvider _Nullable)presenterProvider NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;
+ (instancetype)new NS_UNAVAILABLE;
/** Teardown: an open export is answered `cancelled` and its renamed copy removed. */
- (void)invalidate;
@end

NS_ASSUME_NONNULL_END
