// Copyright (c) Meta Platforms, Inc. and affiliates.

// See AstryxAppLifecycle.h.
#import "AstryxAppLifecycle.h"

#import "AstryxForeignShellHooks.h"

@implementation AstryxAppLifecycle

+ (void)applicationWillLaunch
{
  [AstryxForeignShellHooks install];
}

+ (BOOL)launchStepsInstalled
{
  return [AstryxForeignShellHooks isInstalled];
}

+ (NSString *)launchModule
{
  return [AstryxForeignShellHooks launchModule];
}

+ (NSString *)launchModuleOrDefault:(NSString *)defaultModule
{
  return [AstryxForeignShellHooks launchModule] ?: defaultModule;
}

+ (UIViewController *)rootViewController
{
  return [AstryxForeignShellHooks rootViewController];
}

@end
