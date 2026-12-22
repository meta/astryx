// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxIconSurfaceView: the theme icon mask's UIKit half, free of any engine (AstryxIconSurfaceView.mm describes the
// behaviour). It adopts the generated AstryxIconViewHost: an engine sets the changed props, then calls didUpdateProps
// once per update. A public header of the AstryxPlatform pod: UIKit and the seam only.
#import <UIKit/UIKit.h>

#import <AstryxPlatform/AstryxIconViewHost.h>

NS_ASSUME_NONNULL_BEGIN

@interface AstryxIconSurfaceView : UIView <AstryxIconViewHost>

/**
 * The tint as a UIColor, for an engine whose colours may be dynamic (a platform or appearance-dependent colour). It
 * replaces what `tintColorProp` set; nil tints with the label colour. The seam's 0xRRGGBBAA colour sets a static UIColor.
 */
@property (nonatomic, copy, nullable) UIColor *tintUIColor;

/**
 * The engine's view this view draws inside, when the engine wraps it in a view of its own; nil when the engine hosts
 * this view directly. The platform asks about it, not this view, for the runtime the icon belongs to (a namespaced
 * runtime's draws local masks only).
 */
@property (nonatomic, weak, nullable) UIView *ownerView;

/** Back to a fresh view: no mask, no URI (recycling). */
- (void)prepareForReuse;

@end

NS_ASSUME_NONNULL_END
