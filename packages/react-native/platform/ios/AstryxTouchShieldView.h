// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. A Fabric view that, while shielding, keeps taps from the native controls inside it and
// leaves drags to scroll. See AstryxTouchShieldView.mm.
#import <React/RCTViewComponentView.h>
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

@interface AstryxTouchShieldView : RCTViewComponentView
/** Whether the shield is on (`isShielding`). */
@property (nonatomic, readonly) BOOL isShielding;
@end

/**
 * Whether a shielding AstryxTouchShieldView encloses `view`. Native controls whose own interaction UIKit runs outside
 * the gesture system (a menu button's primary-action menu) ask it before they act.
 */
FOUNDATION_EXPORT BOOL AstryxTouchShieldCovers(UIView *_Nullable view);

NS_ASSUME_NONNULL_END
