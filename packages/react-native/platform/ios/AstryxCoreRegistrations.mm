// Copyright (c) Meta Platforms, Inc. and affiliates.

// What core seeds at launch: the process-wide records two modules' constants answer from — the safe area's window
// metrics and the accessibility settings — read on the main queue's first turn, before any JavaScript has run, so the
// first read from a JavaScript thread never waits for the main thread (never inside +load itself: UIKit is up by the
// first turn, and the records belong to the platform, not to a module instance — H10).
#import "AstryxPlatformRegistry.h"
#import "AstryxAccessibilitySettings.h"
#import "AstryxSafeArea.h"

@interface AstryxCoreRegistrations : NSObject
@end

@implementation AstryxCoreRegistrations

+ (void)load
{
  dispatch_async(dispatch_get_main_queue(), ^{
    AstryxAccessibilitySettingsSeedRecord();
    AstryxSafeAreaSeedRecord();
  });
}

@end
