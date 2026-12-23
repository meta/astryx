// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxAudioWork: AstryxAudio's work behind the engine-neutral AstryxAudioModule
// (players, the shared audio session, Now Playing and remote commands, peak levels). React Native's Turbo Native Module
// (AstryxAudio.mm) holds one and forwards to it; another engine calls it directly. See AstryxAudio.mm.
#import <AstryxPlatform/AstryxAudioModule.h>
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

@interface AstryxAudioWork : NSObject <AstryxAudioModule>
/**
 * `storageNamespace` answers the calling runtime's storage namespace (`app`, or a namespaced runtime's), read at each call.
 * Calls arrive on the main queue; events leave from it through `eventSink`.
 */
- (instancetype)initWithStorageNamespace:(NSString * (^)(void))storageNamespace NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;
/** Teardown: this runtime's players, claims, level reads and staged bytes go; another runtime's are left alone. */
- (void)invalidate;
@end

NS_ASSUME_NONNULL_END
