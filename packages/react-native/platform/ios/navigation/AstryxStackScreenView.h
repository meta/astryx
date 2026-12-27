// Copyright (c) Meta Platforms, Inc. and affiliates.

// One screen of the iOS stack host, React Native's half: its React children are the content of an
// AstryxStackScreenSurfaceView (the UIKit half, no React Native types), which owns the screen's view controller. See
// AstryxStackScreenView.mm.
#import <React/RCTViewComponentView.h>
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

@class AstryxStackScreenSurfaceView;

@interface AstryxStackScreenView : RCTViewComponentView
/** The screen's UIKit half: this view is its content. */
@property (nonatomic, readonly) AstryxStackScreenSurfaceView *surface;
@end

NS_ASSUME_NONNULL_END
