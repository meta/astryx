// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The audio recorder's file writer (the microphone capability;
// ios/microphone/AstryxAudioRecorder.mm drives it): PCM buffers in whatever format the input delivers, converted to the
// file's processing format and written as AAC in an MPEG-4 container (.m4a) or as 16-bit linear PCM in a WAVE file
// (.wav), with the levels the module reports and the recorded length. No length or size
// cap: it writes until finished, cancelled, or the disk refuses (the file is kept up to there).
//
// Thread-safety: `appendBuffer:` runs on the audio engine's tap thread; every other method on the module's queue. One
// lock guards the file, the converter, the counters and the level window.
#import <AVFoundation/AVFoundation.h>

NS_ASSUME_NONNULL_BEGIN

/** −50 dBFS…0 dBFS mapped to 0–1 (at or below −50 is 0), the meter scale both platforms report. */
FOUNDATION_EXPORT double AstryxAudioRecorderUnitLevel(double db);

/** dBFS of a linear amplitude (0 → −160). */
FOUNDATION_EXPORT double AstryxAudioRecorderDecibels(double amplitude);

/** The levels since the previous read. */
typedef struct {
  /** Average (RMS) power in dBFS. */
  double averageDb;
  /** Peak power in dBFS. */
  double peakDb;
  /** Whether any frame arrived since the previous read. */
  BOOL fresh;
} AstryxAudioRecorderLevels;

@interface AstryxAudioRecordingWriter : NSObject

/**
 * A writer for a new file at `url` (replacing nothing: nil and `error` when it exists or cannot be created): `format`
 * `aac` (AAC at `bitRate` bits per second) or `wav` (16-bit little-endian linear PCM; `bitRate` unused), at `sampleRate`
 * Hz and `channels` channels.
 */
- (nullable instancetype)initWithURL:(NSURL *)url format:(NSString *)format sampleRate:(double)sampleRate channels:(NSUInteger)channels bitRate:(NSUInteger)bitRate error:(NSError **)error NS_DESIGNATED_INITIALIZER;
/** As `initWithURL:format:…` with `aac`. */
- (nullable instancetype)initWithURL:(NSURL *)url sampleRate:(double)sampleRate channels:(NSUInteger)channels bitRate:(NSUInteger)bitRate error:(NSError **)error;
- (instancetype)init NS_UNAVAILABLE;

@property (nonatomic, readonly) NSURL *url;
/** Paused: appended buffers are dropped (the file's time stops). */
@property (atomic, getter=isPaused) BOOL paused;
/** Recorded time so far (frames written ÷ the file's sample rate), ms. */
@property (nonatomic, readonly) double durationMs;
/** The write error that stopped it (no more buffers are taken), or nil. */
@property (nonatomic, readonly, nullable) NSError *failure;

/** Converts and writes one buffer (dropped while paused, finished or failed); answers NO once a write failed. */
- (BOOL)appendBuffer:(AVAudioPCMBuffer *)buffer;

/** The levels since the previous call (and resets the window). */
- (AstryxAudioRecorderLevels)takeLevels;

/** Closes the file (no more buffers); its size in bytes, or -1 when it is not there. Idempotent. */
- (long long)finish;

/** Closes and deletes the file. Idempotent. */
- (void)cancel;

@end

/** Whether `error` (or an underlying one) says the disk is full. */
FOUNDATION_EXPORT BOOL AstryxAudioRecorderIsNoSpace(NSError *_Nullable error);

NS_ASSUME_NONNULL_END
