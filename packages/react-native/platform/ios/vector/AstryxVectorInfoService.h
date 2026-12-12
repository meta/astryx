// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxVectorInfoService: AstryxVectorInfo's work behind its engine-neutral seam
// protocol, with no React Native dependency. React Native's Turbo Native Module (AstryxVectorInfo.mm) holds one and
// forwards to it; another engine links AstryxVectorInfoService.mm and calls it directly.
#import <Foundation/Foundation.h>
#import "AstryxVectorInfoModule.h"

NS_ASSUME_NONNULL_BEGIN

/**
 * The module's work, behind the engine-neutral seam (AstryxVectorInfoModule): the React Native module forwards here, and
 * another engine calls it directly. Any thread.
 */
@interface AstryxVectorInfoService : NSObject <AstryxVectorInfoModule>
@end

NS_ASSUME_NONNULL_END
