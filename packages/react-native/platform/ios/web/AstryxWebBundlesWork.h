// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxWebBundlesWork: AstryxWebBundles' work behind the engine-neutral
// AstryxWebBundlesModule. See AstryxWebBundles.mm.
#import <AstryxPlatform/AstryxWebBundlesModule.h>
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

/**
 * The module's work behind the engine-neutral AstryxWebBundlesModule: the registry (`register`, `remove`), the byte route
 * (`respond`, `write`, `end`; `onRequest` to its `eventSink`) and warm pages (`prewarm`, `releaseWarm`). React Native's
 * Turbo Native Module holds one and forwards to it; another engine calls it directly. Each call answers on the main thread.
 */
@interface AstryxWebBundlesWork : NSObject <AstryxWebBundlesModule>
/** `storageNamespace` answers the calling runtime's storage namespace (`app`, or a namespaced runtime's), read at each call. */
- (instancetype)initWithStorageNamespace:(NSString * (^)(void))storageNamespace NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;
/** The runtime goes (a reload): its warm pools go too — no JavaScript is left to release them. */
- (void)invalidate;
@end

NS_ASSUME_NONNULL_END
