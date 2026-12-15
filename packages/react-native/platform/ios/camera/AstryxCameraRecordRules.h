// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The camera view's recording rules, as plain functions over plain data (Foundation only,
// no camera, UIKit or React Native): what a record or stop command does from the view's state
// (AstryxCameraRecordStartStep / StopStep) and whether a take records sound — the app's opt-in
// (AstryxCameraVideoAudioOptedIn: Info.plist `AstryxCameraVideoAudio`, which the config plugin writes with
// NSMicrophoneUsageDescription for the camera capability's `camera.videoAudio`) and the take's own mute choice
// (AstryxCameraTakeMuted). Without the opt-in every take is silent: no microphone in the session, no prompt, never
// `microphone-required`. scripts/camera-test-native-ios.sh runs them as a plain program (tests/AstryxCameraRecordRulesTests.mm).
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

/** The Info.plist key the app's opt-in to video sound is (a boolean, true: video records sound unless muted). */
FOUNDATION_EXTERN NSString *const AstryxCameraVideoAudioInfoKey;

/** Whether `info` (the main bundle's Info.plist) opts video's sound in: `AstryxCameraVideoAudio` true. */
FOUNDATION_EXTERN BOOL AstryxCameraVideoAudioOptedIn(NSDictionary<NSString *, id> *_Nullable info);

/** A take's mute: muted when asked, and always without the app's opt-in to video sound. */
FOUNDATION_EXTERN BOOL AstryxCameraTakeMuted(BOOL videoAudio, BOOL isMuted);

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
  /** The app opted video's sound in (AstryxCameraVideoAudioOptedIn); without it every take is muted. */
  BOOL videoAudio;
} AstryxCameraRecordState;

/**
 * startRecordingWithOptions: begin, wait for the session, or fail, for a take muted or not. Without `videoAudio` the take
 * is muted whatever it asked (AstryxCameraTakeMuted): it begins silent and never fails `microphone-required`.
 */
FOUNDATION_EXTERN AstryxCameraRecordStep AstryxCameraRecordStartStep(AstryxCameraRecordState state, BOOL isMuted);
/** stopRecording: end the running recording, drop a waiting take, or nothing. */
FOUNDATION_EXTERN AstryxCameraRecordStep AstryxCameraRecordStopStep(AstryxCameraRecordState state);

NS_ASSUME_NONNULL_END
