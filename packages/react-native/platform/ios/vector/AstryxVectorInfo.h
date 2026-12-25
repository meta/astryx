// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The vector view's report (src/specs/NativeAstryxVectorInfo.ts): the VectorScene wire
// version AstryxVectorView reads in this binary.
#import <Foundation/Foundation.h>

#import "AstryxVectorInfoModule.h"
#import "AstryxVectorInfoService.h"

NS_ASSUME_NONNULL_BEGIN

/** The highest VectorScene wire version AstryxVectorView reads (history in src/specs/NativeAstryxVectorInfo.ts). */
FOUNDATION_EXPORT const double AstryxVectorSceneVersion;

@interface AstryxVectorInfo : NSObject
@end

NS_ASSUME_NONNULL_END
