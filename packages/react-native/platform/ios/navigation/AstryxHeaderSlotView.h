// Copyright (c) Meta Platforms, Inc. and affiliates.

// A stack screen's header slot (the navigation design §3.3): a React subtree the navigation bar hosts. See
// AstryxHeaderSlotView.mm; the UIKit half is AstryxHeaderSlotSurfaceView.
#import <React/RCTViewComponentView.h>

NS_ASSUME_NONNULL_BEGIN

@class AstryxHeaderSlotSurfaceView;

/** The Fabric half: the slot's UIKit half is `surface` (no React Native types), which this view fills the bar with. */
@interface AstryxHeaderSlotView : RCTViewComponentView
/** The view the bar shows (title view or a bar button's custom view): the slot's React children live in it, at the
 *  slot's laid-out size (its intrinsic content size). */
@property (nonatomic, readonly) AstryxHeaderSlotSurfaceView *surface;
@end

NS_ASSUME_NONNULL_END
