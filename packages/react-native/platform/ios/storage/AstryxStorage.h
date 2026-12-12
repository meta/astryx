// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The key-value storage TurboModule. See AstryxStorage.mm.
#import <Foundation/Foundation.h>

#import "AstryxStorageModule.h"
#import "AstryxStorageService.h"

NS_ASSUME_NONNULL_BEGIN

/** The serial queue every AstryxStorageService call runs on. */
FOUNDATION_EXPORT dispatch_queue_t AstryxStorageServiceQueue(void);

@interface AstryxStorage : NSObject
@end

NS_ASSUME_NONNULL_END
