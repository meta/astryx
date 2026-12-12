// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxNativeTextFieldView: the native text field's UIKit half, free of any engine (AstryxNativeTextField.mm describes
// the behaviour). It adopts the generated AstryxNativeTextFieldHost: an engine sets the changed props, then calls
// didUpdateProps once per update. Events go to `eventSink`.
#import <UIKit/UIKit.h>

#import "AstryxNativeTextFieldHost.h"

NS_ASSUME_NONNULL_BEGIN

@interface AstryxNativeTextFieldView : UIView <AstryxNativeTextFieldHost>

/**
 * The colour props as UIColors, for an engine whose colours may be dynamic (a platform or appearance-dependent colour).
 * Each replaces what the matching seam colour prop set; the seam's 0xRRGGBBAA colours set static UIColors.
 */
@property (nonatomic, copy, nullable) UIColor *tintUIColor;
@property (nonatomic, copy, nullable) UIColor *statusTintUIColor;
@property (nonatomic, copy, nullable) UIColor *fillUIColor;
/** `appearance`'s accent (set after `appearance`, which sets it from the record's colour). */
@property (nonatomic, copy, nullable) UIColor *appearanceAccentUIColor;
/** Custom actions the hosting view offers (VoiceOver focuses the field, so they are offered there). */
@property (nonatomic, copy, nullable) NSArray<UIAccessibilityCustomAction *> *forwardedAccessibilityActions;

/** Sends the fitting size again, even if unchanged (the engine can deliver events now). */
- (void)resendIntrinsicSize;
/** Back to a fresh field's text and event state (recycling). */
- (void)prepareForReuse;

@end

NS_ASSUME_NONNULL_END
