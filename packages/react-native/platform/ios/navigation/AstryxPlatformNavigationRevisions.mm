// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The navigation capability's native components and their behaviour revisions (the
// latest number in each spec's version history), set in core's registry when the subspec loads, for AstryxPlatformInfo;
// and the capability's link with its view classes.
#import <AstryxPlatform/AstryxPlatformRegistry.h>

@interface AstryxPlatformNavigationRevisions : NSObject
@end

@implementation AstryxPlatformNavigationRevisions

+ (void)load
{
  // This capability is linked (its subspec is in the app's Podfile); its views register with React Native.
  NSMutableArray<Class> *views = [NSMutableArray array];
  for (NSString *name in @[@"AstryxStackHostView", @"AstryxStackScreenView", @"AstryxHeaderSlotView", @"AstryxTabsHostView", @"AstryxTabScreenView", @"AstryxTabAccessoryView"]) {
    Class viewClass = NSClassFromString(name);
    if (viewClass != Nil) [views addObject:viewClass];
  }
  [AstryxPlatformRegistry.shared linkCapability:@"navigation" componentViewClasses:views];
  [AstryxPlatformRegistry.shared setRevision:(NSInteger)1 forComponent:@"AstryxStackHost"];
  [AstryxPlatformRegistry.shared setRevision:(NSInteger)1 forComponent:@"AstryxStackScreen"];
  [AstryxPlatformRegistry.shared setRevision:(NSInteger)1 forComponent:@"AstryxHeaderSlot"];
  [AstryxPlatformRegistry.shared setRevision:(NSInteger)1 forComponent:@"AstryxTabsHost"];
  [AstryxPlatformRegistry.shared setRevision:(NSInteger)1 forComponent:@"AstryxTabScreen"];
  [AstryxPlatformRegistry.shared setRevision:(NSInteger)1 forComponent:@"AstryxTabAccessory"];
  // Named contract features (platform/contracts/features.json).
  [AstryxPlatformRegistry.shared addFeature:@"pop-start" forContract:@"AstryxStackHost"];
  // A screen's own light/dark (`appearance`) and the tab bar following the selected stack's top screen (AstryxScreenAppearance).
  [AstryxPlatformRegistry.shared addFeature:@"screen-appearance" forContract:@"AstryxStackScreen"];
  [AstryxPlatformRegistry.shared addFeature:@"screen-appearance" forContract:@"AstryxTabsHost"];
  // The native search field takes the theme's colours (`headerSearchBarOptions` textColor/placeholderColor/tintColor/fieldColor).
  [AstryxPlatformRegistry.shared addFeature:@"search-field-colors" forContract:@"AstryxStackScreen"];
}

@end
