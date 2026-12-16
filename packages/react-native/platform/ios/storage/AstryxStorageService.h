// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxStorageService: AstryxStorage's work behind its engine-neutral seam protocol,
// with no React Native dependency. React Native's Turbo Native Module (AstryxStorage.mm) holds one and forwards to it;
// another engine links AstryxStorageService.mm and calls it directly.
#import <Foundation/Foundation.h>
#import "AstryxStorageModule.h"

NS_ASSUME_NONNULL_BEGIN

/**
 * The module's work, behind the engine-neutral seam (AstryxStorageModule): the React Native module forwards each method
 * here, and another engine calls it directly. Call it on AstryxStorageQueue() (one serial queue for every
 * runtime, so two runtimes never race on a file). `namespaceProvider` answers the namespace of the runtime the calls
 * come from (`app` for the app's own, `preview-<hash>` for a Preview project's).
 */
@interface AstryxStorageService : NSObject <AstryxStorageModule>
- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;
+ (instancetype)new NS_UNAVAILABLE;
@end

/**
 * The serial queue the work's calls arrive on (React Native's module methodQueue): one per process, so reads and
 * writes keep the order they were made in.
 */
FOUNDATION_EXPORT dispatch_queue_t AstryxStorageQueue(void);

NS_ASSUME_NONNULL_END
