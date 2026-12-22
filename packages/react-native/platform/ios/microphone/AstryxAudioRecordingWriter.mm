// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The audio recorder's file writer (AstryxAudioRecordingWriter.h).
#import "AstryxAudioRecordingWriter.h"

#import <math.h>
#import <os/lock.h>

double AstryxAudioRecorderUnitLevel(double db)
{
  if (!isfinite(db) || db <= -50) return 0;
  if (db >= 0) return 1;
  return (db + 50) / 50;
}

double AstryxAudioRecorderDecibels(double amplitude)
{
  if (!(amplitude > 0) || !isfinite(amplitude)) return -160;
  double db = 20 * log10(amplitude);
  return db < -160 ? -160 : db;
}

BOOL AstryxAudioRecorderIsNoSpace(NSError *_Nullable error)
{
  for (NSError *current = error; current != nil; current = current.userInfo[NSUnderlyingErrorKey]) {
    if ([current.domain isEqualToString:NSCocoaErrorDomain] && current.code == NSFileWriteOutOfSpaceError) return YES;
    if ([current.domain isEqualToString:NSPOSIXErrorDomain] && current.code == ENOSPC) return YES;
    // Core Audio's "disk full" (kAudioFileDoesNotAllowVariableFramesPerPacket is not it; 'dfu!' is the file layer's).
    if ([current.domain isEqualToString:NSOSStatusErrorDomain] && current.code == (NSInteger)'dfu!') return YES;
  }
  return NO;
}

@implementation AstryxAudioRecordingWriter {
  os_unfair_lock _lock;
  AVAudioFile *_Nullable _file;
  AVAudioFormat *_processingFormat;
  AVAudioConverter *_Nullable _converter;
  AVAudioFormat *_Nullable _converterInput;
  AVAudioFramePosition _framesWritten;
  double _sumSquares;
  double _peak;
  AVAudioFrameCount _levelFrames;
  BOOL _finished;
  NSError *_Nullable _failure;
}

- (nullable instancetype)initWithURL:(NSURL *)url sampleRate:(double)sampleRate channels:(NSUInteger)channels bitRate:(NSUInteger)bitRate error:(NSError **)error
{
  return [self initWithURL:url format:@"aac" sampleRate:sampleRate channels:channels bitRate:bitRate error:error];
}

- (nullable instancetype)initWithURL:(NSURL *)url format:(NSString *)format sampleRate:(double)sampleRate channels:(NSUInteger)channels bitRate:(NSUInteger)bitRate error:(NSError **)error
{
  if (self = [super init]) {
    _lock = OS_UNFAIR_LOCK_INIT;
    _url = url;
    if ([NSFileManager.defaultManager fileExistsAtPath:url.path]) {
      if (error != NULL) *error = [NSError errorWithDomain:NSCocoaErrorDomain code:NSFileWriteFileExistsError userInfo:@{NSFilePathErrorKey : url.path}];
      return nil;
    }
    // WAVE: 16-bit little-endian integer PCM (AVAudioFile picks the container from the `.wav` extension).
    NSDictionary *settings = [format isEqualToString:@"wav"] ? @{
      AVFormatIDKey : @(kAudioFormatLinearPCM),
      AVSampleRateKey : @(sampleRate),
      AVNumberOfChannelsKey : @(channels),
      AVLinearPCMBitDepthKey : @16,
      AVLinearPCMIsFloatKey : @NO,
      AVLinearPCMIsBigEndianKey : @NO,
      AVLinearPCMIsNonInterleaved : @NO,
    }
                                                             : @{
                                                               AVFormatIDKey : @(kAudioFormatMPEG4AAC),
                                                               AVSampleRateKey : @(sampleRate),
                                                               AVNumberOfChannelsKey : @(channels),
                                                               AVEncoderBitRateKey : @(bitRate),
                                                             };
    // The processing format: float PCM at the file's rate and channels, non-interleaved (what AVAudioFile takes).
    _file = [[AVAudioFile alloc] initForWriting:url settings:settings commonFormat:AVAudioPCMFormatFloat32 interleaved:NO error:error];
    if (_file == nil) return nil;
    _processingFormat = _file.processingFormat;
  }
  return self;
}

- (double)durationMs
{
  os_unfair_lock_lock(&_lock);
  double ms = _processingFormat.sampleRate > 0 ? (double)_framesWritten * 1000.0 / _processingFormat.sampleRate : 0;
  os_unfair_lock_unlock(&_lock);
  return ms;
}

- (nullable NSError *)failure
{
  os_unfair_lock_lock(&_lock);
  NSError *failure = _failure;
  os_unfair_lock_unlock(&_lock);
  return failure;
}

