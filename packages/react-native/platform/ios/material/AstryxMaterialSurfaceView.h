// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxMaterialSurfaceView: the material view's UIKit half, free of any engine (AstryxMaterialView.mm describes the
// behaviour). It adopts the generated AstryxMaterialViewHost: an engine sets the changed props, then calls
// didUpdateProps once per update.
#import <UIKit/UIKit.h>

#import "AstryxMaterialViewHost.h"

NS_ASSUME_NONNULL_BEGIN

@interface AstryxMaterialSurfaceView : UIView <AstryxMaterialViewHost>

/**
 * `glassTint` as a UIColor, for an engine whose colours may be dynamic (a platform or appearance-dependent colour). It
 * replaces what the seam's `glassTint` set; the seam's 0xRRGGBBAA colour sets a static UIColor.
 */
@property (nonatomic, copy, nullable) UIColor *glassTintUIColor;

@end

NS_ASSUME_NONNULL_END
