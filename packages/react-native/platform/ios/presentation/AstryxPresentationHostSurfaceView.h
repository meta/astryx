// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxPresentationHostSurfaceView: presents an engine's content in a UIKit container (today:
// UISheetPresentationController), free of any engine (AstryxPresentationHostSurfaceView.mm describes the behaviour). It
// adopts the generated AstryxPresentationHostHost: an engine sets the changed props, then calls didUpdateProps once per
// update; the events go to `eventSink`.
//
// The view sits in the engine's page with no size and takes no touches. The engine mounts the presented content into
// `contentView`, tells the view whether it is in its page (`placed`), lays the content out at the size `engine` hears,
// and calls -engineDidDelete when it deletes the host.
#import <UIKit/UIKit.h>

#import <AstryxPlatform/AstryxPresentationHostHost.h>

NS_ASSUME_NONNULL_BEGIN

@class AstryxPresentationHostSurfaceView;

/** What the presentation asks of its engine beyond the seam's events. */
@protocol AstryxPresentationHostEngine <NSObject>
/** The content view was made (on first use): the engine gives it touch handling of its own (it presents outside the
 *  engine's root view). */
- (void)presentationHost:(AstryxPresentationHostSurfaceView *)host didCreateContentView:(UIView *)contentView;
/** The window whose bottom safe area the sheet's stops leave out once the host has left its own window. */
- (nullable UIWindow *)presentationHostFallbackWindow:(AstryxPresentationHostSurfaceView *)host;
/** The presented view's size changed: the content lays out at `size`, before the next frame. */
- (void)presentationHost:(AstryxPresentationHostSurfaceView *)host presentedSize:(CGSize)size;
@end

@interface AstryxPresentationHostSurfaceView : UIView <AstryxPresentationHostHost>
@property (nonatomic, weak, nullable) id<AstryxPresentationHostEngine> engine;
/** Where the presented content mounts (the presented controller adopts it as its view). */
@property (nonatomic, readonly) UIView *contentView;
/**
 * The engine's view this view sits in, when the engine wraps it in a view of its own (React Native's component view);
 * nil when the engine hosts this view directly. The platform asks about it, not this view, which runtime the
 * presentation is for (a namespaced runtime's presentations are the project's) and where it presents from.
 */
@property (nonatomic, weak, nullable) UIView *ownerView;
/** The engine placed the host in its page (NO: it left; a presented host then dismisses). */
@property (nonatomic, getter=isPlaced) BOOL placed;
/** The engine deleted the host: a window it still has up leaves with it. */
- (void)engineDidDelete;
@end

NS_ASSUME_NONNULL_END
