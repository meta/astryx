// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. A Fabric container whose React children ride the software keyboard natively: a show,
// hide or height change on the render server with the keyboard's own timing, an interactive dismissal frame by frame.
// See AstryxKeyboardDockView.mm; the UIKit half (and the pure rules below) is AstryxKeyboardDockSurfaceView.
#import <React/RCTViewComponentView.h>
#import <UIKit/UIKit.h>

#import "AstryxKeyboardDockSurfaceView.h"

NS_ASSUME_NONNULL_BEGIN

@interface AstryxKeyboardDockView : RCTViewComponentView
/** Whether the carrier follows the keyboard (`followsKeyboard`; the library passes the router's focus). */
@property (nonatomic, readonly) BOOL followsKeyboard;
/** The carrier's current downward offset from its laid-out place, in points (0 at rest). */
@property (nonatomic, readonly) CGFloat carrierOffset;
@end

NS_ASSUME_NONNULL_END
