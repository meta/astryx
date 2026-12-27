// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. React Native's component view of the Astryx web view: a thin wrapper around the
// engine-neutral AstryxWebContentView (WKWebView), which owns the behaviour. See AstryxWebView.mm.
#import <React/RCTViewComponentView.h>
#import <UIKit/UIKit.h>

#import "AstryxWebContentView.h"

@class WKWebView;

NS_ASSUME_NONNULL_BEGIN

/**
 * Fabric's AstryxWebView: makes an AstryxWebContentView, writes the props that changed through its AstryxWebViewHost
 * (in the spec's order) and calls didUpdateProps once per update; sends its events to the event emitter (holding those
 * raised before Fabric attaches it); forwards the commands.
 */
@interface AstryxWebView : RCTViewComponentView
/** The engine-neutral view this component view shows. */
@property (nonatomic, readonly) AstryxWebContentView *contentWebView;
/** The content view's link menu answer (AstryxWebContentView): what a long press on `url` offers. */
- (NSArray<NSDictionary *> *)linkMenuActionsForURL:(nullable NSURL *)url;
/** Test-only: the WKWebView this view shows now (nil before the first props). */
- (WKWebView *_Nullable)webViewForTesting;
/** Test-only (revision 12): whether this view adopted a warm page (AstryxWebWarmPool) since it was made or recycled. */
- (BOOL)adoptedWarmPageForTesting;
/** Test-only: how many loads this view has reported (sent or queued for the emitter). */
- (NSUInteger)loadEventsForTesting;
/** Test-only (revision 13): the content view's answer to WebKit's "web content process ended" (AstryxWebContentView). */
- (void)endContentProcessForTesting;
/** Test-only (revision 13): every onWebContentProcessEnded this view reported (sent or queued), `{url, reason, willReload}`. */
- (NSArray<NSDictionary *> *)contentProcessEndsForTesting;
@end

NS_ASSUME_NONNULL_END
