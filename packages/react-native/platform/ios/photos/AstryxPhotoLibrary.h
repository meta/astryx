// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The photo library TurboModule (PhotoKit), forwarding to AstryxPhotoLibraryWork. See
// AstryxPhotoLibrary.mm.
#import <Foundation/Foundation.h>

#ifdef __cplusplus
#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <Photos/Photos.h>
#import <React/RCTInvalidating.h>
#import <AstryxPlatform/AstryxPhotoLibraryModule.h>

NS_ASSUME_NONNULL_BEGIN

// The generated base class carries the events' emitters (`emitOnLibraryChange:`, `emitOnExportProgress:`); the work is
// AstryxPhotoLibraryWork (the engine-neutral seam), whose events this module forwards to them.
@interface AstryxPhotoLibrary : NativeAstryxPhotoLibrarySpecBase <NativeAstryxPhotoLibrarySpec, RCTInvalidating, AstryxPhotoLibraryModuleEvents>
@end

NS_ASSUME_NONNULL_END
#endif
