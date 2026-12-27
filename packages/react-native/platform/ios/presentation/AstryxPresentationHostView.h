// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. A Fabric view that presents its React children from a view controller of its own in a
// UIKit container (today: UISheetPresentationController). See AstryxPresentationHostView.mm.
#import <React/RCTViewComponentView.h>
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

@class AstryxPresentationHostSurfaceView;

/** React Native's half: the presenting is AstryxPresentationHostSurfaceView's (no React Native types). */
@interface AstryxPresentationHostView : RCTViewComponentView
@end

NS_ASSUME_NONNULL_END
