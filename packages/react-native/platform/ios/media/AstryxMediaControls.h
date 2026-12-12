// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxMediaControls: the volume, mute and loop a player carries (AstryxAudio version
// 3) as they are read from JavaScript and applied to an AVPlayer. Foundation and AVFoundation only — no UIKit,
// MediaPlayer or React Native — so the rules run as a plain program on the Mac (ios/media/tests/
// AstryxMediaControlsTests.mm, scripts/media-test-native-ios.sh), the way AstryxAudioRegistry's do.
#import <AVFoundation/AVFoundation.h>
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

/** A requested volume held inside 0–1; a value that is not a number reads 1 (full volume, the default). */
FOUNDATION_EXPORT double AstryxMediaVolumeClamped(double volume);

/**
 * Applies a player's controls to `player`: `volume` (0–1) and `muted` as AVPlayer's own, independent of each other
 * (unmuting restores the volume), and `looping` as the action at the item's end — `AVPlayerActionAtItemEndNone`, so
 * the player keeps its rate while AstryxAudio seeks the item back to the start on
 * AVPlayerItemDidPlayToEndTimeNotification; `AVPlayerActionAtItemEndPause` otherwise (the default).
 */
FOUNDATION_EXPORT void AstryxMediaApplyControls(AVPlayer *player, double volume, BOOL muted, BOOL looping);

NS_ASSUME_NONNULL_END
