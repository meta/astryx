// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxSecureStorageService: AstryxSecureStorage's work behind its engine-neutral seam
// protocol, with no React Native dependency. React Native's Turbo Native Module (AstryxSecureStorage.mm) holds one and
// forwards to it; another engine links AstryxSecureStorageService.mm and calls it directly.
#import <Foundation/Foundation.h>
#import "AstryxSecureStorageModule.h"

NS_ASSUME_NONNULL_BEGIN

/**
 * The module's work, behind the engine-neutral seam (AstryxSecureStorageModule): the React Native module forwards each
 * method here, and another engine calls it directly. Call it on AstryxSecureQueue() (a read that needs the
 * person's presence waits there). `namespaceProvider` answers the namespace of the runtime the calls come from; each
 * namespace has its own Keychain service.
 */
@interface AstryxSecureStorageService : NSObject <AstryxSecureStorageModule>
- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;
+ (instancetype)new NS_UNAVAILABLE;
@end

/**
 * The serial queue the work's calls arrive on (React Native's module methodQueue): one per process, so keychain
 * reads and writes keep the order they were made in.
 */
FOUNDATION_EXPORT dispatch_queue_t AstryxSecureQueue(void);

NS_ASSUME_NONNULL_END
