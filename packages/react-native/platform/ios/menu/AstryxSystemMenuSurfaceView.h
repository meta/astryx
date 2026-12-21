// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxSystemMenuSurfaceView: the system menu host's UIKit half, free of any engine (AstryxSystemMenuSurfaceView.mm
// describes the behaviour). It adopts the generated AstryxSystemMenuHost: an engine sets the changed props, then calls
// didUpdateProps once per update, sends presentMenu / dismissMenu, and its events go to `eventSink`. The engine mounts
// the trigger's children into `childHost` (the menu button), tells the view before it unmounts one
// (-childWillUnmount:), and supplies what only it knows: its custom-preview root, its touch shield, and how to cancel
// its own touch.
#import <UIKit/UIKit.h>

#import "AstryxSystemMenuHost.h"

NS_ASSUME_NONNULL_BEGIN

@interface AstryxSystemMenuSurfaceView : UIView <AstryxSystemMenuHost, UIContextMenuInteractionDelegate>

/** Where the engine mounts the trigger's children (a UIButton that fills this view and carries the menu). */
@property (nonatomic, readonly) UIView *childHost;

/** Whether a direct child is the engine's custom-preview root (revision 2, `hasPreview`); nil: none is. */
@property (nonatomic, copy, nullable) BOOL (^previewRootMatcher)(UIView *view);
/** Whether the engine shields this view from touches (no menu, no tracking); nil: never. */
@property (nonatomic, copy, nullable) BOOL (^shieldCheck)(UIView *view);
/** Cancels the engine's own touch in progress (the release under an opened context menu presses nothing). */
@property (nonatomic, copy, nullable) void (^cancelEngineTouches)(void);

/** Before the engine unmounts `child` from `childHost`: a hosted preview root goes back to its slot first. */
- (void)childWillUnmount:(UIView *)child;

/** A preview root still in a preview controller goes back (recycling, teardown). */
- (void)prepareForReuse;

@end

NS_ASSUME_NONNULL_END
