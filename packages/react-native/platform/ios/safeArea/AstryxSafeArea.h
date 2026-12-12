// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The safe-area TurboModule: constants only (`initialWindowMetrics`). See
// AstryxSafeArea.mm.
#import <Foundation/Foundation.h>
#import <UIKit/UIKit.h>

#import "AstryxSafeAreaModule.h"
#import "AstryxSafeAreaService.h"

NS_ASSUME_NONNULL_BEGIN

@interface AstryxSafeArea : NSObject
@end

/**
 * Records `window`'s safe-area insets and frame as the live window metrics the module answers with. Main queue only;
 * called by every AstryxSafeAreaProviderView when it measures, and by the module on window and orientation changes.
 */
void AstryxSafeAreaRecordWindow(UIWindow *_Nullable window);

/**
 * The launch seed. MAIN QUEUE ONLY (it owns the observer flag and the last-recorded numbers; an off-main caller would
 * race them — the fallback in getConstants hops to the main queue first). Idempotent: installs the window observers and
 * records the key window if there is one already; the window that becomes key later is recorded the moment it does.
 * Core runs it on the main queue's first turn (AstryxCoreRegistrations.mm), so the first read of the constants from the
 * JavaScript thread finds the record instead of waiting for the main thread. A read before any window became key seeds
 * the same way, synchronously on the main queue.
 */
void AstryxSafeAreaSeedRecord(void);

/** Whether a window has been recorded (any thread): what a read of the constants answers from without a main-queue hop. */
BOOL AstryxSafeAreaHasRecord(void);

NS_ASSUME_NONNULL_END
