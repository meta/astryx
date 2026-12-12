// Copyright (c) Meta Platforms, Inc. and affiliates.

// The display-link frame-rate policy (AstryxDisplayLinkPolicy.h): the rates per phase and power state as a pure
// function, the application to a link, and the one Low Power Mode observer that re-applies the policy to every live
// link. The registry holds links weakly (an invalidated, released link falls out), keyed to the phase last applied;
// it names no host's data (a refresh rate is the display's), so it is one per process (H1: scripts/host-state.json).
#import "AstryxDisplayLinkPolicy.h"

#import <UIKit/UIKit.h>

// Hz. ProMotion iPhones run 10–120; 80 is the floor an interaction or settle is allowed to fall to (the system picks
// within the range), 60 is the cap Low Power Mode and the idle phase take.
static const float kAstryxDisplayLinkHighMinimum = 80;
static const float kAstryxDisplayLinkHighMaximum = 120;
static const float kAstryxDisplayLinkIdleMinimum = 30;
static const float kAstryxDisplayLinkLowPowerCap = 60;

AstryxDisplayLinkRates AstryxDisplayLinkRatesForPhase(AstryxDisplayLinkPhase phase, BOOL lowPowerMode)
{
  AstryxDisplayLinkRates rates;
  switch (phase) {
    case AstryxDisplayLinkPhaseInteracting:
    case AstryxDisplayLinkPhaseAnimating:
      rates = (AstryxDisplayLinkRates){.minimum = kAstryxDisplayLinkHighMinimum, .maximum = kAstryxDisplayLinkHighMaximum, .preferred = kAstryxDisplayLinkHighMaximum};
      break;
    case AstryxDisplayLinkPhaseIdle:
    default:
      rates = (AstryxDisplayLinkRates){.minimum = kAstryxDisplayLinkIdleMinimum, .maximum = kAstryxDisplayLinkLowPowerCap, .preferred = kAstryxDisplayLinkLowPowerCap};
      break;
  }
  if (lowPowerMode) {
    rates.maximum = MIN(rates.maximum, kAstryxDisplayLinkLowPowerCap);
    rates.preferred = MIN(rates.preferred, kAstryxDisplayLinkLowPowerCap);
    rates.minimum = MIN(rates.minimum, rates.maximum);
  }
  return rates;
}

/// The live links under the policy (weak keys: an owner's `invalidate` + release drops the entry) and the phase each
/// was last given. Main thread only, like CADisplayLink's own use here.
static NSMapTable<CADisplayLink *, NSNumber *> *AstryxDisplayLinkRegistry(void)
{
  static NSMapTable<CADisplayLink *, NSNumber *> *sLiveLinks;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    sLiveLinks = [NSMapTable weakToStrongObjectsMapTable];
  });
  return sLiveLinks;
}

static void AstryxDisplayLinkSetRates(CADisplayLink *link, AstryxDisplayLinkRates rates)
{
  if (@available(iOS 15.0, *)) {
    link.preferredFrameRateRange = CAFrameRateRangeMake(rates.minimum, rates.maximum, rates.preferred);
  }
}

static void AstryxDisplayLinkInstallPowerObserver(void)
{
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    // Posted on an arbitrary queue: the links are main-thread objects.
    [NSNotificationCenter.defaultCenter addObserverForName:NSProcessInfoPowerStateDidChangeNotification object:nil queue:NSOperationQueue.mainQueue usingBlock:^(NSNotification *note) {
      AstryxDisplayLinkPolicyReapply(NSProcessInfo.processInfo.lowPowerModeEnabled);
    }];
  });
}

void AstryxDisplayLinkApplyPolicy(CADisplayLink *link, AstryxDisplayLinkPhase phase)
{
  NSCAssert(NSThread.isMainThread, @"AstryxDisplayLinkApplyPolicy: main thread only");
  if (link == nil) return;
  AstryxDisplayLinkInstallPowerObserver();
  [AstryxDisplayLinkRegistry() setObject:@(phase) forKey:link];
  AstryxDisplayLinkSetRates(link, AstryxDisplayLinkRatesForPhase(phase, NSProcessInfo.processInfo.lowPowerModeEnabled));
}

NSNumber *AstryxDisplayLinkPolicyPhase(CADisplayLink *link)
{
  return link == nil ? nil : [AstryxDisplayLinkRegistry() objectForKey:link];
}

void AstryxDisplayLinkPolicyReapply(BOOL lowPowerMode)
{
  NSMapTable<CADisplayLink *, NSNumber *> *registry = AstryxDisplayLinkRegistry();
  // Copy the live keys first: a weak table may drop entries while it is enumerated.
  NSArray<CADisplayLink *> *links = registry.keyEnumerator.allObjects;
  for (CADisplayLink *link in links) {
    NSNumber *phase = [registry objectForKey:link];
    if (phase == nil) continue;
    AstryxDisplayLinkSetRates(link, AstryxDisplayLinkRatesForPhase((AstryxDisplayLinkPhase)phase.integerValue, lowPowerMode));
  }
}
