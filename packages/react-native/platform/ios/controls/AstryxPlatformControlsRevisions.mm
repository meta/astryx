// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. This pod's native components and their behaviour revisions (the latest number in each
// spec's version history), set in core's registry when the subspec loads, for AstryxPlatformInfo (W2, B2); and the
// capability's link with its view classes.
#import <AstryxPlatform/AstryxPlatformRegistry.h>

@interface AstryxPlatformControlsRevisions : NSObject
@end

@implementation AstryxPlatformControlsRevisions

+ (void)load
{
  // This capability is linked (its subspec is in the app's Podfile); its views register with React Native.
  NSMutableArray<Class> *views = [NSMutableArray array];
  for (NSString *name in @[@"AstryxNativeButton", @"AstryxNativeTextField", @"AstryxDatePicker", @"AstryxSwipeRow", @"AstryxDragSnap", @"AstryxZoomPager", @"AstryxSegmentedControl", @"AstryxNativeSlider", @"AstryxPasteControl", @"AstryxPanZoomView", @"AstryxPinchScaleView"]) {
    Class viewClass = NSClassFromString(name);
    if (viewClass != Nil) [views addObject:viewClass];
  }
  [AstryxPlatformRegistry.shared linkCapability:@"controls" componentViewClasses:views];
  [AstryxPlatformRegistry.shared setRevision:(NSInteger)1 forComponent:@"AstryxNativeButton"];
  [AstryxPlatformRegistry.shared setRevision:(NSInteger)1 forComponent:@"AstryxNativeTextField"];
  [AstryxPlatformRegistry.shared setRevision:(NSInteger)1 forComponent:@"AstryxDatePicker"];
  [AstryxPlatformRegistry.shared setRevision:(NSInteger)1 forComponent:@"AstryxSwipeRow"];
  [AstryxPlatformRegistry.shared setRevision:(NSInteger)1 forComponent:@"AstryxDragSnap"];
  [AstryxPlatformRegistry.shared setRevision:(NSInteger)1 forComponent:@"AstryxZoomPager"];
  [AstryxPlatformRegistry.shared setRevision:(NSInteger)1 forComponent:@"AstryxPanZoomView"];
  [AstryxPlatformRegistry.shared setRevision:(NSInteger)1 forComponent:@"AstryxPinchScaleView"];
  [AstryxPlatformRegistry.shared setRevision:(NSInteger)1 forComponent:@"AstryxNativeSlider"];
  [AstryxPlatformRegistry.shared setRevision:(NSInteger)1 forComponent:@"AstryxPasteControl"];
  [AstryxPlatformRegistry.shared setRevision:(NSInteger)1 forComponent:@"AstryxSegmentedControl"];
  // Named contract features (platform/contracts/features.json): the drag-snap dismiss event's release velocity.
  [AstryxPlatformRegistry.shared addFeature:@"dismiss-velocity" forContract:@"AstryxDragSnap"];
  // A release fast enough steps to the next detent that way (step-flick); the view's own moves on a timed curve (timed-move).
  [AstryxPlatformRegistry.shared addFeature:@"step-flick" forContract:@"AstryxDragSnap"];
  [AstryxPlatformRegistry.shared addFeature:@"timed-move" forContract:@"AstryxDragSnap"];
  // A release exactly between two detents can settle on the higher one (nearest-tie).
  [AstryxPlatformRegistry.shared addFeature:@"nearest-tie" forContract:@"AstryxDragSnap"];
  // After a dismissal the view holds until the next drag or command (dismiss-hold).
  [AstryxPlatformRegistry.shared addFeature:@"dismiss-hold" forContract:@"AstryxDragSnap"];
}

@end
