// Copyright (c) Meta Platforms, Inc. and affiliates.

// The iOS tabs host, React Native's half (the navigation design §3.4, host contract §3.6): the UITabBarController and
// everything it does is AstryxTabsHostSurfaceView's (no React Native types), which fills this view. See
// AstryxTabsHostView.mm.
#import <React/RCTViewComponentView.h>
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

@class AstryxTabsHostSurfaceView;

@interface AstryxTabsHostView : RCTViewComponentView
/** The tabs' UIKit half. */
@property (nonatomic, readonly) AstryxTabsHostSurfaceView *surface;
@end

NS_ASSUME_NONNULL_END