/** Adds `buffer`'s frames (any float format) to the level window. Under the lock. */
- (void)meter:(AVAudioPCMBuffer *)buffer
{
  float *const *channels = buffer.floatChannelData;
  if (channels == NULL) return;
  AVAudioFrameCount frames = buffer.frameLength;
  NSUInteger count = buffer.format.channelCount;
  BOOL interleaved = buffer.format.isInterleaved;
  NSUInteger stride = interleaved ? count : 1;
  NSUInteger planes = interleaved ? 1 : count;
  for (AVAudioFrameCount frame = 0; frame < frames; frame++) {
    // Each frame at its loudest channel (mono-mixed meters hide one silent side).
    double loudest = 0;
    for (NSUInteger plane = 0; plane < planes; plane++) {
      for (NSUInteger lane = 0; lane < (interleaved ? count : 1); lane++) {
        double value = fabs((double)channels[plane][frame * stride + lane]);
        if (value > loudest) loudest = value;
      }
    }
    _sumSquares += loudest * loudest;
    if (loudest > _peak) _peak = loudest;
  }
  _levelFrames += frames;
}

- (BOOL)appendBuffer:(AVAudioPCMBuffer *)buffer
{
  os_unfair_lock_lock(&_lock);
  if (_finished || _failure != nil || _file == nil) {
    BOOL alive = _failure == nil;
    os_unfair_lock_unlock(&_lock);
    return alive;
  }
  if (self.paused || buffer.frameLength == 0) {
    os_unfair_lock_unlock(&_lock);
    return YES;
  }
  [self meter:buffer];
  AVAudioPCMBuffer *output = buffer;
  NSError *error = nil;
  if (![buffer.format isEqual:_processingFormat]) {
    if (_converter == nil || ![_converterInput isEqual:buffer.format]) {
      // A new input format (the first buffer, or the input changed: a headset in or out).
      _converter = [[AVAudioConverter alloc] initFromFormat:buffer.format toFormat:_processingFormat];
      _converterInput = buffer.format;
    }
    if (_converter == nil) {
      _failure = [NSError errorWithDomain:NSOSStatusErrorDomain code:kAudioConverterErr_FormatNotSupported userInfo:@{NSLocalizedDescriptionKey : @"The input's format cannot be converted"}];
      os_unfair_lock_unlock(&_lock);
      return NO;
    }
    double ratio = _processingFormat.sampleRate / buffer.format.sampleRate;
    AVAudioFrameCount capacity = (AVAudioFrameCount)ceil((double)buffer.frameLength * ratio) + 64;
    output = [[AVAudioPCMBuffer alloc] initWithPCMFormat:_processingFormat frameCapacity:capacity];
    __block BOOL handed = NO;
    AVAudioConverterOutputStatus status = [_converter convertToBuffer:output
                                                                error:&error
                                                   withInputFromBlock:^AVAudioBuffer *_Nullable(AVAudioPacketCount count, AVAudioConverterInputStatus *outStatus) {
                                                     if (handed) {
                                                       *outStatus = AVAudioConverterInputStatus_NoDataNow;
                                                       return nil;
                                                     }
                                                     handed = YES;
                                                     *outStatus = AVAudioConverterInputStatus_HaveData;
                                                     return buffer;
                                                   }];
    if (status == AVAudioConverterOutputStatus_Error) {
      _failure = error ?: [NSError errorWithDomain:NSOSStatusErrorDomain code:-1 userInfo:nil];
      os_unfair_lock_unlock(&_lock);
      return NO;
    }
  }
  if (output.frameLength > 0) {
    if (![_file writeFromBuffer:output error:&error]) {
      _failure = error ?: [NSError errorWithDomain:NSOSStatusErrorDomain code:-1 userInfo:nil];
      os_unfair_lock_unlock(&_lock);
      return NO;
    }
    _framesWritten += output.frameLength;
  }
  os_unfair_lock_unlock(&_lock);
  return YES;
}

- (AstryxAudioRecorderLevels)takeLevels
{
  os_unfair_lock_lock(&_lock);
  AstryxAudioRecorderLevels levels;
  levels.fresh = _levelFrames > 0;
  levels.averageDb = _levelFrames > 0 ? AstryxAudioRecorderDecibels(sqrt(_sumSquares / (double)_levelFrames)) : -160;
  levels.peakDb = AstryxAudioRecorderDecibels(_peak);
  _sumSquares = 0;
  _peak = 0;
  _levelFrames = 0;
  os_unfair_lock_unlock(&_lock);
  return levels;
}

- (long long)finish
{
  os_unfair_lock_lock(&_lock);
  _finished = YES;
  // Releasing the AVAudioFile closes it (AAC's last packets and the MPEG-4 header are written then).
  if (_file != nil && [_file respondsToSelector:@selector(close)]) {
    if (@available(iOS 18.0, *)) [_file close];
  }
  _file = nil;
  _converter = nil;
  os_unfair_lock_unlock(&_lock);
  // The size through the URL's resource value (not a required-reason file-timestamp API).
  NSNumber *size = nil;
  [_url removeCachedResourceValueForKey:NSURLFileSizeKey];
  if (![_url getResourceValue:&size forKey:NSURLFileSizeKey error:nil] || size == nil) return -1;
  return size.longLongValue;
}

- (void)cancel
{
  [self finish];
  [NSFileManager.defaultManager removeItemAtURL:_url error:nil];
}

@end
