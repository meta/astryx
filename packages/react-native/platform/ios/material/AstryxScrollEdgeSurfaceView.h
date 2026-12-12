// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxScrollEdgeSurfaceView: the scroll-edge view's UIKit half, free of any engine (AstryxScrollEdgeSurfaceView.mm
// describes the behaviour). It adopts the generated AstryxScrollEdgeViewHost: an engine sets the changed props, then
// calls didUpdateProps once per update. The engine mounts the bar's children into this view (it carries the element
// container interaction) and hands over the scroll view `scrollViewNativeID` names as `targetScrollView`.
#import <UIKit/UIKit.h>

#import "AstryxScrollEdgeViewHost.h"

NS_ASSUME_NONNULL_BEGIN

@interface AstryxScrollEdgeSurfaceView : UIView <AstryxScrollEdgeViewHost>

/**
 * The scroll view whose edge effect this bar shapes (the engine resolves it); nil: none. A new value detaches from the
 * previous one first (restoring its edge effect when still this view's) and attaches to the new one.
 */
@property (nonatomic, weak, nullable) UIScrollView *targetScrollView;

/** The scroll view this bar's edge effect is attached to (nil when none is attached). For tests and diagnostics. */
@property (nonatomic, readonly, weak, nullable) UIScrollView *attachedScrollView;
/** The element proxy UIKit shapes the effect around while attached (iOS 26+), else nil. For tests and diagnostics. */
@property (nonatomic, readonly, nullable) UIView *elementProxy;

/** Back to a fresh view's state (recycling): detached, top edge, automatic effect. */
- (void)prepareForReuse;

@end

NS_ASSUME_NONNULL_END
