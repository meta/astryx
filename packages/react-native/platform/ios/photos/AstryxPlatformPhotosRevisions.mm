// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. This pod's native components and their behaviour revisions (the latest number in each
// spec's version history), set in core's registry when the subspec loads, for AstryxPlatformInfo (W2, B2); the photo
// library's named contract features; and the capability's link with its view classes.
#import <AstryxPlatform/AstryxPlatformRegistry.h>

@interface AstryxPlatformPhotosRevisions : NSObject
@end

@implementation AstryxPlatformPhotosRevisions

+ (void)load
{
  // This capability is linked (its subspec is in the app's Podfile); its views register with React Native.
  NSMutableArray<Class> *views = [NSMutableArray array];
  for (NSString *name in @[@"AstryxPhotoThumbnailView"]) {
    Class viewClass = NSClassFromString(name);
    if (viewClass != Nil) [views addObject:viewClass];
  }
  [AstryxPlatformRegistry.shared linkCapability:@"photos" componentViewClasses:views];
  [AstryxPlatformRegistry.shared setRevision:(NSInteger)1 forComponent:@"AstryxPhotoThumbnailView"];
  // Named contract features the photo library gained after its revision-1 baseline (platform/contracts/features.json).
  [AstryxPlatformRegistry.shared addFeature:@"albums" forContract:@"AstryxPhotoLibrary"];
  [AstryxPlatformRegistry.shared addFeature:@"asset-info" forContract:@"AstryxPhotoLibrary"];
  [AstryxPlatformRegistry.shared addFeature:@"save-to-library" forContract:@"AstryxPhotoLibrary"];
}

@end
