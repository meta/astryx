// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxAudioRecorderWork: AstryxAudioRecorder's work behind the engine-neutral
// AstryxAudioRecorderModule (the microphone recorded to a file, levels, interruptions). React Native's Turbo Native
// Module (AstryxAudioRecorder.mm) holds one and forwards to it; another engine calls it directly. See
// AstryxAudioRecorder.mm.
#import <AstryxPlatform/AstryxAudioRecorderModule.h>
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

@interface AstryxAudioRecorderWork : NSObject <AstryxAudioRecorderModule>
/**
 * `storageNamespace` answers the calling runtime's storage namespace (`app`, or a namespaced runtime's), read at each call.
 */
- (instancetype)initWithStorageNamespace:(NSString * (^)(void))storageNamespace NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;
/** The serial queue every call must arrive on and every event leaves from. */
@property (nonatomic, readonly) dispatch_queue_t queue;
/** Teardown, on `queue`: the running recording is finished and its file kept; finished results are dropped. */
- (void)invalidate;
@end

NS_ASSUME_NONNULL_END
