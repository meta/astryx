// Copyright (c) Meta Platforms, Inc. and affiliates.

// One tab of the iOS tabs host, React Native's half (the navigation design §3.4, host contract §3.6): the tab's view
// controller, button data and content scroll view are AstryxTabScreenSurfaceView's (no React Native types); this view is
// the surface's content and holds the tab's React children. See AstryxTabScreenView.mm.
#import <React/RCTViewComponentView.h>
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

@class AstryxTabScreenSurfaceView;

@interface AstryxTabScreenView : RCTViewComponentView
/** The tab's UIKit half: this view is its content. */
@property (nonatomic, readonly) AstryxTabScreenSurfaceView *surface;
@end

NS_ASSUME_NONNULL_END
