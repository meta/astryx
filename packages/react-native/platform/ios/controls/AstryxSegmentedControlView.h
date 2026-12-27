// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxSegmentedControlView: the native segmented control's UIKit half, free of any engine (AstryxSegmentedControl.mm
// describes the behaviour). It adopts the generated AstryxSegmentedControlHost: an engine sets the changed props, then
// calls didUpdateProps once per update. Events go to `eventSink`.
#import <UIKit/UIKit.h>

#import "AstryxSegmentedControlHost.h"

NS_ASSUME_NONNULL_BEGIN

@interface AstryxSegmentedControlView : UIView <AstryxSegmentedControlHost>

/**
 * The colour props as UIColors, for an engine whose colours may be dynamic (a platform or appearance-dependent colour).
 * Each replaces what the matching seam colour prop set; the seam's 0xRRGGBBAA colours set static UIColors.
 */
@property (nonatomic, copy, nullable) UIColor *selectedTintUIColor;
@property (nonatomic, copy, nullable) UIColor *selectedForegroundUIColor;

/** Sends the fitting size again, even if unchanged (the engine can deliver events now). */
- (void)resendIntrinsicSize;
/** Back to a fresh control (recycling). */
- (void)prepareForReuse;

@end

NS_ASSUME_NONNULL_END
