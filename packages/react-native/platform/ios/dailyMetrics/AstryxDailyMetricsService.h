// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxDailyMetricsService: AstryxDailyMetrics's work behind its engine-neutral seam
// protocol, with no React Native dependency. React Native's Turbo Native Module (AstryxDailyMetrics.mm) holds one and
// forwards to it; another engine links AstryxDailyMetricsService.mm and calls it directly.
#import <Foundation/Foundation.h>
#import "AstryxDailyMetricsModule.h"

NS_ASSUME_NONNULL_BEGIN

/**
 * The module's work, behind the engine-neutral seam (AstryxDailyMetricsModule): the React Native module forwards here,
 * and another engine calls it directly. Any thread (the kept payload is read on the platform's metrics queue).
 * `namespaceProvider` answers the namespace of the runtime the calls come from: only the app's own reads its metrics.
 */
@interface AstryxDailyMetricsService : NSObject <AstryxDailyMetricsModule>
- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;
+ (instancetype)new NS_UNAVAILABLE;
@end

NS_ASSUME_NONNULL_END
