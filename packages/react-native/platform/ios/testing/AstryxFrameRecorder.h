// Copyright (c) Meta Platforms, Inc. and affiliates.

// Test-only. The frame recorder TurboModule the behaviour contract cases drive (Debug builds only: no class in Release).
// See AstryxFrameRecorder.mm.
#import <Foundation/Foundation.h>

#if DEBUG

NS_ASSUME_NONNULL_BEGIN

@interface AstryxFrameRecorder : NSObject
@end

NS_ASSUME_NONNULL_END

#endif // DEBUG
