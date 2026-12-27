// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. A Fabric view that gives an app-drawn bar the iOS 26 scroll-edge effect of a system
// bar. See AstryxScrollEdgeView.mm.
#import <React/RCTViewComponentView.h>

NS_ASSUME_NONNULL_BEGIN

@interface AstryxScrollEdgeView : RCTViewComponentView

/** The UIKit half (AstryxScrollEdgeSurfaceView): it holds the React children and the element proxy. For tests. */
@property (nonatomic, readonly) UIView *surfaceView;
/** The scroll view this bar's edge effect is attached to (nil when none is attached). For tests and diagnostics. */
@property (nonatomic, readonly, weak, nullable) UIScrollView *attachedScrollView;

/** The element proxy UIKit shapes the effect around while attached (iOS 26+), else nil. For tests and diagnostics. */
@property (nonatomic, readonly, nullable) UIView *elementProxy;

@end

NS_ASSUME_NONNULL_END
