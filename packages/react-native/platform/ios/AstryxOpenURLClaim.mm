// Copyright (c) Meta Platforms, Inc. and affiliates.

// See AstryxOpenURLClaim.h.
#import "AstryxOpenURLClaim.h"

#import <os/log.h>

#import "AstryxPlatformRegistry.h"

#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
NSString *const AstryxAuthClaimsOpenURLKey = @"AstryxAuthClaimsOpenURL";
#pragma clang diagnostic pop

BOOL AstryxOpenURLClaimURL(NSURL *url, NSString *_Nullable sourceApplication)
{
  AstryxOpenURLClaimer claimer = AstryxPlatformRegistry.shared.openURLClaimer;
  if (claimer == nil || url == nil) return NO;
  return claimer(url, sourceApplication);
}

NSSet<UIOpenURLContext *> *AstryxOpenURLUnclaimedContexts(NSSet<UIOpenURLContext *> *contexts)
{
  NSMutableSet<UIOpenURLContext *> *left = [NSMutableSet setWithCapacity:contexts.count];
  for (UIOpenURLContext *context in contexts) {
    if (!AstryxOpenURLClaimURL(context.URL, context.options.sourceApplication)) [left addObject:context];
  }
  return left;
}

// The deprecated Info.plist key: read once at load, so an app that still relies on it hears that its delegates must make
// the call. Nothing else happens here.
@interface AstryxOpenURLClaimDeprecatedKey : NSObject
@end

@implementation AstryxOpenURLClaimDeprecatedKey

+ (void)load
{
  id flag = [NSBundle.mainBundle objectForInfoDictionaryKey:@"AstryxAuthClaimsOpenURL"];
  if (![flag respondsToSelector:@selector(boolValue)] || ![flag boolValue]) return;
  os_log_fault(os_log_create("org.astryx.platform", "auth"),
               "Info.plist AstryxAuthClaimsOpenURL no longer installs anything: the sign-in callback is claimed only where the app's "
               "scene delegate hands on AstryxOpenURLUnclaimedContexts(contexts) and its app delegate calls AstryxOpenURLClaimURL first");
}

@end
