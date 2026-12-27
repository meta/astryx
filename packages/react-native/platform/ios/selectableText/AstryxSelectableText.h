// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. One native text view over styled blocks (a selectable UITextView), so a selection
// crosses block boundaries; the platform package's SelectableTextView. See AstryxSelectableText.mm and
// docs/architecture/selectable-text.md; the UIKit half (and the measure and block-frame functions) is
// AstryxSelectableTextSurfaceView.
#import <React/RCTViewComponentView.h>
#import <UIKit/UIKit.h>

#import "AstryxSelectableTextSurfaceView.h"

NS_ASSUME_NONNULL_BEGIN

@interface AstryxSelectableText : RCTViewComponentView
@end

NS_ASSUME_NONNULL_END
