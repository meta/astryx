// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. A Fabric view around the app that keeps a system menu's dismiss tap from reaching
// React's touch handling. See AstryxGestureRootView.mm.
#import <React/RCTViewComponentView.h>
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

@interface AstryxGestureRootView : RCTViewComponentView
@end

NS_ASSUME_NONNULL_END
