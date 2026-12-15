// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The warm-page pool of bundled web pages (AstryxWebBundles version 3, AstryxWebView
// revision 12; src/specs/web/NativeAstryxWebBundles.ts, docs/architecture/web-bundled-origin.md "Warm pages"). See
// AstryxWebWarmPool.mm.
#import <Foundation/Foundation.h>
#import <WebKit/WebKit.h>

#import "AstryxWebBundles.h"

NS_ASSUME_NONNULL_BEGIN

/**
 * The `astryx` channel's script message handler: forwards to its target (weak: WKUserContentController keeps its
 * handler, so the view is never retained by its own page). With no target — a warm page no view has adopted yet — the
 * messages of the page's main frame at `keptOrigin` are kept in order (`kind`, `data`, `origin`, `isMainFrame`) and
 * handed to the view that adopts it (`takeKept`); anything else is dropped, as the view's own channel rule would.
 */
@interface AstryxWebMessageProxy : NSObject <WKScriptMessageHandler>
@property (nonatomic, weak, nullable) id<WKScriptMessageHandler> target;
/** The origin whose main-frame messages are kept while there is no target (nil: none kept). */
@property (nonatomic, copy, nullable) NSString *keptOrigin;
/** The kept messages, oldest first; the list is emptied. */
- (NSArray<NSDictionary<NSString *, id> *> *)takeKept;
@end

/** A loaded warm page: handed to exactly one adopting view and never back to the pool. */
@interface AstryxWebWarmPage : NSObject
@property (nonatomic, strong, readonly) WKWebView *webView;
@property (nonatomic, strong, readonly) AstryxWebBundleSchemeHandler *handler;
@property (nonatomic, strong, readonly) AstryxWebMessageProxy *proxy;
/** The page it loaded: `astryx-bundle://<name><path>`. */
@property (nonatomic, copy, readonly) NSURL *page;
@end

#ifdef __cplusplus
extern "C" {
#endif

/**
 * A web view configuration with the platform's hardening (AstryxWebHardening: WebKit's switches, the document-start
 * script), the bootstrap channel on `proxy`, no script windows, data detectors off, media after a tap, and (when
 * `pageStorageOff`) the no-web-storage script. The data store and any scheme handler are the caller's. AstryxWebView
 * builds every page from it, and the warm pool builds its pages from it too, so a warm page is hardened exactly as the
 * view's own.
 */
WKWebViewConfiguration *AstryxWebViewMakeConfiguration(AstryxWebMessageProxy *proxy, BOOL pageStorageOff, NSString *_Nullable applicationName);

/**
 * `prewarm({name, path, count})` from the runtime `ns`: keeps `count` (≥ 1) loaded pages of the registered bundle
 * `name` at `path`, replacing any earlier pool of the same bundle and path (its pages are kept). Answers `{status,
 * poolId, reason, message}`: `invalid-config` for a bad name, path or count; `not-allowed` for any runtime but the
 * app's (a namespaced runtime parks nothing); `not-found` when `ns` registered no such bundle. Main thread.
 */
NSDictionary<NSString *, id> *AstryxWebWarmPrewarm(NSString *name, NSString *path, NSInteger count, NSString *ns);
/** Releases the pool `poolId` of the runtime `ns` (its pages are dropped); `ok` whether or not it was there (a newer prewarm keeps its own). Main thread. */
NSDictionary<NSString *, id> *AstryxWebWarmRelease(NSString *poolId, NSString *ns);
/**
 * A loaded page of `record` (its name, folder and runtime must match the pool's) at `path`, or nil. The page is taken:
 * out of its window, visible and interactive again, and never handed out or parked again; the pool warms a replacement.
 * Main thread.
 */
AstryxWebWarmPage *_Nullable AstryxWebWarmTake(AstryxWebBundleRecord *record, NSString *path);
/** The runtime `ns` removed (or replaced) the bundle `name`: its pools drop their pages. Main thread. */
void AstryxWebWarmDropBundle(NSString *name, NSString *ns);
/** The runtime `ns` went (a reload, its module invalidated): every pool it made is released, so none outlives the JavaScript that could release it. Main thread. */
void AstryxWebWarmReleaseRuntime(NSString *ns);

/** Test-only: loaded, untaken pages of the pool for `name`/`path` of `ns`. */
NSUInteger AstryxWebWarmReadyCountForTesting(NSString *name, NSString *path, NSString *ns);
/** Test-only: every page the pools hold now, loading or loaded. */
NSArray<WKWebView *> *AstryxWebWarmHeldViewsForTesting(void);
/** Test-only: the delay before a replacement is warmed after a take or a return to the foreground (negative: the default, 0.4 s). */
void AstryxWebWarmSetRewarmDelayForTesting(NSTimeInterval seconds);
/** Test-only: forgets every pool and page. */
void AstryxWebWarmResetForTesting(void);

#ifdef __cplusplus
}
#endif

NS_ASSUME_NONNULL_END
