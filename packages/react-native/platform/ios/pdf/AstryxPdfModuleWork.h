// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxPdfModuleWork: AstryxPdfModule's work behind the engine-neutral
// AstryxPdfModuleModule (a page of a PDF drawn into the runtime's AstryxFiles cache, cancellable). React Native's Turbo
// Native Module (AstryxPdfModule.mm) holds one and forwards to it; another engine calls it directly. See
// AstryxPdfModule.mm.
#import <AstryxPlatform/AstryxPdfModuleModule.h>
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

@interface AstryxPdfModuleWork : NSObject <AstryxPdfModuleModule>
/**
 * `storageNamespace` answers the calling runtime's storage namespace (`app`, or a namespaced runtime's), read at each
 * call. Calls arrive on AstryxFiles' queue (AstryxFilesCacheQueue()), in the order the runtime made them.
 */
- (instancetype)initWithStorageNamespace:(NSString * (^)(void))storageNamespace NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;
/** Teardown: every unanswered render is answered `unavailable`; queued ones never start. */
- (void)cancelAll;
@end

NS_ASSUME_NONNULL_END
