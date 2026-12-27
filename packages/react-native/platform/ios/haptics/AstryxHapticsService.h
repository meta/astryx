// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxHapticsService: AstryxHaptics's work behind its engine-neutral seam protocol,
// with no React Native dependency. React Native's Turbo Native Module (AstryxHaptics.mm) holds one and forwards to it;
// another engine links AstryxHapticsService.mm and calls it directly.
#import <Foundation/Foundation.h>
#import "AstryxHapticsModule.h"

NS_ASSUME_NONNULL_BEGIN

/**
 * The module's work, behind the engine-neutral seam (AstryxHapticsModule): the React Native module forwards each method
 * here, and another engine calls it directly. Main thread (UIFeedbackGenerator is main-thread API).
 */
@interface AstryxHapticsService : NSObject <AstryxHapticsModule>
@end

NS_ASSUME_NONNULL_END
