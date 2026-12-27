// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The native pinch source around a scroll view (AstryxPinchScaleView revision 1): a
// two-finger pinch reported to Animated's native driver while the scroll view inside stops dragging. See
// AstryxPinchScaleView.mm.
#import <React/RCTViewComponentView.h>
#import <QuartzCore/QuartzCore.h>
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/** The content container's sublayer transform that draws content point `p0` at `f` at scale `s` (about the container's centre `c`). */
FOUNDATION_EXTERN CATransform3D AstryxPinchContentTransform(CGPoint p0, CGPoint f, CGPoint c, CGFloat s);

@interface AstryxPinchScaleView : RCTViewComponentView

/** The pinch recognizer, on this view (it sees touches anywhere inside it, the scroll view's included). */
@property (nonatomic, readonly) UIPinchGestureRecognizer *pinchRecognizer;

#pragma mark Testing (hosted XCTest; the real paths call these)
/** The props (tests set them directly; Fabric sets them through updateProps). */
@property (nonatomic) BOOL pinchEnabled;
@property (nonatomic) BOOL framesEnabled;
@property (nonatomic) BOOL contentScaleEnabled;
@property (nonatomic) int32_t contentResetToken;
/** The content view carrying the pinch's scale (during a pinch, and held after it until the reset token changes). */
@property (nonatomic, readonly, nullable) UIView *scaledContentForTesting;
/** Whether a pinch is under way (began and not yet ended). */
@property (nonatomic, readonly) BOOL isPinchingForTesting;
/** The scroll views whose pan is held off for the current touch (two or more fingers came down inside them). */
@property (nonatomic, readonly) NSArray<UIScrollView *> *suppressedScrollViewsForTesting;
/** The pinch's phases with a synthesized raw recognizer scale, focal point (view pt) and raw velocity. */
- (void)pinchBeganWithScale:(CGFloat)scale focal:(CGPoint)focal;
- (void)pinchChangedWithScale:(CGFloat)scale focal:(CGPoint)focal velocity:(CGFloat)velocity;
- (void)pinchEndedCancelled:(BOOL)cancelled velocity:(CGFloat)velocity;
/** Every event the view sent: @{@"type": @"begin"|@"frame"|@"end", …}. */
@property (nonatomic, copy, nullable) void (^eventObserverForTesting)(NSDictionary<NSString *, id> *event);

@end

NS_ASSUME_NONNULL_END
