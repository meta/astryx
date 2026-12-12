// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The safe-area provider (Fabric): measures its own safe area and reports it to
// JavaScript
// (onInsetsChange) and to the AstryxSafeAreaViews inside it (AstryxSafeAreaProviderDidChangeNotification, posted with the
// provider as its object). See AstryxSafeAreaProviderView.mm.
#import <React/RCTViewComponentView.h>
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/** Posted (object: the provider) after a provider's insets or frame changed by more than a pixel. */
extern NSNotificationName const AstryxSafeAreaProviderDidChangeNotification;

@interface AstryxSafeAreaProviderView : RCTViewComponentView

/** The insets last reported; before the first report (no size yet), UIKit's current `safeAreaInsets`. */
@property (nonatomic, readonly) UIEdgeInsets currentInsets;

@end

NS_ASSUME_NONNULL_END
