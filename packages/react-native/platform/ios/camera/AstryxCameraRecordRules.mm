// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The camera view's recording rules (see the header).
#import "AstryxCameraRecordRules.h"

NSString *const AstryxCameraVideoAudioInfoKey = @"AstryxCameraVideoAudio";

BOOL AstryxCameraVideoAudioOptedIn(NSDictionary<NSString *, id> *_Nullable info)
{
  id value = info[AstryxCameraVideoAudioInfoKey];
  if ([value isKindOfClass:NSNumber.class]) return [value boolValue];
  // A build-setting value arrives as a string (`YES`, `true`, `1`).
  if ([value isKindOfClass:NSString.class]) {
    NSString *text = [[value stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceCharacterSet] lowercaseString];
    return [text isEqualToString:@"yes"] || [text isEqualToString:@"true"] || [text isEqualToString:@"1"];
  }
  return NO;
}

BOOL AstryxCameraTakeMuted(BOOL videoAudio, BOOL isMuted)
{
  return isMuted || !videoAudio;
}

#pragma mark - Recording steps

AstryxCameraRecordStep AstryxCameraRecordStartStep(AstryxCameraRecordState s, BOOL isMuted)
{
  if (!s.ready) return AstryxCameraRecordStepFailNotReady;
  if (s.recording || s.waitingTake) return AstryxCameraRecordStepFailAlreadyRecording;
  if (!s.videoMode) return AstryxCameraRecordStepFailNotVideoMode;
  BOOL microphoneMissing = !AstryxCameraTakeMuted(s.videoAudio, isMuted) && !s.hasMicrophoneInput;
  if (microphoneMissing && !s.microphoneUsable) return AstryxCameraRecordStepFailMicrophoneRequired;
  if (!s.applyingVideoMode && s.hasMovieOutput && !microphoneMissing) return AstryxCameraRecordStepBegin;
  if (!s.applyingVideoMode && !s.hasMovieOutput && !microphoneMissing) return AstryxCameraRecordStepFailNotVideoMode;
  return AstryxCameraRecordStepWait;
}

AstryxCameraRecordStep AstryxCameraRecordStopStep(AstryxCameraRecordState s)
{
  // A waiting take never started its movie: stopping drops it and answers its request, so it cannot start later.
  if (s.waitingTake) return AstryxCameraRecordStepCancelWaiting;
  if (s.recording && s.hasMovieOutput) return AstryxCameraRecordStepStopOutput;
  return AstryxCameraRecordStepNothing;
}
