// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxCapabilityGate: see the header. Pure dispatch over AstryxPlatformRegistry.capabilityPolicy; the decisions,
// the sheet and the remembered answers are the policy's (the Preview pod's AstryxPreviewPolicy).
#import "AstryxCapabilityGate.h"

#import "AstryxPlatformRegistry.h"

NSString *const AstryxCapabilityCamera = @"camera";
NSString *const AstryxCapabilityClipboardRead = @"clipboard-read";
NSString *const AstryxCapabilityClipboardWrite = @"clipboard-write";
NSString *const AstryxCapabilityClientIdentity = @"client-identity";
NSString *const AstryxCapabilitySignIn = @"sign-in";
NSString *const AstryxCapabilityNotAllowed = @"not-allowed";

static void AstryxCapabilityReport(id<AstryxCapabilityPolicy> policy, NSString *capability, NSString *ns, NSString *reason)
{
  if ([policy respondsToSelector:@selector(capabilityDenied:namespace:reason:)]) [policy capabilityDenied:capability namespace:ns reason:reason];
}

static void AstryxOnMain(void (^block)(void))
{
  if (NSThread.isMainThread) {
    block();
  } else {
    dispatch_async(dispatch_get_main_queue(), block);
  }
}

void AstryxCapabilityRequest(NSString *capability, NSString *ns, void (^done)(BOOL allowed))
{
  AstryxCapabilityRequestScoped(capability, ns, @"", @"", done);
}

void AstryxCapabilityRequestScoped(NSString *capability, NSString *ns, NSString *scope, NSString *detail, void (^done)(BOOL allowed))
{
  id<AstryxCapabilityPolicy> policy = AstryxPlatformRegistry.shared.capabilityPolicy;
  if (policy == nil || [ns isEqualToString:@"app"]) {
    AstryxOnMain(^{
      done(YES);
    });
    return;
  }
  // A namespace is never empty (AstryxStorageNamespace answers `app` or `preview-…`): an empty one fails closed.
  AstryxCapabilityDecision decision = ns.length == 0 ? AstryxCapabilityDecisionDeny : [policy decideCapability:capability namespace:ns];
  if (decision == AstryxCapabilityDecisionAllow) {
    AstryxOnMain(^{
      done(YES);
    });
    return;
  }
  if (decision == AstryxCapabilityDecisionDeny) {
    AstryxCapabilityReport(policy, capability, ns, @"blocked");
    AstryxOnMain(^{
      done(NO);
    });
    return;
  }
  AstryxOnMain(^{
    __block BOOL settled = NO;
    void (^answer)(BOOL) = ^(BOOL granted) {
      if (settled) return;
      settled = YES;
      if (!granted) AstryxCapabilityReport(policy, capability, ns, @"consent-refused");
      done(granted);
    };
    if (scope.length > 0 && [policy respondsToSelector:@selector(requestConsentForCapability:namespace:scope:detail:completion:)]) {
      [policy requestConsentForCapability:capability namespace:ns scope:scope detail:detail completion:answer];
    } else {
      [policy requestConsentForCapability:capability namespace:ns origin:@"" displayName:@"" completion:answer];
    }
  });
}

BOOL AstryxCapabilityAllowedWithoutAsking(NSString *capability, NSString *ns)
{
  id<AstryxCapabilityPolicy> policy = AstryxPlatformRegistry.shared.capabilityPolicy;
  if (policy == nil || [ns isEqualToString:@"app"]) return YES;
  if (ns.length == 0) return NO;
  return [policy decideCapability:capability namespace:ns] == AstryxCapabilityDecisionAllow;
}

BOOL AstryxCapabilityBlocked(NSString *capability, NSString *ns)
{
  id<AstryxCapabilityPolicy> policy = AstryxPlatformRegistry.shared.capabilityPolicy;
  if (policy == nil || [ns isEqualToString:@"app"]) return NO;
  if (ns.length > 0 && [policy decideCapability:capability namespace:ns] != AstryxCapabilityDecisionDeny) return NO;
  AstryxCapabilityReport(policy, capability, ns, @"blocked");
  return YES;
}

BOOL AstryxCapabilityGranted(NSString *capability, NSString *ns)
{
  id<AstryxCapabilityPolicy> policy = AstryxPlatformRegistry.shared.capabilityPolicy;
  if (policy == nil || [ns isEqualToString:@"app"]) return YES;
  if (ns.length == 0) return NO;
  if ([policy respondsToSelector:@selector(hasGrantedCapability:namespace:)]) return [policy hasGrantedCapability:capability namespace:ns];
  return [policy decideCapability:capability namespace:ns] == AstryxCapabilityDecisionAllow;
}
