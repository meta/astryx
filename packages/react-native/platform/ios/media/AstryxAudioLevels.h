// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxAudio version 4's peak levels (reference: a native reference app's
// AudioLevels, AVAssetReader to 16-bit PCM, one peak per 1,024 samples). Foundation and AVFoundation only, so its rules
// run as a plain program (tests/AstryxAudioLevelsTests.mm, scripts/media-test-native-ios.sh).
//
// - The source is a local file (`file://`): AVAssetReader decodes its first audio track to interleaved 32-bit float
//   linear PCM, buffer by buffer; each frame is reduced to its loudest channel's |sample| (a mean cancels out-of-phase stereo) and every `perSamples` frames
//   give one level, the peak |sample| clamped to 0–1; the frames left at the end give one last level.
// - No size cap of any kind: nothing but the levels is kept (memory in proportion to the output), each decoded buffer
//   released before the next (an autorelease pool per buffer).
// - Chunks: with `chunkLevels` > 0, `chunk` gets the levels read so far every `chunkLevels` levels or every 0.25 s,
//   whichever comes first, with the fraction read (-1 when the duration is unknown); the result then carries only the
//   levels not yet sent. `cancel` stops the read at the next buffer: the result is `cancelled`.
// - Runs on the calling thread (AstryxAudio dispatches it to a utility queue: never the main thread).
// - Version 5: the source may instead be in-memory bytes (the slices `appendLevelsBytes` staged): an
//   AudioToolbox reads them through AudioFile callbacks and ExtAudioFile decodes to float PCM as it goes (memory stays
//   the input plus one buffer); a container AudioFile cannot open (a movie with a video track, …) is read by an
//   AVURLAsset on a private scheme whose resource loader serves byte ranges from the slices (a native reference app's
//   MemoryResourceLoader, MediaAsset.swift; AVFoundation keeps what it was served, so that path peaks near twice the
//   input). Nothing is ever written to a file; the container type comes from the MIME type when given, else from the
//   bytes' signature. The slices are held only as long as the reader.
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

/** A read's answer: `reason` empty on success, else `bad-source`, `no-audio`, `decode` or `cancelled`. */
@interface AstryxAudioLevelsResult : NSObject
@property (nonatomic, copy) NSString *reason;
@property (nonatomic, copy) NSString *message;
/** The levels not already delivered through `chunk` (all of them without chunks), each 0–1. */
@property (nonatomic, copy) NSArray<NSNumber *> *levels;
/** Every level the read produced (chunks included). */
@property (nonatomic) NSUInteger count;
/** The decoded sample rate in Hz (0 when no buffer was read). */
@property (nonatomic) double sampleRate;
@end

typedef void (^AstryxAudioLevelsChunk)(NSArray<NSNumber *> *levels, double fraction);

@interface AstryxAudioLevelsReader : NSObject
- (instancetype)initWithURL:(NSURL *)url perSamples:(NSUInteger)perSamples chunkLevels:(NSUInteger)chunkLevels;
/** Version 5: reads `slices` (the file's bytes in order) from memory; `contentType` a MIME type or '' to sniff. */
- (instancetype)initWithSlices:(NSArray<NSData *> *)slices
                   contentType:(NSString *)contentType
                    perSamples:(NSUInteger)perSamples
                   chunkLevels:(NSUInteger)chunkLevels NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;
/** Reads the whole source on the calling thread; `chunk` (may be nil) is called on it too. */
- (AstryxAudioLevelsResult *)readWithChunk:(nullable AstryxAudioLevelsChunk)chunk;
/** Stops the read at its next buffer (any thread). */
- (void)cancel;
@end

/**
 * The reduction alone (for the tests and the reader): feeds interleaved float frames of `channels` channels and appends
 * one level per `perSamples` frames to `levels`; `finish` appends the partial last window's level.
 */
/** The container's type identifier for AVFoundation: from `mimeType` when known, else the bytes' signature, else public.data. */
NSString *AstryxAudioLevelsTypeIdentifier(NSString *mimeType, NSData *head);

@interface AstryxAudioPeakReducer : NSObject
- (instancetype)initWithPerSamples:(NSUInteger)perSamples NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;
- (void)addFrames:(const float *)samples frameCount:(NSUInteger)frames channels:(NSUInteger)channels into:(NSMutableArray<NSNumber *> *)levels;
- (void)finishInto:(NSMutableArray<NSNumber *> *)levels;
@end

NS_ASSUME_NONNULL_END
