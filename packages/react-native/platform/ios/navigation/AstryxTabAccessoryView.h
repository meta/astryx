// Copyright (c) Meta Platforms, Inc. and affiliates.

// The tabs host's bottom accessory, React Native's half (the navigation design §3.4, host contract §3.6): the view UIKit
// holds is AstryxTabAccessorySurfaceView (no React Native types), and this view sits inside it. See
// AstryxTabAccessoryView.mm.
#import <React/RCTViewComponentView.h>
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

@class AstryxTabAccessorySurfaceView;

@interface AstryxTabAccessoryView : RCTViewComponentView
/** The accessory's UIKit half: the view the tabs host hands to UIKit (iOS 26: the UITabAccessory's content view;
 *  below: the docked view). This component view sits inside it at (0, 0) and lays out at its size. */
@property (nonatomic, readonly) AstryxTabAccessorySurfaceView *surface;
/** The surface, as the view UIKit holds. */
@property (nonatomic, readonly) UIView *accessoryContentView;
@end

NS_ASSUME_NONNULL_END
