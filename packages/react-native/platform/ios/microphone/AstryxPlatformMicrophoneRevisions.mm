// Copyright (c) Meta Platforms, Inc. and affiliates.

// Exploration-only. The microphone capability's link: it has no native views, so it registers only its name in
// core's registry when the subspec loads (AstryxPlatformInfo then lists it). Its module's revision is the module's own
// constant (AstryxAudioRecorder.mm).
#import <AstryxPlatform/AstryxPlatformRegistry.h>

@interface AstryxPlatformMicrophoneRevisions : NSObject
@end

@implementation AstryxPlatformMicrophoneRevisions

+ (void)load
{
  [AstryxPlatformRegistry.shared linkCapability:@"microphone" componentViewClasses:@[]];
  // Named contract features this pod implements (platform/contracts/features.json).
  [AstryxPlatformRegistry.shared addFeature:@"wav" forContract:@"AstryxAudioRecorder"];
}

@end
