// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. This pod's native components and their behaviour revisions (the latest number in each
// spec's version history), set in core's registry when the subspec loads, for AstryxPlatformInfo (W2, B2); and the
// capability's link with its view classes.
#import <AstryxPlatform/AstryxPlatformRegistry.h>

@interface AstryxPlatformCameraRevisions : NSObject
@end

@implementation AstryxPlatformCameraRevisions

+ (void)load
{
  // This capability is linked (its subspec is in the app's Podfile); its views register with React Native.
  NSMutableArray<Class> *views = [NSMutableArray array];
  for (NSString *name in @[@"AstryxCameraView"]) {
    Class viewClass = NSClassFromString(name);
    if (viewClass != Nil) [views addObject:viewClass];
  }
  [AstryxPlatformRegistry.shared linkCapability:@"camera" componentViewClasses:views];
  [AstryxPlatformRegistry.shared setRevision:(NSInteger)1 forComponent:@"AstryxCameraView"];
  // Native pinch to zoom and tap to focus on the preview.
  [AstryxPlatformRegistry.shared addFeature:@"gestures" forContract:@"AstryxCameraView"];
  // Video mode and recording (AVCaptureMovieFileOutput).
  [AstryxPlatformRegistry.shared addFeature:@"video" forContract:@"AstryxCameraView"];
  // startRecordingWithOptions: the mute choice travels with the record command.
  [AstryxPlatformRegistry.shared addFeature:@"record-options" forContract:@"AstryxCameraView"];
}

@end
