// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxClientIdentityService: AstryxClientIdentity's work (hardware-backed keys, CSRs,
// certificates, host bindings) behind its engine-neutral seam protocol, with no React Native dependency. React Native's
// Turbo Native Module (AstryxClientIdentity.mm) holds one per runtime and forwards to it; another engine links
// AstryxClientIdentityService.mm and calls it directly.
#import <Foundation/Foundation.h>
#import "AstryxClientIdentityModule.h"

NS_ASSUME_NONNULL_BEGIN

/** The serial queue every identity call runs on (an engine's module method queue). */
FOUNDATION_EXPORT dispatch_queue_t AstryxClientIdentityQueue(void);

/**
 * The module's work, behind the engine-neutral seam (AstryxClientIdentityModule). Call it on AstryxClientIdentityQueue().
 * `namespaceProvider` answers the namespace of the runtime the calls come from (never JavaScript's word).
 */
@interface AstryxClientIdentityService : NSObject <AstryxClientIdentityModule>
- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;
+ (instancetype)new NS_UNAVAILABLE;
@end

NS_ASSUME_NONNULL_END
