// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxWebContentView: the Astryx web view's WebKit half, free of any engine (AstryxWebContentView.mm describes the
// behaviour). It adopts the generated AstryxWebViewHost: an engine sets the changed props, then calls didUpdateProps
// once per update, where the view applies them as one step; events go to `eventSink`; `postMessage:` and `reload` are
// the commands. React Native's component view (AstryxWebView) is a thin wrapper around it.
#import <UIKit/UIKit.h>

#import <AstryxPlatform/AstryxWebViewHost.h>

@class WKSecurityOrigin;
@class WKWebView;

NS_ASSUME_NONNULL_BEGIN

/**
 * An event sink that cannot deliver at every moment (one that holds events until it is attached to its engine's
 * receiver) answers whether it delivers now. The view sends its live-only events — load start, progress, a page's
 * messages and heights, a link opened outside — only then: held until later they would be stale. A sink without this
 * method delivers now.
 */
@protocol AstryxWebViewEventDelivery <NSObject>
- (BOOL)deliversEventsNow;
@end

@interface AstryxWebContentView : UIView <AstryxWebViewHost>

/**
 * The view the platform registry knows this one by: the runtime lookups (AstryxPlatformRegistry's namespaceForView, the
 * hosted-project test AstryxViewBelongsToProject) ask about it, so the data store, the client certificate, the link
 * gate and the link menu follow the runtime that mounted it. nil: this view itself. An engine that registers its own
 * view for this one (React Native's component view) sets it before the first prop.
 */
@property (nonatomic, weak, nullable) UIView *namespaceView;

/**
 * Back to a fresh view's state for its next use (recycling): the page goes, the session, bundle, link menu and warm
 * page are dropped, and an ephemeral view's store with them (the next use gets a new one). The props stay as set.
 */
- (void)prepareForReuse;

/**
 * Revision 10 (unit-tested): the `linkMenu` actions a long press on `url` offers, in order; empty when the view offers no
 * link menu — none set, or the view is a namespaced runtime's (AstryxViewBelongsToProject, fail closed) — or nothing fits.
 * Empty means the inert configuration: no menu, no preview.
 */
- (NSArray<NSDictionary *> *)linkMenuActionsForURL:(nullable NSURL *)url;
/** Test-only: the WKWebView this view shows now (nil before the first props). */
- (WKWebView *_Nullable)webViewForTesting;
/** Test-only (revision 12): whether this view adopted a warm page (AstryxWebWarmPool) since it was made or recycled. */
- (BOOL)adoptedWarmPageForTesting;
/** Test-only: how many loads this view has reported (sent or queued for the receiver). */
- (NSUInteger)loadEventsForTesting;
/**
 * Test-only (revision 13): runs the view's answer to WebKit's "web content process ended" on its current WKWebView, as
 * WebKit calls it (`webViewWebContentProcessDidTerminate:`). The content process itself stays up: the seam proves the
 * report and the reload decision; ending a real process needs WebKit's private API.
 */
- (void)endContentProcessForTesting;
/** Test-only (revision 13): every onWebContentProcessEnded this view reported (sent or queued), `{url, reason, willReload}`. */
- (NSArray<NSDictionary *> *)contentProcessEndsForTesting;

@end

#ifdef __cplusplus
extern "C" {
#endif
/**
 * The channel's acceptance rule, as the view applies it to every script message (unit-tested): a message counts only
 * from the main frame (`isMainFrame`; a sandboxed or cross-origin subframe that reaches the handler is dropped) whose
 * security origin is the page's own — `homeOrigin` (the URL's, the HTML's web base, a bundle's `astryx-bundle://<name>`)
 * or an `allowedOrigins` entry — or, for an inline document without a base (`opaqueHtml`), an opaque origin (nil).
 */
BOOL AstryxWebChannelAccepts(BOOL isMainFrame, NSString *_Nullable frameOrigin, NSString *_Nullable homeOrigin, NSArray<NSString *> *_Nullable allowedOrigins, BOOL opaqueHtml);
/**
 * The sender a message event reports (revision 11): the serialized origin of a frame's security origin —
 * `scheme://host[:port]`, lower-cased, a default port dropped — or `null` for an opaque one (no scheme or host). What
 * `onWebMessage`'s `origin` carries, from WebKit's frame info and never from the page's data (unit-tested).
 */
NSString *AstryxWebMessageOrigin(WKSecurityOrigin *_Nullable origin);
#ifdef __cplusplus
}
#endif

NS_ASSUME_NONNULL_END
