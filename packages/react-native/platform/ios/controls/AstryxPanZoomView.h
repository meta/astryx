// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The native pan and zoom surface (AstryxPanZoomView revision 3): a UIScrollView-based
// 2D canvas with a programmatic camera. See AstryxPanZoomView.mm.
#import <React/RCTViewComponentView.h>
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

@interface AstryxPanZoomView : RCTViewComponentView

/** The camera: the content point at the viewport's centre (pt at scale 1) and the scale. */
@property (nonatomic, readonly) CGPoint cameraCenter;
@property (nonatomic, readonly) CGFloat cameraScale;
/** The scroll view that carries the content (its contentOffset and zoomScale are the camera's viewport form). */
@property (nonatomic, readonly) UIScrollView *scrollView;

// The commands (also the test entry points).
- (void)animateTo:(NSInteger)animationId x:(double)x y:(double)y scale:(double)scale durationMs:(double)durationMs easing:(NSString *)easing;
- (void)setCamera:(double)x y:(double)y scale:(double)scale;

#pragma mark Testing (hosted XCTest; the real paths call these)
/** Sets the props the tests need without a Fabric props object. */
- (void)configureForTestingContentSize:(CGSize)contentSize minScale:(CGFloat)minScale maxScale:(CGFloat)maxScale reduceMotion:(BOOL)reduceMotion;
/** The running camera animation's start time (CACurrentMediaTime base), or -1. */
@property (nonatomic, readonly) CFTimeInterval cameraAnimationStartTimeForTesting;
/** Advances the running camera animation to `now` (the display link calls the same step). */
- (void)stepCameraAnimationAtTime:(CFTimeInterval)now;
/** Stops the display link without ending the animation, so a test steps it alone. */
- (void)pauseDisplayLinkForTesting;
/** The pinch recognizer's three phases with a synthesized scale and focal point (viewport pt). */
- (void)pinchBeganAt:(CGPoint)focal;
- (void)pinchChangedWithScale:(CGFloat)scale focal:(CGPoint)focal;
- (void)pinchEndedAt:(CGPoint)focal;
/** Revision 2: whether onCameraFrame goes out every camera change (the prop; tests set it directly). */
@property (nonatomic) BOOL cameraFramesEnabled;
/** Every event the view sent: @{@"type": @"camera"|@"end"|@"frame"|@"tap", …}. */
@property (nonatomic, copy, nullable) void (^eventObserverForTesting)(NSDictionary<NSString *, id> *event);

@end

NS_ASSUME_NONNULL_END
