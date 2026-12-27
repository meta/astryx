// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxWebSessionsService: AstryxWebSessions's work behind its engine-neutral seam
// protocol, with no React Native dependency. React Native's Turbo Native Module (AstryxWebSessions.mm) holds one and
// forwards to it; another engine links AstryxWebSessionsService.mm and calls it directly.
#import <Foundation/Foundation.h>
#import "AstryxWebSessionsModule.h"

NS_ASSUME_NONNULL_BEGIN

/**
 * The module's work, behind the engine-neutral seam (AstryxWebSessionsModule): the React Native module forwards each
 * method here, and another engine calls it directly. Any thread. `namespaceProvider` answers the namespace of the
 * runtime the calls come from: a session belongs to the runtime that created it.
 */
@interface AstryxWebSessionsService : NSObject <AstryxWebSessionsModule>
- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;
+ (instancetype)new NS_UNAVAILABLE;
@end

NS_ASSUME_NONNULL_END
