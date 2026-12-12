// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The native zoomable pager (stage 3; the library's platform/gestures zoomPager seam):
// a media pager's paging, pinch, double tap, pan and dismiss drag on the UI thread, driving Animated's native driver.
// See AstryxZoomPager.mm.
#import <React/RCTViewComponentView.h>
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

@interface AstryxZoomPager : RCTViewComponentView
@end

NS_ASSUME_NONNULL_END
