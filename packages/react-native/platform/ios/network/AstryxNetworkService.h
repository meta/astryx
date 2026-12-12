// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxNetworkService: AstryxNetwork's work behind its engine-neutral seam protocol,
// with no React Native dependency. React Native's Turbo Native Module (AstryxNetwork.mm) holds one and forwards to it;
// another engine links AstryxNetworkService.mm and calls it directly.
#import <Foundation/Foundation.h>
#import "AstryxNetworkModule.h"

NS_ASSUME_NONNULL_BEGIN

/**
 * The module's work, behind the engine-neutral seam (AstryxNetworkModule): the React Native module forwards each method
 * here, and another engine calls it directly. Any thread (the path monitor and its waiting answers run on the service's
 * own queue; network changes reach `eventSink` there). `namespaceProvider` answers the namespace of the runtime the calls
 * come from: each namespace has its own cookie jar, and a Preview project cannot use fetchUntrusted. `invalidate` stops
 * the monitor and answers every waiting request.
 */
@interface AstryxNetworkService : NSObject <AstryxNetworkModule>
- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;
+ (instancetype)new NS_UNAVAILABLE;
- (void)invalidate;
@end

NS_ASSUME_NONNULL_END
