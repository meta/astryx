// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxPasteControlSurfaceView: the paste control's UIKit half, free of any engine (AstryxPasteControlSurfaceView.mm
// describes the behaviour). It adopts the generated AstryxPasteControlHost: an engine sets the changed props, then calls
// didUpdateProps once per update; the view's events go to `eventSink` (`onIntrinsicSize` on every measure: the engine
// drops repeats).
#import <UIKit/UIKit.h>

#import "AstryxPasteControlHost.h"

NS_ASSUME_NONNULL_BEGIN

@interface AstryxPasteControlSurfaceView : UIView <AstryxPasteControlHost>

/** `foregroundTint` as a UIColor, for an engine whose colours may be dynamic (it replaces the seam colour's). */
@property (nonatomic, copy, nullable) UIColor *foregroundTintUIColor;
/** `backgroundTint` as a UIColor, likewise. */
@property (nonatomic, copy, nullable) UIColor *backgroundTintUIColor;

/** The UIPasteControl it hosts (iOS 16+, once props were applied), else nil: the accessible element. */
@property (nonatomic, readonly, nullable) UIControl *control;

/** Measures the control and reports its fitting size when it can (in a window, measured). YES when reported. */
- (BOOL)reportIntrinsicSize;

@end

NS_ASSUME_NONNULL_END
