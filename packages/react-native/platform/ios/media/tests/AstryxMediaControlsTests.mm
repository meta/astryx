// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Behavioural test of AstryxMediaControls (ios/media/AstryxMediaControls.mm): the
// volume, mute and loop rules AstryxAudio version 3 applies to an AVPlayer. A plain program on the Mac
// (scripts/media-test-native-ios.sh compiles it against Foundation and AVFoundation), beside the registry's test.
#import "../AstryxMediaControls.h"

#import <AVFoundation/AVFoundation.h>
#import <Foundation/Foundation.h>

static int failures = 0;

#define EXPECT(condition, ...)                                                   \
  do {                                                                           \
    if (!(condition)) {                                                          \
      failures++;                                                                \
      NSLog(@"FAIL %s:%d: %@", __FILE__, __LINE__, [NSString stringWithFormat:__VA_ARGS__]); \
    }                                                                            \
  } while (0)

static BOOL Near(double a, double b)
{
  return fabs(a - b) < 1e-6;
}

int main(void)
{
  @autoreleasepool {
    // The volume is held inside 0–1; not-a-number reads full volume (the default).
    EXPECT(Near(AstryxMediaVolumeClamped(0.5), 0.5), @"0.5 stays");
    EXPECT(Near(AstryxMediaVolumeClamped(0), 0), @"0 stays");
    EXPECT(Near(AstryxMediaVolumeClamped(1), 1), @"1 stays");
    EXPECT(Near(AstryxMediaVolumeClamped(7), 1), @"7 reads 1, got %f", AstryxMediaVolumeClamped(7));
    EXPECT(Near(AstryxMediaVolumeClamped(-3), 0), @"-3 reads 0, got %f", AstryxMediaVolumeClamped(-3));
    EXPECT(Near(AstryxMediaVolumeClamped(NAN), 1), @"NaN reads 1, got %f", AstryxMediaVolumeClamped(NAN));
    EXPECT(Near(AstryxMediaVolumeClamped(INFINITY), 1), @"+inf reads 1");
    EXPECT(Near(AstryxMediaVolumeClamped(-INFINITY), 0), @"-inf reads 0");

    // A fresh player: full volume, unmuted, pauses at the end (AVPlayer's defaults are what version 2 shipped).
    AVPlayer *player = [AVPlayer new];
    EXPECT(Near(player.volume, 1) && !player.muted && player.actionAtItemEnd == AVPlayerActionAtItemEndPause, @"defaults");

    // Volume and mute are independent: muting keeps the volume for unmuting.
    AstryxMediaApplyControls(player, 0.4, NO, NO);
    EXPECT(Near(player.volume, 0.4) && !player.muted, @"volume 0.4, unmuted: got %f %d", player.volume, player.muted);
    AstryxMediaApplyControls(player, 0.4, YES, NO);
    EXPECT(Near(player.volume, 0.4) && player.muted, @"muted keeps the volume: got %f %d", player.volume, player.muted);
    AstryxMediaApplyControls(player, 0.4, NO, NO);
    EXPECT(Near(player.volume, 0.4) && !player.muted, @"unmuted restores the volume: got %f %d", player.volume, player.muted);
    AstryxMediaApplyControls(player, 2.5, NO, NO);
    EXPECT(Near(player.volume, 1), @"the volume is held inside 0–1 on the player too: got %f", player.volume);

    // Looping is the action at the item's end: none (AstryxAudio seeks back and keeps playing) vs pause.
    AstryxMediaApplyControls(player, 1, NO, YES);
    EXPECT(player.actionAtItemEnd == AVPlayerActionAtItemEndNone, @"looping: no action at the end");
    AstryxMediaApplyControls(player, 1, NO, NO);
    EXPECT(player.actionAtItemEnd == AVPlayerActionAtItemEndPause, @"not looping: pause at the end");

    if (failures == 0) {
      NSLog(@"AstryxMediaControlsTests: every scenario passed");
    } else {
      NSLog(@"AstryxMediaControlsTests: %d failure(s)", failures);
    }
  }
  return failures == 0 ? 0 : 1;
}
