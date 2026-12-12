// Copyright (c) Meta Platforms, Inc. and affiliates.

// The iOS stack host, React Native's half (the navigation design §3.2): the UINavigationController and everything it does
// is AstryxStackHostSurfaceView's (no React Native types), which fills this view. See AstryxStackHostView.mm.
#import <React/RCTViewComponentView.h>
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

@class AstryxStackHostSurfaceView;

@interface AstryxStackHostView : RCTViewComponentView
/** The stack's UIKit half. */
@property (nonatomic, readonly) AstryxStackHostSurfaceView *surface;
@end

NS_ASSUME_NONNULL_END
