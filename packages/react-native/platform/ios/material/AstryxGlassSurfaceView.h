// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxGlassSurfaceView: the glass view's UIKit half, free of any engine (AstryxGlassView.mm describes the
// behaviour). It adopts the generated AstryxGlassViewHost: an engine sets the changed props, then calls didUpdateProps
// once per update. The engine also mounts the children into `childHost`, tells the view when its box changed
// (-boundsDidChange) and brackets each batch of view-tree changes with -captureLayoutBeforeChanges /
// -springIfMovedAfterChanges (animatesLayout).
#import <UIKit/UIKit.h>

#import "AstryxGlassViewHost.h"

NS_ASSUME_NONNULL_BEGIN

@interface AstryxGlassSurfaceView : UIView <AstryxGlassViewHost>

/**
 * `glassTint` as a UIColor, for an engine whose colours may be dynamic (a platform or appearance-dependent colour). It
 * replaces what the seam's `glassTint` set; the seam's 0xRRGGBBAA colour sets a static UIColor.
 */
@property (nonatomic, copy, nullable) UIColor *glassTintUIColor;

/** Where the children mount (inside the glass on iOS 26+, its sibling below). */
@property (nonatomic, readonly) UIView *childHost;

/** The view's box changed: the new shape applies at once (a spring, if any, starts after the batch). */
- (void)boundsDidChange;
- (void)captureLayoutBeforeChanges;
- (void)springIfMovedAfterChanges;
/**
 * The touch target for `point` (this view's points), children first, wherever they are; then, unless `passThrough`
 * (box-none), the glass itself inside its shape. nil: the touch passes through.
 */
- (nullable UIView *)hitTestChildrenAndGlass:(CGPoint)point passThrough:(BOOL)passThrough withEvent:(nullable UIEvent *)event;
/** Back to a fresh view's state (recycling). */
- (void)prepareForReuse;

@end

NS_ASSUME_NONNULL_END
