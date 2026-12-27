// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxVectorInfo: a constant-only TurboModule whose `version` is its contract revision (1, revision epoch 1): a
// binary of this package reads every VectorScene wire version this package's JavaScript writes
// (AstryxVectorSceneVersion, the highest), so AstryxVectorInfo.version() in src/vector/vectorInfo.ts answers that.
#import "AstryxVectorInfo.h"


const double AstryxVectorSceneVersion = 2;
static const double kModuleVersion = 1;

@implementation AstryxVectorInfoService

- (AstryxVectorInfoSeamConstants *)constants
{
  return [[AstryxVectorInfoSeamConstants alloc] initWithVersion:kModuleVersion];
}

@end
