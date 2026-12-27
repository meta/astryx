// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxSymbolSurfaceView: the SF Symbol's UIKit half, free of any engine (AstryxSymbolSurfaceView.mm describes the
// behaviour). It adopts the generated AstryxSymbolViewHost: an engine sets the changed props, then calls didUpdateProps
// once per update. A public header of the AstryxPlatform pod: UIKit and the seam only.
#import <UIKit/UIKit.h>

#import <AstryxPlatform/AstryxSymbolViewHost.h>

NS_ASSUME_NONNULL_BEGIN

@interface AstryxSymbolSurfaceView : UIView <AstryxSymbolViewHost>

/**
 * The symbol colour as a UIColor, for an engine whose colours may be dynamic (a platform or appearance-dependent
 * colour). It replaces what `symbolColor` set; nil tints with the label colour. The seam's 0xRRGGBBAA colour sets a
 * static UIColor.
 */
@property (nonatomic, copy, nullable) UIColor *symbolUIColor;

/**
 * Back to a fresh view (recycling): no image, no effect, and no trigger baseline — the next `effectTrigger` only records
 * the count, so a recycled view never plays on its first props.
 */
- (void)prepareForReuse;

@end

NS_ASSUME_NONNULL_END
