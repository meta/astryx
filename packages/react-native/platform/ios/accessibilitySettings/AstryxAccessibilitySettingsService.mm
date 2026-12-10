// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxAccessibilitySettings (iOS): the system display settings native glass and system bars follow on their own, as
// one snapshot (src/specs/NativeAstryxAccessibilitySettings.ts lists each key's API), so Astryx-drawn chrome can follow
// them too.
//
// One process-wide record of the snapshot (`gSnapshot`) is kept current on the main queue — UIKit's accessibility
// getters are main-actor API — by observers of every setting's change notification (and of returning to the
// foreground, when no notification is promised for a change made meanwhile). getConstants answers it from any thread
// under a lock, without a main-queue hop. The record is SEEDED at launch (AstryxAccessibilitySettingsSeedRecord, run
// on the main queue's first turn by core's load-time registrations, as AstryxSafeArea's is): the settings are read and
// the observers installed before any JavaScript has run, so the first read from the JavaScript thread never waits for a
// main thread that is busy mounting. Only a read before the seed ran (a host created before the main queue's first
// turn) falls back to reading on the main queue once (outside the lock). Nothing runs at module creation (H10); the
// seed is the platform's, once per process, not the module's.
//
// Each module instance (a Preview project's runtime has its own) reports changes through `onSettingsChange`: it
// starts from the snapshot its constants carried, follows the record's internal change notification on the main queue,
// and emits only when the record differs from the last snapshot it reported, so a burst of notifications (Increase
// Contrast posts more than one) is one event and a change between the constants read and the first observation is not
// lost.
#import "AstryxAccessibilitySettingsService.h"
#import "AstryxEngineHooks.h"

#import <Accessibility/Accessibility.h>
#import <UIKit/UIKit.h>
#import <os/lock.h>

static const double kModuleVersion = 1;

/** Posted on the main queue after the process-wide record changed (object nil). */
static NSNotificationName const AstryxAccessibilitySettingsRecordDidChange = @"AstryxAccessibilitySettingsRecordDidChange";

static os_unfair_lock gLock = OS_UNFAIR_LOCK_INIT;
static NSDictionary<NSString *, NSNumber *> *gSnapshot; // guarded by gLock; nil until the first read
static BOOL gObserving;                                  // main queue only

/** Show Borders (iOS 26.1+), or the Button Shapes setting it replaced on older systems. */
static BOOL AstryxShowBordersEnabled(void)
{
  // Compiled only with an SDK that declares it (26.1+), and called only on a system that has it.
#if defined(__IPHONE_26_1) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_26_1
  if (@available(iOS 26.1, *)) {
    return AXShowBordersEnabled();
  }
#endif
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
  return UIAccessibilityButtonShapesEnabled();
#pragma clang diagnostic pop
}

/** Reduce Bright Effects (iOS 26.4+); false before. */
static BOOL AstryxReduceBrightEffectsEnabled(void)
{
  // Compiled only with an SDK that declares it (26.4+), and called only on a system that has it.
#if defined(__IPHONE_26_4) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_26_4
  if (@available(iOS 26.4, *)) {
    return AXReduceHighlightingEffectsEnabled();
  }
#endif
  return NO;
}

/** The settings now. Main queue. */
static NSDictionary<NSString *, NSNumber *> *AstryxAccessibilityRead(void)
{
  return @{
    @"isReduceTransparency" : @(UIAccessibilityIsReduceTransparencyEnabled()),
    @"isIncreaseContrast" : @(UIAccessibilityDarkerSystemColorsEnabled()),
    @"isReduceMotion" : @(UIAccessibilityIsReduceMotionEnabled()),
    @"prefersCrossFadeTransitions" : @(UIAccessibilityPrefersCrossFadeTransitions()),
    @"isBoldText" : @(UIAccessibilityIsBoldTextEnabled()),
    @"isReduceBrightEffects" : @(AstryxReduceBrightEffectsEnabled()),
    @"isShowBorders" : @(AstryxShowBordersEnabled()),
  };
}

static NSDictionary<NSString *, NSNumber *> *_Nullable AstryxAccessibilityLoad(void)
{
  os_unfair_lock_lock(&gLock);
  NSDictionary<NSString *, NSNumber *> *snapshot = gSnapshot;
  os_unfair_lock_unlock(&gLock);
  return snapshot;
}

