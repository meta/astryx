// Copyright (c) Meta Platforms, Inc. and affiliates.

// See AstryxAppDelegate.h.
#import "AstryxAppDelegate.h"

#import <React/RCTLinkingManager.h>

#import "AstryxOpenURLClaim.h"

@implementation AstryxAppDelegate

- (BOOL)application:(UIApplication *)application didFinishLaunchingWithOptions:(nullable NSDictionary<UIApplicationLaunchOptionsKey, id> *)launchOptions
{
  return YES;
}

- (BOOL)application:(UIApplication *)application openURL:(NSURL *)url options:(NSDictionary<UIApplicationOpenURLOptionsKey, id> *)options
{
  id source = options[UIApplicationOpenURLOptionsSourceApplicationKey];
  if (AstryxOpenURLClaimURL(url, [source isKindOfClass:[NSString class]] ? source : nil)) return YES;
  return [RCTLinkingManager application:application openURL:url options:options];
}

@end
