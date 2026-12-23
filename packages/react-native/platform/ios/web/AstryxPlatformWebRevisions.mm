// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. This pod's native components and their behaviour revisions (the latest number in each
// spec's version history), set in core's registry when the subspec loads, for AstryxPlatformInfo (W2, B2); and the
// capability's link with its view classes.
#import <AstryxPlatform/AstryxPlatformRegistry.h>
#import "AstryxWebViewInfo.h"

@interface AstryxPlatformWebRevisions : NSObject
@end

@implementation AstryxPlatformWebRevisions

+ (void)load
{
  // This capability is linked (its subspec is in the app's Podfile); its views register with React Native.
  NSMutableArray<Class> *views = [NSMutableArray array];
  for (NSString *name in @[@"AstryxWebView"]) {
    Class viewClass = NSClassFromString(name);
    if (viewClass != Nil) [views addObject:viewClass];
  }
  [AstryxPlatformRegistry.shared linkCapability:@"web" componentViewClasses:views];
  [AstryxPlatformRegistry.shared setRevision:(NSInteger)AstryxWebViewVersion forComponent:@"AstryxWebView"];
}

@end
