// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxAccessibilitySettingsService: AstryxAccessibilitySettings's work behind its
// engine-neutral seam protocol, with no React Native dependency. React Native's Turbo Native Module
// (AstryxAccessibilitySettings.mm) holds one and forwards to it; another engine links
// AstryxAccessibilitySettingsService.mm and calls it directly.
#import <Foundation/Foundation.h>
#import "AstryxAccessibilitySettingsModule.h"

NS_ASSUME_NONNULL_BEGIN

/**
 * The module's work, behind the engine-neutral seam (AstryxAccessibilitySettingsModule): the React Native module
 * forwards here, and another engine calls it directly. `constants` reads from any thread and starts reporting changes;
 * changes reach `eventSink` on the main queue, once per change from what this runtime was last told. `invalidate` (any
 * thread) stops them.
 */
@interface AstryxAccessibilitySettingsService : NSObject <AstryxAccessibilitySettingsModule>
- (void)invalidate;
@end

/**
 * The launch seed. MAIN QUEUE ONLY (UIKit's accessibility getters are main-actor API and it owns the observer flag; the
 * fallback in getConstants hops to the main queue first). Idempotent: reads the settings into the process-wide record
 * and installs their change observers. Core runs it on the main queue's first turn (AstryxCoreRegistrations.mm), so the
 * first read of the constants from the JavaScript thread finds the record instead of waiting for the main thread. A read
 * before the seed ran seeds the same way, synchronously on the main queue.
 */
FOUNDATION_EXPORT void AstryxAccessibilitySettingsSeedRecord(void);

/** Whether the settings have been recorded (any thread): what a read of the constants answers from without a main-queue hop. */
FOUNDATION_EXPORT BOOL AstryxAccessibilitySettingsHasRecord(void);

NS_ASSUME_NONNULL_END
