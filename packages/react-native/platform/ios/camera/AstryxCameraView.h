// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Astryx camera view (AVFoundation preview and photo capture in a Fabric view). See the
// .mm.
#import <AstryxPlatform/AstryxCameraViewHost.h>
#import "AstryxCameraRecordRules.h"
#import <React/RCTViewComponentView.h>
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/**
 * The view adopts the engine-neutral AstryxCameraViewHost: an engine sets the changed props, then calls didUpdateProps,
 * where the view applies them as one step; events go to `eventSink`.
 */
@interface AstryxCameraView : RCTViewComponentView <AstryxCameraViewHost>
@end

#if ASTRYX_TEST_SEAMS
@interface AstryxCameraView (Testing)
/** Tests: the display zoom a pinch of `scale` that began at `startZoom` sets, within `minZoom`…`maxZoom`. */
+ (double)zoomForPinchScale:(double)scale startZoom:(double)startZoom minZoom:(double)minZoom maxZoom:(double)maxZoom;
/** Tests: the pinch and tap recognizers the view installs. */
- (UIPinchGestureRecognizer *)pinchRecognizerForTesting;
- (UITapGestureRecognizer *)tapRecognizerForTesting;
/** Tests: the display zoom the view applies now (a pinch or the `zoom` prop). */
- (double)appliedZoomForTesting;
/** Tests: sets the display zoom range a ready camera would report. */
- (void)setZoomRangeForTesting:(double)minZoom maxZoom:(double)maxZoom;
@end
#endif

NS_ASSUME_NONNULL_END
