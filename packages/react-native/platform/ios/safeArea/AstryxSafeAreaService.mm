// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxSafeArea (iOS): the key window's safe-area insets and frame (`initialWindowMetrics`), so a SafeAreaProvider's
// first render already has real numbers — no zero-inset first frame that jumps when its first onInsetsChange arrives.
// Absent when there is no key window yet.
//
// The answer is LIVE, not a launch-time snapshot: a provider mounted after a rotation, in a sheet or in a namespaced runtime
// must start from today's numbers. One process-wide record (`gMetrics`) is kept current on the main queue — by every
// AstryxSafeAreaProviderView when it measures (AstryxSafeAreaRecordWindow), and by this module on key-window,
// orientation and activation changes — and getConstants returns it from any thread under a lock, without a main-queue
// hop.
//
// The record is SEEDED at launch (AstryxSafeAreaSeedRecord, run on the main queue's first turn by core's load-time
// registrations): the observers are installed then, and the window that becomes key — at launch, before any JavaScript
// has run — is recorded the moment UIKit says so, so the first read from the JavaScript thread finds the record and never
// waits for a main thread that is busy mounting. Only a read before any window became key falls back to today's path: it
// reads the key window on the main queue (outside the lock). Nothing runs at module creation (H10); the seed is the
// platform's, once per process, not the module's.
#import "AstryxSafeArea.h"
#import "AstryxEngineHooks.h"

#import <os/lock.h>

static const double kModuleVersion = 1;

static os_unfair_lock gLock = OS_UNFAIR_LOCK_INIT;
static NSDictionary *gMetrics; // `{insets, frame}` or nil; guarded by gLock
static BOOL gObserving;        // main queue only

static NSDictionary *_Nullable AstryxSafeAreaMetricsOf(UIWindow *_Nullable window)
{
  if (window == nil) return nil;
  UIEdgeInsets insets = window.safeAreaInsets;
  CGRect frame = window.frame;
  return @{
    @"insets" : @{@"top" : @(insets.top), @"right" : @(insets.right), @"bottom" : @(insets.bottom), @"left" : @(insets.left)},
    @"frame" : @{@"x" : @(frame.origin.x), @"y" : @(frame.origin.y), @"width" : @(frame.size.width), @"height" : @(frame.size.height)},
  };
}

static void AstryxSafeAreaStore(NSDictionary *_Nullable metrics)
{
  if (metrics == nil) return;
  os_unfair_lock_lock(&gLock);
  gMetrics = metrics;
  os_unfair_lock_unlock(&gLock);
}

static NSDictionary *_Nullable AstryxSafeAreaLoad(void)
{
  os_unfair_lock_lock(&gLock);
  NSDictionary *metrics = gMetrics;
  os_unfair_lock_unlock(&gLock);
  return metrics;
}

BOOL AstryxSafeAreaHasRecord(void)
{
  return AstryxSafeAreaLoad() != nil;
}

static UIEdgeInsets gRecordedInsets; // main queue only: what was last recorded, so an unchanged layout allocates nothing
static CGRect gRecordedFrame;

/** Main queue: records `window` (non-nil) as the window — the callers decide that it is the one to record. */
static void AstryxSafeAreaRecord(UIWindow *window)
{
  UIEdgeInsets insets = window.safeAreaInsets;
  CGRect frame = window.frame;
  if (UIEdgeInsetsEqualToEdgeInsets(insets, gRecordedInsets) && CGRectEqualToRect(frame, gRecordedFrame) && AstryxSafeAreaLoad() != nil) return;
  gRecordedInsets = insets;
  gRecordedFrame = frame;
  AstryxSafeAreaStore(AstryxSafeAreaMetricsOf(window));
}

void AstryxSafeAreaRecordWindow(UIWindow *_Nullable window)
{
  // Only the key window's numbers describe "the window" (a provider in a secondary window records nothing).
  if (window == nil || !window.isKeyWindow) return;
  AstryxSafeAreaRecord(window);
}

/** Re-reads the key window after UIKit has laid it out for the change (main queue), through the one recording path. */
static void AstryxSafeAreaRefreshSoon(void)
{
  dispatch_async(dispatch_get_main_queue(), ^{
    AstryxSafeAreaRecordWindow(AstryxHostKeyWindow());
  });
}

/** Main queue: keep the record current when no provider is measuring (once per process). */
static void AstryxSafeAreaObserve(void)
{
  if (gObserving) return;
  gObserving = YES;
  NSNotificationCenter *center = NSNotificationCenter.defaultCenter;
  // The window that just became key is recorded at once — it is key by definition, and at launch this runs inside
  // makeKeyAndVisible, before the JavaScript bundle has loaded — and again once UIKit has laid it out for the change.
  [center addObserverForName:UIWindowDidBecomeKeyNotification object:nil queue:NSOperationQueue.mainQueue usingBlock:^(NSNotification *note) {
    if ([note.object isKindOfClass:UIWindow.class]) AstryxSafeAreaRecord((UIWindow *)note.object);
    AstryxSafeAreaRefreshSoon();
  }];
  for (NSNotificationName name in @[ UIDeviceOrientationDidChangeNotification, UIApplicationDidBecomeActiveNotification ]) {
    [center addObserverForName:name object:nil queue:NSOperationQueue.mainQueue usingBlock:^(NSNotification *note) {
      AstryxSafeAreaRefreshSoon();
    }];
  }
}

void AstryxSafeAreaSeedRecord(void)
{
  AstryxSafeAreaObserve();
  AstryxSafeAreaRecordWindow(AstryxHostKeyWindow());
}

@implementation AstryxSafeAreaService

- (AstryxSafeAreaSeamConstants *)constants
{
  NSDictionary *metrics = AstryxSafeAreaLoad();
  if (metrics == nil) {
    // Nothing recorded yet: no window has become key since the launch seed (or the seed has not run: a host created
    // before the main queue's first turn). The fallback reads the key window on the main queue — never while holding
    // the lock — and starts observing; the common path never comes here.
    AstryxRunOnMainQueueSync(^{
      AstryxSafeAreaSeedRecord();
    });
    metrics = AstryxSafeAreaLoad();
  }
  AstryxSafeAreaSeamConstantsInitialWindowMetrics *initial = nil;
  if (metrics != nil) {
    NSDictionary *insets = metrics[@"insets"];
    NSDictionary *frame = metrics[@"frame"];
    initial = [[AstryxSafeAreaSeamConstantsInitialWindowMetrics alloc]
        initWithInsets:[[AstryxSafeAreaSeamModuleInsets alloc] initWithTop:[insets[@"top"] doubleValue] right:[insets[@"right"] doubleValue] bottom:[insets[@"bottom"] doubleValue] left:[insets[@"left"] doubleValue]]
                 frame:[[AstryxSafeAreaSeamModuleFrame alloc] initWithX:[frame[@"x"] doubleValue] y:[frame[@"y"] doubleValue] width:[frame[@"width"] doubleValue] height:[frame[@"height"] doubleValue]]];
  }
  return [[AstryxSafeAreaSeamConstants alloc] initWithVersion:kModuleVersion initialWindowMetrics:initial];
}

@end
