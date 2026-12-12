// Copyright (c) Meta Platforms, Inc. and affiliates.

// See AstryxOpenURLClaim.h.
#import "AstryxOpenURLClaim.h"

#import <os/log.h>

#import "AstryxPlatformRegistry.h"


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

