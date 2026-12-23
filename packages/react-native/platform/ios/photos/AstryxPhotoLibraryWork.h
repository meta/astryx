// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxPhotoLibraryWork: AstryxPhotoLibrary's work behind the engine-neutral
// AstryxPhotoLibraryModule
// (the person's photo library, read: access, pages, albums, asset info, export, change events). React Native's Turbo
// Native Module (AstryxPhotoLibrary.mm) holds one and forwards to it; another engine calls it directly and sets itself as
// the `eventSink`. See AstryxPhotoLibrary.mm.
#import <AstryxPlatform/AstryxPhotoLibraryModule.h>
#import <Foundation/Foundation.h>
#import <Photos/Photos.h>

NS_ASSUME_NONNULL_BEGIN

@interface AstryxPhotoLibraryWork : NSObject <AstryxPhotoLibraryModule, PHPhotoLibraryChangeObserver>
/**
 * `storageNamespace` answers the calling runtime's storage namespace (`app`, or a namespaced runtime's, which is refused),
 * read at each call: exports go to that runtime's AstryxFiles cache.
 */
- (instancetype)initWithStorageNamespace:(NSString * (^)(void))storageNamespace NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;
/** Teardown: the change observer goes; running exports are cancelled and answered `unavailable`. */
- (void)invalidate;
@end

NS_ASSUME_NONNULL_END
