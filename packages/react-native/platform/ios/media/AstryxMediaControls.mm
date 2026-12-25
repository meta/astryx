// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. See AstryxMediaControls.h.
#import "AstryxMediaControls.h"

double AstryxMediaVolumeClamped(double volume)
{
  if (isnan(volume)) return 1;
  return MIN(1, MAX(0, volume));
}

void AstryxMediaApplyControls(AVPlayer *player, double volume, BOOL muted, BOOL looping)
{
  player.volume = (float)AstryxMediaVolumeClamped(volume);
  player.muted = muted;
  player.actionAtItemEnd = looping ? AVPlayerActionAtItemEndNone : AVPlayerActionAtItemEndPause;
}
