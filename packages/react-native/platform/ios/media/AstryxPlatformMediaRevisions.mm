// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. This pod's native components and their behaviour revisions (the latest number in each
// spec's version history), set in core's registry when the subspec loads, for AstryxPlatformInfo (W2, B2); and the
// capability's link with its view classes.
#import <AstryxPlatform/AstryxPlatformRegistry.h>

@interface AstryxPlatformMediaRevisions : NSObject
@end

@implementation AstryxPlatformMediaRevisions

+ (void)load
{
  // This capability is linked (its subspec is in the app's Podfile); its views register with React Native.
  NSMutableArray<Class> *views = [NSMutableArray array];
  for (NSString *name in @[@"AstryxVideoView"]) {
    Class viewClass = NSClassFromString(name);
    if (viewClass != Nil) [views addObject:viewClass];
  }
  [AstryxPlatformRegistry.shared linkCapability:@"media" componentViewClasses:views];
  [AstryxPlatformRegistry.shared setRevision:(NSInteger)1 forComponent:@"AstryxVideoView"];
  [AstryxPlatformRegistry.shared addFeature:@"linear-playback" forContract:@"AstryxVideoView"];
  // Named contract features this pod implements (platform/contracts/features.json).
  [AstryxPlatformRegistry.shared addFeature:@"audio-mode" forContract:@"AstryxAudio"];
  [AstryxPlatformRegistry.shared addFeature:@"queue" forContract:@"AstryxAudio"];
  [AstryxPlatformRegistry.shared addFeature:@"stream-type" forContract:@"AstryxAudio"];
  [AstryxPlatformRegistry.shared addFeature:@"tracks" forContract:@"AstryxAudio"];
  [AstryxPlatformRegistry.shared addFeature:@"max-bitrate" forContract:@"AstryxAudio"];
  [AstryxPlatformRegistry.shared addFeature:@"drm" forContract:@"AstryxAudio"];
  [AstryxPlatformRegistry.shared addFeature:@"cache" forContract:@"AstryxAudio"];
  [AstryxPlatformRegistry.shared addFeature:@"forward-buffer" forContract:@"AstryxAudio"];
}

@end