/** Main queue: re-reads the settings into the record; posts the internal notification when they changed. */
static void AstryxAccessibilityRefresh(void)
{
  NSDictionary<NSString *, NSNumber *> *now = AstryxAccessibilityRead();
  os_unfair_lock_lock(&gLock);
  BOOL changed = gSnapshot != nil && ![gSnapshot isEqualToDictionary:now];
  gSnapshot = now;
  os_unfair_lock_unlock(&gLock);
  if (changed) [NSNotificationCenter.defaultCenter postNotificationName:AstryxAccessibilitySettingsRecordDidChange object:nil];
}

/** Every notification that can change a key of the snapshot. */
static NSArray<NSNotificationName> *AstryxAccessibilityNotifications(void)
{
  NSMutableArray<NSNotificationName> *names = [NSMutableArray arrayWithArray:@[
    UIAccessibilityReduceTransparencyStatusDidChangeNotification,
    UIAccessibilityDarkerSystemColorsStatusDidChangeNotification,
    UIAccessibilityReduceMotionStatusDidChangeNotification,
    UIAccessibilityPrefersCrossFadeTransitionsStatusDidChangeNotification,
    UIAccessibilityBoldTextStatusDidChangeNotification,
    UIApplicationDidBecomeActiveNotification,
  ]];
  BOOL hasShowBorders = NO;
#if defined(__IPHONE_26_1) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_26_1
  if (@available(iOS 26.1, *)) {
    [names addObject:AXShowBordersEnabledStatusDidChangeNotification];
    hasShowBorders = YES;
  }
#endif
  if (!hasShowBorders) {
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
    [names addObject:UIAccessibilityButtonShapesEnabledStatusDidChangeNotification];
#pragma clang diagnostic pop
  }
#if defined(__IPHONE_26_4) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_26_4
  if (@available(iOS 26.4, *)) {
    [names addObject:AXReduceHighlightingEffectsEnabledDidChangeNotification];
  }
#endif
  return names;
}

/** Main queue: keeps the record current (once per process), and records the settings now. */
static void AstryxAccessibilityObserve(void)
{
  if (!gObserving) {
    gObserving = YES;
    for (NSNotificationName name in AstryxAccessibilityNotifications()) {
      [NSNotificationCenter.defaultCenter addObserverForName:name object:nil queue:NSOperationQueue.mainQueue usingBlock:^(NSNotification *note) {
        AstryxAccessibilityRefresh();
      }];
    }
  }
  AstryxAccessibilityRefresh();
}

void AstryxAccessibilitySettingsSeedRecord(void)
{
  AstryxAccessibilityObserve();
}

BOOL AstryxAccessibilitySettingsHasRecord(void)
{
  return AstryxAccessibilityLoad() != nil;
}

/** The record; the fallback for a read before the launch seed ran reads on the main queue once (outside the lock). */
static NSDictionary<NSString *, NSNumber *> *AstryxAccessibilitySnapshot(void)
{
  NSDictionary<NSString *, NSNumber *> *snapshot = AstryxAccessibilityLoad();
  if (snapshot == nil) {
    AstryxRunOnMainQueueSync(^{
      AstryxAccessibilitySettingsSeedRecord();
    });
    snapshot = AstryxAccessibilityLoad();
  }
  return snapshot ?: @{};
}

static AstryxAccessibilitySettingsSeamSnapshot *AstryxAccessibilityTypedSnapshot(NSDictionary<NSString *, NSNumber *> *snapshot)
{
  return [[AstryxAccessibilitySettingsSeamSnapshot alloc] initWithIsReduceTransparency:snapshot[@"isReduceTransparency"].boolValue
                                                                    isIncreaseContrast:snapshot[@"isIncreaseContrast"].boolValue
                                                                        isReduceMotion:snapshot[@"isReduceMotion"].boolValue
                                                           prefersCrossFadeTransitions:snapshot[@"prefersCrossFadeTransitions"].boolValue
                                                                            isBoldText:snapshot[@"isBoldText"].boolValue
                                                                 isReduceBrightEffects:snapshot[@"isReduceBrightEffects"].boolValue
                                                                         isShowBorders:snapshot[@"isShowBorders"].boolValue];
}

