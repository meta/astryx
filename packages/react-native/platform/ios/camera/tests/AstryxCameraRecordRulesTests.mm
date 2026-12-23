// Copyright (c) Meta Platforms, Inc. and affiliates.

// Plain-program tests of the camera view's recording rules (ios/camera/AstryxCameraRecordRules.mm: Foundation only, so
// they run without a simulator or a camera): the app's opt-in to video sound read from an Info.plist dictionary, a take's
// mute, and what a record command does — without the opt-in every take begins muted and never fails
// `microphone-required`; with it, sound is on unless the take is muted, and a take that wants sound needs the microphone.
// scripts/camera-test-native-ios.sh compiles and runs it; exits 0 when every check passes.
#import <Foundation/Foundation.h>

#import "../AstryxCameraRecordRules.h"

static int failures = 0;
static int checks = 0;

static void Check(BOOL condition, NSString *what)
{
  checks++;
  if (!condition) {
    failures++;
    fprintf(stderr, "FAIL %s\n", what.UTF8String);
  }
}

static AstryxCameraRecordState ReadyVideo(BOOL videoAudio, BOOL microphoneUsable)
{
  AstryxCameraRecordState state = {};
  state.ready = YES;
  state.videoMode = YES;
  state.hasMovieOutput = YES;
  state.microphoneUsable = microphoneUsable;
  state.videoAudio = videoAudio;
  return state;
}

int main(void)
{
  @autoreleasepool {
    // The opt-in: Info.plist AstryxCameraVideoAudio true (the plugin writes a boolean; a build setting a string).
    Check(!AstryxCameraVideoAudioOptedIn(nil), @"no Info.plist: not opted in");
    Check(!AstryxCameraVideoAudioOptedIn(@{}), @"no key: not opted in (the default)");
    Check(!AstryxCameraVideoAudioOptedIn(@{@"NSMicrophoneUsageDescription" : @"Record"}), @"the microphone key alone is no opt-in");
    Check(AstryxCameraVideoAudioOptedIn(@{AstryxCameraVideoAudioInfoKey : @YES}), @"true opts in");
    Check(!AstryxCameraVideoAudioOptedIn(@{AstryxCameraVideoAudioInfoKey : @NO}), @"false does not");
    Check(AstryxCameraVideoAudioOptedIn(@{AstryxCameraVideoAudioInfoKey : @"YES"}), @"the string YES opts in");
    Check(AstryxCameraVideoAudioOptedIn(@{AstryxCameraVideoAudioInfoKey : @" true "}), @"the string true opts in");
    Check(!AstryxCameraVideoAudioOptedIn(@{AstryxCameraVideoAudioInfoKey : @"$(ASTRYX_CAMERA_AUDIO)"}), @"an unfilled build setting does not");
    Check([AstryxCameraVideoAudioInfoKey isEqualToString:@"AstryxCameraVideoAudio"], @"the key the plugin writes");

    // A take's mute: muted when asked; always without the opt-in.
    Check(AstryxCameraTakeMuted(NO, NO), @"not opted in, sound asked: muted");
    Check(AstryxCameraTakeMuted(NO, YES), @"not opted in, muted asked: muted");
    Check(!AstryxCameraTakeMuted(YES, NO), @"opted in, sound asked: sound");
    Check(AstryxCameraTakeMuted(YES, YES), @"opted in, isMuted: muted");

    // No opt-in: a take begins silent at once, whatever it asked and whatever the microphone's state.
    for (int usable = 0; usable < 2; usable++) {
      AstryxCameraRecordState state = ReadyVideo(NO, usable);
      Check(AstryxCameraRecordStartStep(state, NO) == AstryxCameraRecordStepBegin, @"no opt-in, sound asked: begins (muted), never microphone-required");
      Check(AstryxCameraRecordStartStep(state, YES) == AstryxCameraRecordStepBegin, @"no opt-in, muted: begins");
    }

    // Opted in: sound by default; a take wanting sound waits for the microphone, or fails without it; isMuted begins.
    AstryxCameraRecordState on = ReadyVideo(YES, YES);
    Check(AstryxCameraRecordStartStep(on, NO) == AstryxCameraRecordStepWait, @"opted in, microphone usable but not in the session: wait for it");
    Check(AstryxCameraRecordStartStep(on, YES) == AstryxCameraRecordStepBegin, @"opted in, isMuted: begins at once");
    on.hasMicrophoneInput = YES;
    Check(AstryxCameraRecordStartStep(on, NO) == AstryxCameraRecordStepBegin, @"opted in, microphone in the session: begins with sound");
    AstryxCameraRecordState refused = ReadyVideo(YES, NO);
    Check(AstryxCameraRecordStartStep(refused, NO) == AstryxCameraRecordStepFailMicrophoneRequired, @"opted in, permission refused, sound asked: microphone-required");
    Check(AstryxCameraRecordStartStep(refused, YES) == AstryxCameraRecordStepBegin, @"opted in, permission refused, isMuted: begins silent");

    // The other refusals keep their order.
    AstryxCameraRecordState notReady = ReadyVideo(NO, NO);
    notReady.ready = NO;
    Check(AstryxCameraRecordStartStep(notReady, NO) == AstryxCameraRecordStepFailNotReady, @"not ready");
    AstryxCameraRecordState photo = ReadyVideo(NO, NO);
    photo.videoMode = NO;
    Check(AstryxCameraRecordStartStep(photo, NO) == AstryxCameraRecordStepFailNotVideoMode, @"photo mode");
    AstryxCameraRecordState running = ReadyVideo(YES, YES);
    running.recording = YES;
    Check(AstryxCameraRecordStartStep(running, YES) == AstryxCameraRecordStepFailAlreadyRecording, @"already recording");
    Check(AstryxCameraRecordStopStep(running) == AstryxCameraRecordStepStopOutput, @"a stop ends the recording");
  }
  if (failures) {
    fprintf(stderr, "AstryxCameraRecordRulesTests: %d of %d checks failed\n", failures, checks);
    return 1;
  }
  printf("AstryxCameraRecordRulesTests: PASS (%d checks)\n", checks);
  return 0;
}
