// Copyright (c) Meta Platforms, Inc. and affiliates.

// The navigation chrome's launch warm-up (iOS). See AstryxNavigationWarmUp.mm.
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/** The native chrome a launch's first screens used (recorded for the next launch). */
typedef NS_OPTIONS(NSUInteger, AstryxNavigationLaunchChrome) {
  AstryxNavigationLaunchChromeTabs = 1 << 0,
  AstryxNavigationLaunchChromeStack = 1 << 1,
  AstryxNavigationLaunchChromeSearch = 1 << 2,
  AstryxNavigationLaunchChromeLargeTitle = 1 << 3,
};

/** The launch record's flags (low byte) and stack-host count (next byte), as stored. Pure: tested. */
FOUNDATION_EXPORT NSUInteger AstryxNavigationLaunchRecordEncode(AstryxNavigationLaunchChrome chrome, NSUInteger stacks);
FOUNDATION_EXPORT AstryxNavigationLaunchChrome AstryxNavigationLaunchRecordChrome(NSUInteger record);
FOUNDATION_EXPORT NSUInteger AstryxNavigationLaunchRecordStacks(NSUInteger record);

/**
 * A host or screen of this launch uses `chrome` (main thread). Counted only during the launch window the shell's
 * warm-up opened (a few seconds after the scene connects); otherwise nothing.
 */
FOUNDATION_EXPORT void AstryxNavigationLaunchNote(AstryxNavigationLaunchChrome chrome);

/**
 * Runs every warm-up step now for a launch that uses `chrome` with `stacks` stack hosts (main thread): pools what the
 * first hosts take (navigation controllers, a search controller) and rehearses the bar's first layout off screen. The
 * launch path runs the same steps one main-queue block at a time, from the root's first content on (see
 * AstryxNavigationWarmUp.mm), and stops when the first host starts; tests call this.
 */
FOUNDATION_EXPORT void AstryxNavigationWarmUpRun(AstryxNavigationLaunchChrome chrome, NSUInteger stacks);

/**
 * Runs `steps` on the main thread, one per main run loop idle pass (kCFRunLoopBeforeWaiting, ahead of React Native's
 * own observers there), never synchronously: main-queue work queued meanwhile always goes first. Ends after the last
 * step, or when `stop` (checked before each step, may be nil) returns YES. The launch warm-up runs its steps this way;
 * tests call it.
 */
FOUNDATION_EXPORT void AstryxNavigationWarmUpRunOnIdlePasses(NSArray<dispatch_block_t> *steps, BOOL (^_Nullable stop)(void));

/** The pooled search controller (no results controller, no delegates, its text field built), taken once; else nil. */
FOUNDATION_EXPORT UISearchController *_Nullable AstryxNavigationTakeWarmSearchController(void);

/** Drops whatever the warm-up pooled and not taken (tests; a memory warning). */
FOUNDATION_EXPORT void AstryxNavigationWarmUpDrain(void);

/** Defined by the stack host (its controller class is its own): pool up to `count` controllers / drop them. */
FOUNDATION_EXPORT void AstryxStackHostWarmControllers(NSUInteger count);
FOUNDATION_EXPORT void AstryxStackHostDrainWarmControllers(void);

/**
 * The shell's entry point (AstryxSceneDelegate reaches it by name, so an app without the navigation capability links
 * nothing): once per process, after React Native started in the window. `record` is the previous launch's record (0:
 * none), which the shell keeps; `save` is called once, a few seconds later, with this launch's record (0: drop it).
 */
@interface AstryxNavigationWarmUp : NSObject
+ (void)scheduleLaunchWarmUpWithRecord:(NSUInteger)record save:(void (^)(NSUInteger record))save;
@end

NS_ASSUME_NONNULL_END
