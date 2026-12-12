// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. A Fabric view that wraps an Astryx menu trigger and attaches a UIKit UIMenu to it: as
// the trigger's primary action (a pull-down button) or on a long press (a context menu). See AstryxSystemMenu.mm.
#import <React/RCTViewComponentView.h>
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

@interface AstryxSystemMenu : RCTViewComponentView
@end

NS_ASSUME_NONNULL_END
