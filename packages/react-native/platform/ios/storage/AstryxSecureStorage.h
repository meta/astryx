// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The secure storage TurboModule (Keychain). See AstryxSecureStorage.mm.
#import <Foundation/Foundation.h>

#import "AstryxSecureStorageModule.h"
#import "AstryxSecureStorageService.h"

NS_ASSUME_NONNULL_BEGIN

/** The serial queue every AstryxSecureStorageService call runs on. */
FOUNDATION_EXPORT dispatch_queue_t AstryxSecureStorageServiceQueue(void);

@interface AstryxSecureStorage : NSObject
@end

NS_ASSUME_NONNULL_END
