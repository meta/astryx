// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. A Fabric view that marks a subtree as the owner of some drag directions, so the
// enclosing navigation controller's back-swipe recognizers, the enclosing scroll views and the native interaction
// primitives leave it a drag it owns. See AstryxGestureOwnerView.mm.
#import <React/RCTViewComponentView.h>
#import <UIKit/UIKit.h>

#import "AstryxGestureOwnerClaims.h"

NS_ASSUME_NONNULL_BEGIN

@interface AstryxGestureOwnerView : RCTViewComponentView
@end

NS_ASSUME_NONNULL_END