@implementation AstryxAccessibilitySettingsService {
  // Main queue only.
  NSDictionary<NSString *, NSNumber *> *_reported;
  id<NSObject> _observer;
  BOOL _invalidated;
}

@synthesize eventSink = _eventSink;

/** Main queue: start reporting changes from `snapshot` (what this runtime was last told), once per instance. */
- (void)reportFrom:(NSDictionary<NSString *, NSNumber *> *)snapshot
{
  if (_invalidated || _observer != nil) return;
  _reported = snapshot;
  __weak AstryxAccessibilitySettingsService *weakSelf = self;
  _observer = [NSNotificationCenter.defaultCenter addObserverForName:AstryxAccessibilitySettingsRecordDidChange
                                                              object:nil
                                                               queue:NSOperationQueue.mainQueue
                                                          usingBlock:^(NSNotification *note) {
                                                            [weakSelf recordMayHaveChanged];
                                                          }];
  AstryxAccessibilityObserve();
  [self recordMayHaveChanged];
}

/** Main queue. */
- (void)recordMayHaveChanged
{
  if (_invalidated) return;
  NSDictionary<NSString *, NSNumber *> *now = AstryxAccessibilityLoad();
  if (now == nil || [now isEqualToDictionary:_reported]) return;
  _reported = now;
  [self.eventSink onSettingsChange:now[@"isReduceTransparency"].boolValue
                isIncreaseContrast:now[@"isIncreaseContrast"].boolValue
                    isReduceMotion:now[@"isReduceMotion"].boolValue
       prefersCrossFadeTransitions:now[@"prefersCrossFadeTransitions"].boolValue
                        isBoldText:now[@"isBoldText"].boolValue
             isReduceBrightEffects:now[@"isReduceBrightEffects"].boolValue
                     isShowBorders:now[@"isShowBorders"].boolValue];
}

- (AstryxAccessibilitySettingsSeamConstants *)constants
{
  NSDictionary<NSString *, NSNumber *> *snapshot = AstryxAccessibilitySnapshot();
  dispatch_async(dispatch_get_main_queue(), ^{
    [self reportFrom:snapshot];
  });
  return [[AstryxAccessibilitySettingsSeamConstants alloc] initWithVersion:kModuleVersion initialSettings:AstryxAccessibilityTypedSnapshot(snapshot)];
}

- (void)getSettings:(AstryxAccessibilitySettingsSeamRequest *)request
            resolve:(void (^)(AstryxAccessibilitySettingsSeamResult *value))resolve
             reject:(AstryxSeamReject)reject
{
  dispatch_async(dispatch_get_main_queue(), ^{
    AstryxAccessibilityObserve();
    NSDictionary<NSString *, NSNumber *> *now = AstryxAccessibilityLoad() ?: @{};
    NSString *status = @"ok";
    NSString *reason = @"";
    NSString *message = @"";
    if (self->_invalidated) {
      status = @"error";
      reason = @"unavailable";
      message = @"The module was invalidated";
    } else {
      // This answer becomes the runtime's last-reported snapshot when reporting starts here: later changes emit against it.
      [self reportFrom:now];
    }
    resolve([[AstryxAccessibilitySettingsSeamResult alloc] initWithStatus:status
                                                                   reason:reason
                                                                  message:message
                                                     isReduceTransparency:now[@"isReduceTransparency"].boolValue
                                                       isIncreaseContrast:now[@"isIncreaseContrast"].boolValue
                                                           isReduceMotion:now[@"isReduceMotion"].boolValue
                                              prefersCrossFadeTransitions:now[@"prefersCrossFadeTransitions"].boolValue
                                                               isBoldText:now[@"isBoldText"].boolValue
                                                    isReduceBrightEffects:now[@"isReduceBrightEffects"].boolValue
                                                            isShowBorders:now[@"isShowBorders"].boolValue]);
  });
}

- (void)invalidate
{
  dispatch_async(dispatch_get_main_queue(), ^{
    self->_invalidated = YES;
    if (self->_observer != nil) [NSNotificationCenter.defaultCenter removeObserver:self->_observer];
    self->_observer = nil;
  });
}

@end
