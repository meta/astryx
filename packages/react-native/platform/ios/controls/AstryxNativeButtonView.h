// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxNativeButtonView: the native Button's UIKit half, free of any engine (see AstryxNativeButton.mm for the
// behaviour). It adopts the generated AstryxNativeButtonHost: an engine sets the changed props, then calls
// didUpdateProps once per update, and the view applies each group of UIKit state only when its inputs changed since
// the last update. Events go to `eventSink`.
#import <UIKit/UIKit.h>

#import "AstryxNativeButtonHost.h"

NS_ASSUME_NONNULL_BEGIN

@interface AstryxNativeButtonView : UIView <AstryxNativeButtonHost>

/**
 * The colour props as UIColors, for an engine whose colours may be dynamic (a platform or appearance-dependent colour).
 * Each replaces what the matching seam colour prop set; the seam's 0xRRGGBBAA colours set static UIColors.
 */
@property (nonatomic, copy, nullable) UIColor *tintUIColor;
@property (nonatomic, copy, nullable) UIColor *tintForegroundUIColor;
@property (nonatomic, copy, nullable) UIColor *destructiveTintUIColor;
/** `appearance`'s accent (set after `appearance`, which sets it from the record's colour). */
@property (nonatomic, copy, nullable) UIColor *appearanceAccentUIColor;

/** Custom actions the hosting view offers (VoiceOver focuses the button, so they are offered there). */
@property (nonatomic, copy, nullable) NSArray<UIAccessibilityCustomAction *> *forwardedAccessibilityActions;

/** Sends the fitting size again, even if unchanged (the engine can deliver events now). */
- (void)resendIntrinsicSize;
/** Back to a fresh view's event state (recycling). */
- (void)prepareForReuse;

@end

NS_ASSUME_NONNULL_END
