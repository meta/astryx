// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxNativeSliderView: the native slider's UIKit half, free of any engine (AstryxNativeSlider.mm describes the
// behaviour). It adopts the generated AstryxNativeSliderHost: an engine sets the changed props, then calls
// didUpdateProps once per update. Events go to `eventSink`.
#import <UIKit/UIKit.h>

#import "AstryxNativeSliderHost.h"

NS_ASSUME_NONNULL_BEGIN

@interface AstryxNativeSliderView : UIView <AstryxNativeSliderHost>

/**
 * The colour props as UIColors, for an engine whose colours may be dynamic (a platform or appearance-dependent colour).
 * Each replaces what the matching seam colour prop set; the seam's 0xRRGGBBAA colours set static UIColors.
 */
@property (nonatomic, copy, nullable) UIColor *minimumTrackTintUIColor;
@property (nonatomic, copy, nullable) UIColor *maximumTrackTintUIColor;
@property (nonatomic, copy, nullable) UIColor *thumbTintUIColor;
/** The automation identifier, set on the slider itself (the accessibility element). */
@property (nonatomic, copy, nullable) NSString *testIdentifier;

/** Sends the fitting size again, even if unchanged (the engine can deliver events now). */
- (void)resendIntrinsicSize;
/** Back to a fresh slider's drag and event state (recycling). */
- (void)prepareForReuse;

@end

NS_ASSUME_NONNULL_END
