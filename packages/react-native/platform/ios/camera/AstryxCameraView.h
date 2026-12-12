// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Astryx camera view (AVFoundation preview and photo capture in a Fabric view). See the
// .mm.
#import <AstryxPlatform/AstryxCameraViewHost.h>
#import <React/RCTViewComponentView.h>
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/** What a recording command does now, from the view's state alone (AstryxCameraRecordStartStep / StopStep). */
typedef NS_ENUM(NSInteger, AstryxCameraRecordStep) {
  AstryxCameraRecordStepNothing = 0,
  /** Start the movie output now. */
  AstryxCameraRecordStepBegin,
  /** Hold the take until the session applies (the movie output or the microphone being added), then start it. */
  AstryxCameraRecordStepWait,
  AstryxCameraRecordStepFailNotReady,
  AstryxCameraRecordStepFailAlreadyRecording,
  AstryxCameraRecordStepFailNotVideoMode,
  AstryxCameraRecordStepFailMicrophoneRequired,
  /** Stop: end the running recording. */
  AstryxCameraRecordStepStopOutput,
  /** Stop: the take is still waiting for the session; drop it and answer its request as failed (`record-failed`). */
  AstryxCameraRecordStepCancelWaiting,
};

/** The view's recording state that the step rules read. */
typedef struct {
  BOOL ready;
  BOOL recording;
  BOOL waitingTake;
  BOOL videoMode;
  BOOL applyingVideoMode;
  BOOL hasMovieOutput;
  BOOL hasMicrophoneInput;
  BOOL microphoneUsable;
} AstryxCameraRecordState;

/** startRecordingWithOptions: begin, wait for the session, or fail, for a take muted or not. */
FOUNDATION_EXTERN AstryxCameraRecordStep AstryxCameraRecordStartStep(AstryxCameraRecordState state, BOOL isMuted);
/** stopRecording: end the running recording, drop a waiting take, or nothing. */
FOUNDATION_EXTERN AstryxCameraRecordStep AstryxCameraRecordStopStep(AstryxCameraRecordState state);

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
