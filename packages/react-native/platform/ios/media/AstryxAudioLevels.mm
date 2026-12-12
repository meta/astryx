// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. See AstryxAudioLevels.h.
#import "AstryxAudioLevels.h"

#import <AVFoundation/AVFoundation.h>
#import <AudioToolbox/AudioToolbox.h>
#import <CoreMedia/CoreMedia.h>
#import <algorithm>
#import <atomic>
#import <cmath>
#import <vector>

@implementation AstryxAudioLevelsResult
@end

/** The private scheme the memory loader answers (never fetched: no network or file is involved). */
static NSString *const kAstryxLevelsMemoryScheme = @"astryx-levels-memory";
/** Bytes per resource-loader response: a large file is never copied at once. */
static const NSUInteger kAstryxLevelsRespondSlice = 1024 * 1024;
/**
 * Bytes one loading request is answered with at most (then it finishes, and AVFoundation asks again for the rest as it
 * reads): answering a to-the-end request whole would make AVFoundation hold a second copy of the file. A buffering
 * window, not a cap: any length is served across requests.
 */
static const long long kAstryxLevelsRequestWindow = 4 * 1024 * 1024;

NSString *AstryxAudioLevelsTypeIdentifier(NSString *mimeType, NSData *head)
{
  NSString *mime = [[mimeType ?: @"" componentsSeparatedByString:@";"].firstObject stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceCharacterSet].lowercaseString;
  static NSDictionary<NSString *, NSString *> *byMime;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    byMime = @{
      @"audio/mp4" : @"public.mpeg-4",
      @"video/mp4" : @"public.mpeg-4",
      @"audio/m4a" : @"com.apple.m4a-audio",
      @"audio/x-m4a" : @"com.apple.m4a-audio",
      @"audio/aac" : @"public.aac-audio",
      @"audio/aacp" : @"public.aac-audio",
      @"audio/mpeg" : @"public.mp3",
      @"audio/mp3" : @"public.mp3",
      @"audio/wav" : @"com.microsoft.waveform-audio",
      @"audio/x-wav" : @"com.microsoft.waveform-audio",
      @"audio/wave" : @"com.microsoft.waveform-audio",
      @"audio/vnd.wave" : @"com.microsoft.waveform-audio",
      @"audio/aiff" : @"public.aiff-audio",
      @"audio/x-aiff" : @"public.aiff-audio",
      @"audio/x-caf" : @"com.apple.coreaudio-format",
      @"audio/flac" : @"org.xiph.flac",
      @"audio/x-flac" : @"org.xiph.flac",
      @"audio/amr" : @"org.3gpp.adaptive-multi-rate-audio",
      @"audio/3gpp" : @"public.3gpp",
      @"video/quicktime" : @"com.apple.quicktime-movie",
    };
  });
  NSString *known = byMime[mime];
  if (known != nil) return known;
  const uint8_t *b = (const uint8_t *)head.bytes;
  NSUInteger n = head.length;
  auto at = [&](NSUInteger offset, const char *text) {
    NSUInteger length = strlen(text);
    return n >= offset + length && memcmp(b + offset, text, length) == 0;
  };
  if (at(4, "ftyp")) return at(8, "M4A ") ? @"com.apple.m4a-audio" : at(8, "qt  ") ? @"com.apple.quicktime-movie" : @"public.mpeg-4";
  if (at(0, "RIFF") && at(8, "WAVE")) return @"com.microsoft.waveform-audio";
  if (at(0, "FORM") && at(8, "AIFF")) return @"public.aiff-audio";
  if (at(0, "FORM") && at(8, "AIFC")) return @"public.aifc-audio";
  if (at(0, "caff")) return @"com.apple.coreaudio-format";
  if (at(0, "fLaC")) return @"org.xiph.flac";
  if (at(0, "#!AMR")) return @"org.3gpp.adaptive-multi-rate-audio";
  if (at(0, "ID3")) return @"public.mp3";
  if (n >= 2 && b[0] == 0xFF && (b[1] & 0xF6) == 0xF0) return @"public.aac-audio"; // ADTS (layer bits 00)
  if (n >= 2 && b[0] == 0xFF && (b[1] & 0xE0) == 0xE0) return @"public.mp3";       // an MPEG audio frame sync
  return @"public.data";
}

/**
 * Serves an asset's byte ranges from in-memory slices (as a native reference app's MemoryResourceLoader): content
 * information first, then each data request in slices of at most 1 MiB. Nothing touches a file.
 */
@interface AstryxAudioMemoryLoader : NSObject <AVAssetResourceLoaderDelegate>
- (instancetype)initWithSlices:(NSArray<NSData *> *)slices typeIdentifier:(NSString *)typeIdentifier;
@property (nonatomic, readonly) long long length;
@end

@implementation AstryxAudioMemoryLoader {
  NSArray<NSData *> *_slices;
  std::vector<long long> _starts;
  NSString *_type;
}

- (instancetype)initWithSlices:(NSArray<NSData *> *)slices typeIdentifier:(NSString *)typeIdentifier
{
  if (self = [super init]) {
    _slices = [slices copy];
    _type = [typeIdentifier copy];
    long long total = 0;
    for (NSData *slice in _slices) {
      _starts.push_back(total);
      total += (long long)slice.length;
    }
    _length = total;
  }
  return self;
}

/** Copies up to `count` bytes at `offset` into `buffer`; answers how many (0 at the end). */
- (UInt32)read:(void *)buffer at:(long long)offset count:(UInt32)count
{
  if (offset < 0 || offset >= _length || count == 0) return 0;
  auto it = std::upper_bound(_starts.begin(), _starts.end(), offset);
  size_t index = it == _starts.begin() ? 0 : (size_t)(it - _starts.begin() - 1);
  UInt32 written = 0;
  while (written < count && index < _slices.count) {
    NSData *slice = _slices[index];
    long long within = offset + written - _starts[index];
    if (within >= 0 && within < (long long)slice.length) {
      UInt32 take = (UInt32)MIN((unsigned long long)(count - written), (unsigned long long)slice.length - (unsigned long long)within);
      memcpy((uint8_t *)buffer + written, (const uint8_t *)slice.bytes + within, take);
      written += take;
    }
    index++;
  }
  return written;
}

/** Copies `[offset, offset + length)` out of the slices (length ≤ 1 MiB). */
- (NSData *)rangeAt:(long long)offset length:(NSUInteger)length
{
  NSMutableData *out = [NSMutableData dataWithCapacity:length];
  auto it = std::upper_bound(_starts.begin(), _starts.end(), offset);
  size_t index = it == _starts.begin() ? 0 : (size_t)(it - _starts.begin() - 1);
  while (out.length < length && index < _slices.count) {
    NSData *slice = _slices[index];
    long long within = offset + (long long)out.length - _starts[index];
    if (within >= 0 && within < (long long)slice.length) {
      NSUInteger take = MIN(length - out.length, slice.length - (NSUInteger)within);
      [out appendBytes:(const uint8_t *)slice.bytes + within length:take];
    }
    index++;
  }
  return out;
}

- (BOOL)resourceLoader:(AVAssetResourceLoader *)resourceLoader shouldWaitForLoadingOfRequestedResource:(AVAssetResourceLoadingRequest *)loadingRequest
{
  if (![loadingRequest.request.URL.scheme isEqualToString:kAstryxLevelsMemoryScheme]) return NO;
  AVAssetResourceLoadingContentInformationRequest *info = loadingRequest.contentInformationRequest;
  if (info != nil) {
    info.contentType = _type;
    info.contentLength = _length;
    info.byteRangeAccessSupported = YES;
  }
  AVAssetResourceLoadingDataRequest *request = loadingRequest.dataRequest;
  if (request != nil) {
    long long start = request.currentOffset != 0 ? request.currentOffset : request.requestedOffset;
    long long end = request.requestsAllDataToEndOfResource ? _length : MIN(_length, request.requestedOffset + (long long)request.requestedLength);
    end = MIN(end, MAX(0LL, start) + kAstryxLevelsRequestWindow);
    for (long long offset = MAX(0LL, start); offset < end; offset += (long long)kAstryxLevelsRespondSlice) {
      @autoreleasepool {
        [request respondWithData:[self rangeAt:offset length:(NSUInteger)MIN((long long)kAstryxLevelsRespondSlice, end - offset)]];
      }
    }
  }
  [loadingRequest finishLoading];
  return YES;
}

@end

@implementation AstryxAudioPeakReducer {
  NSUInteger _perSamples;
  NSUInteger _counted;
  float _peak;
}

- (instancetype)initWithPerSamples:(NSUInteger)perSamples
{
  if (self = [super init]) {
    _perSamples = MAX(perSamples, (NSUInteger)1);
  }
  return self;
}

- (void)addFrames:(const float *)samples frameCount:(NSUInteger)frames channels:(NSUInteger)channels into:(NSMutableArray<NSNumber *> *)levels
{
  if (channels == 0) return;
  for (NSUInteger frame = 0; frame < frames; frame++) {
    const float *at = samples + frame * channels;
    // The frame's loudest channel (never their mean: out-of-phase stereo would cancel to silence).
    float loudest = 0;
    for (NSUInteger channel = 0; channel < channels; channel++) {
      float magnitude = std::fabs(at[channel]);
      if (std::isfinite(magnitude) && magnitude > loudest) loudest = magnitude;
    }
    if (loudest > _peak) _peak = loudest;
    if (++_counted == _perSamples) {
      [levels addObject:@(MIN(_peak, 1.0f))];
      _peak = 0;
      _counted = 0;
    }
  }
}

- (void)finishInto:(NSMutableArray<NSNumber *> *)levels
{
  if (_counted == 0) return;
  [levels addObject:@(MIN(_peak, 1.0f))];
  _peak = 0;
  _counted = 0;
}

@end

static AstryxAudioLevelsResult *AstryxLevelsFailure(NSString *reason, NSString *message)
{
  AstryxAudioLevelsResult *result = [AstryxAudioLevelsResult new];
  result.reason = reason;
  result.message = message ?: @"";
  result.levels = @[];
  return result;
}

/** AudioFile callbacks over a memory loader (AudioFileOpenWithCallbacks): reads and size, never a file. */
static OSStatus AstryxLevelsMemoryRead(void *client, SInt64 position, UInt32 requestCount, void *buffer, UInt32 *actualCount)
{
  *actualCount = [(__bridge AstryxAudioMemoryLoader *)client read:buffer at:position count:requestCount];
  return noErr;
}

static SInt64 AstryxLevelsMemorySize(void *client)
{
  return [(__bridge AstryxAudioMemoryLoader *)client length];
}

/** The AudioFile type hint for a container type identifier (0: let AudioFile sniff). */
static AudioFileTypeID AstryxLevelsAudioFileType(NSString *typeIdentifier)
{
  static NSDictionary<NSString *, NSNumber *> *types;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    types = @{
      @"public.mpeg-4" : @(kAudioFileMPEG4Type),
      @"com.apple.m4a-audio" : @(kAudioFileM4AType),
      @"public.aac-audio" : @(kAudioFileAAC_ADTSType),
      @"public.mp3" : @(kAudioFileMP3Type),
      @"com.microsoft.waveform-audio" : @(kAudioFileWAVEType),
      @"public.aiff-audio" : @(kAudioFileAIFFType),
      @"public.aifc-audio" : @(kAudioFileAIFCType),
      @"com.apple.coreaudio-format" : @(kAudioFileCAFType),
      @"org.xiph.flac" : @(kAudioFileFLACType),
      @"org.3gpp.adaptive-multi-rate-audio" : @(kAudioFileAMRType),
      @"public.3gpp" : @(kAudioFile3GPType),
    };
  });
  return (AudioFileTypeID)types[typeIdentifier].unsignedIntValue;
}

@implementation AstryxAudioLevelsReader {
  NSURL *_url;
  NSArray<NSData *> *_slices;
  NSString *_contentType;
  NSUInteger _perSamples;
  NSUInteger _chunkLevels;
  std::atomic<bool> _cancelled;
}

- (instancetype)initWithURL:(NSURL *)url perSamples:(NSUInteger)perSamples chunkLevels:(NSUInteger)chunkLevels
{
  if (self = [self initWithSlices:@[] contentType:@"" perSamples:perSamples chunkLevels:chunkLevels]) {
    _url = url;
    _slices = nil;
  }
  return self;
}

- (instancetype)initWithSlices:(NSArray<NSData *> *)slices contentType:(NSString *)contentType perSamples:(NSUInteger)perSamples chunkLevels:(NSUInteger)chunkLevels
{
  if (self = [super init]) {
    _slices = [slices copy];
    _contentType = [contentType copy] ?: @"";
    _perSamples = MAX(perSamples, (NSUInteger)1);
    _chunkLevels = chunkLevels;
    _cancelled = false;
  }
  return self;
}

- (void)cancel
{
  _cancelled = true;
}

/**
 * Waits for an asset load in 0.25 s slices so `cancel` reaches it, up to 60 s (a file on a stalled volume: an iCloud
 * placeholder, a network mount); nil once loaded.
 */
- (nullable AstryxAudioLevelsResult *)awaitLoad:(dispatch_semaphore_t)loaded
{
  for (int slice = 0; slice < 240; slice++) {
    if (dispatch_semaphore_wait(loaded, dispatch_time(DISPATCH_TIME_NOW, 250 * NSEC_PER_MSEC)) == 0) return nil;
    if (_cancelled) return AstryxLevelsFailure(@"cancelled", @"");
  }
  return AstryxLevelsFailure(@"bad-source", @"The source did not open within 60 s");
}

- (AstryxAudioLevelsResult *)readWithChunk:(AstryxAudioLevelsChunk)chunk
{
  AVURLAsset *asset = nil;
  // The memory loader must live as long as the asset (the resource loader holds its delegate weakly).
  AstryxAudioMemoryLoader *loader = nil;
  if (_slices != nil) {
    NSString *type = AstryxAudioLevelsTypeIdentifier(_contentType, _slices.firstObject ?: [NSData data]);
    loader = [[AstryxAudioMemoryLoader alloc] initWithSlices:_slices typeIdentifier:type];
    if (loader.length == 0) return AstryxLevelsFailure(@"bad-source", @"No bytes");
    // First choice: AudioToolbox reads the memory through callbacks and decodes as it goes (memory stays the input plus
    // one buffer). A container it cannot open (a movie with a video track, …) goes to AVFoundation's resource loader.
    AstryxAudioLevelsResult *decoded = [self readMemory:loader typeIdentifier:type chunk:chunk];
    if (decoded != nil) {
      loader = nil;
      _slices = @[];
      return decoded;
    }
    NSURLComponents *components = [NSURLComponents new];
    components.scheme = kAstryxLevelsMemoryScheme;
    components.host = @"memory";
    components.path = [@"/" stringByAppendingString:NSUUID.UUID.UUIDString];
    asset = [AVURLAsset URLAssetWithURL:components.URL options:nil];
    static dispatch_queue_t loaderQueue;
    static dispatch_once_t once;
    dispatch_once(&once, ^{
      loaderQueue = dispatch_queue_create("org.astryx.platform.audio-levels-memory", DISPATCH_QUEUE_SERIAL);
    });
    [asset.resourceLoader setDelegate:loader queue:loaderQueue];
  } else {
    if (!_url.isFileURL) return AstryxLevelsFailure(@"bad-source", @"Levels read only local files");
    if (![NSFileManager.defaultManager isReadableFileAtPath:_url.path]) return AstryxLevelsFailure(@"bad-source", @"The file cannot be read");
    asset = [AVURLAsset URLAssetWithURL:_url options:nil];
  }
  AstryxAudioLevelsResult *answer = [self readAsset:asset chunk:chunk];
  // Drop the bytes as soon as the read ends (the module may keep the reader a moment longer).
  [asset.resourceLoader setDelegate:nil queue:nil];
  (void)loader;
  loader = nil;
  _slices = _slices != nil ? @[] : nil;
  return answer;
}

/**
 * The in-memory read through AudioToolbox (AudioFileOpenWithCallbacks + ExtAudioFile to interleaved float PCM); nil
 * when AudioFile cannot open the bytes (the caller then tries AVFoundation).
 */
- (nullable AstryxAudioLevelsResult *)readMemory:(AstryxAudioMemoryLoader *)loader typeIdentifier:(NSString *)type chunk:(AstryxAudioLevelsChunk)chunk
{
  AudioFileID file = NULL;
  if (AudioFileOpenWithCallbacks((__bridge void *)loader, AstryxLevelsMemoryRead, NULL, AstryxLevelsMemorySize, NULL, AstryxLevelsAudioFileType(type), &file) != noErr) {
    return nil;
  }
  ExtAudioFileRef ext = NULL;
  if (ExtAudioFileWrapAudioFileID(file, false, &ext) != noErr) {
    AudioFileClose(file);
    return nil;
  }
  AstryxAudioLevelsResult *answer = nil;
  AudioStreamBasicDescription source = {};
  UInt32 size = sizeof source;
  SInt64 totalFrames = 0;
  UInt32 totalSize = sizeof totalFrames;
  if (ExtAudioFileGetProperty(ext, kExtAudioFileProperty_FileDataFormat, &size, &source) != noErr || source.mChannelsPerFrame == 0) {
    ExtAudioFileDispose(ext);
    AudioFileClose(file);
    return nil;
  }
  ExtAudioFileGetProperty(ext, kExtAudioFileProperty_FileLengthFrames, &totalSize, &totalFrames);
  UInt32 channels = source.mChannelsPerFrame;
  AudioStreamBasicDescription client = {};
  client.mSampleRate = source.mSampleRate;
  client.mFormatID = kAudioFormatLinearPCM;
  client.mFormatFlags = kAudioFormatFlagIsFloat | kAudioFormatFlagIsPacked;
  client.mChannelsPerFrame = channels;
  client.mBitsPerChannel = 32;
  client.mFramesPerPacket = 1;
  client.mBytesPerFrame = (UInt32)sizeof(float) * channels;
  client.mBytesPerPacket = client.mBytesPerFrame;
  if (ExtAudioFileSetProperty(ext, kExtAudioFileProperty_ClientDataFormat, sizeof client, &client) != noErr) {
    ExtAudioFileDispose(ext);
    AudioFileClose(file);
    return AstryxLevelsFailure(@"decode", @"The audio cannot be decoded to PCM");
  }
  AstryxAudioPeakReducer *reducer = [[AstryxAudioPeakReducer alloc] initWithPerSamples:_perSamples];
  NSMutableArray<NSNumber *> *pending = [NSMutableArray new];
  NSUInteger count = 0;
  SInt64 readFrames = 0;
  const UInt32 block = 4096;
  std::vector<float> buffer((size_t)block * channels);
  CFAbsoluteTime lastFlush = CFAbsoluteTimeGetCurrent();
  BOOL chunks = chunk != nil && _chunkLevels > 0;
  while (true) {
    if (_cancelled) {
      answer = AstryxLevelsFailure(@"cancelled", @"");
      break;
    }
    AudioBufferList list;
    list.mNumberBuffers = 1;
    list.mBuffers[0].mNumberChannels = channels;
    list.mBuffers[0].mDataByteSize = (UInt32)(buffer.size() * sizeof(float));
    list.mBuffers[0].mData = buffer.data();
    UInt32 frames = block;
    OSStatus status = ExtAudioFileRead(ext, &frames, &list);
    if (status != noErr) {
      answer = AstryxLevelsFailure(@"decode", [NSString stringWithFormat:@"The audio could not be decoded (%d)", (int)status]);
      break;
    }
    if (frames == 0) break;
    [reducer addFrames:buffer.data() frameCount:frames channels:channels into:pending];
    readFrames += frames;
    if (chunks && pending.count > 0 && (pending.count >= _chunkLevels || CFAbsoluteTimeGetCurrent() - lastFlush >= 0.25)) {
      count += pending.count;
      chunk([pending copy], totalFrames > 0 ? MIN(1.0, (double)readFrames / (double)totalFrames) : -1);
      [pending removeAllObjects];
      lastFlush = CFAbsoluteTimeGetCurrent();
    }
  }
  ExtAudioFileDispose(ext);
  AudioFileClose(file);
  if (answer != nil) return answer;
  [reducer finishInto:pending];
  answer = [AstryxAudioLevelsResult new];
  answer.reason = @"";
  answer.message = @"";
  answer.levels = [pending copy];
  answer.count = count + pending.count;
  answer.sampleRate = source.mSampleRate;
  return answer;
}

- (AstryxAudioLevelsResult *)readAsset:(AVURLAsset *)asset chunk:(AstryxAudioLevelsChunk)chunk
{
  // Waiting here is fine: this runs on a utility queue, never the main thread (AstryxAudio).
  __block AVAssetTrack *track = nil;
  dispatch_semaphore_t loaded = dispatch_semaphore_create(0);
  [asset loadTracksWithMediaType:AVMediaTypeAudio
               completionHandler:^(NSArray<AVAssetTrack *> *tracks, NSError *loadError) {
                 track = tracks.firstObject;
                 dispatch_semaphore_signal(loaded);
               }];
  AstryxAudioLevelsResult *stalled = [self awaitLoad:loaded];
  if (stalled != nil) return stalled;
  if (track == nil) return AstryxLevelsFailure(@"no-audio", @"The source has no audio track");
  [asset loadValuesAsynchronouslyForKeys:@[ @"duration" ]
                       completionHandler:^{
                         dispatch_semaphore_signal(loaded);
                       }];
  stalled = [self awaitLoad:loaded];
  if (stalled != nil) return stalled;
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
  // Loaded just above, so reading it does not block.
  double duration = [asset statusOfValueForKey:@"duration" error:nil] == AVKeyValueStatusLoaded ? CMTimeGetSeconds(asset.duration) : 0;
#pragma clang diagnostic pop
  if (track == nil) return AstryxLevelsFailure(@"no-audio", @"The source has no audio track");
  NSError *error = nil;
  AVAssetReader *reader = [AVAssetReader assetReaderWithAsset:asset error:&error];
  if (reader == nil) return AstryxLevelsFailure(@"decode", error.localizedDescription);
  // Interleaved 32-bit float linear PCM in the track's own channel count and rate (reduced to one channel here: each frame's loudest channel).
  AVAssetReaderTrackOutput *output = [AVAssetReaderTrackOutput assetReaderTrackOutputWithTrack:track
                                                                                outputSettings:@{
                                                                                  AVFormatIDKey : @(kAudioFormatLinearPCM),
                                                                                  AVLinearPCMBitDepthKey : @32,
                                                                                  AVLinearPCMIsFloatKey : @YES,
                                                                                  AVLinearPCMIsBigEndianKey : @NO,
                                                                                  AVLinearPCMIsNonInterleaved : @NO,
                                                                                }];
  output.alwaysCopiesSampleData = NO;
  if (![reader canAddOutput:output]) return AstryxLevelsFailure(@"decode", @"The audio cannot be decoded to PCM");
  [reader addOutput:output];
  if (![reader startReading]) return AstryxLevelsFailure(@"decode", reader.error.localizedDescription);

  AstryxAudioPeakReducer *reducer = [[AstryxAudioPeakReducer alloc] initWithPerSamples:_perSamples];
  NSMutableArray<NSNumber *> *pending = [NSMutableArray new];
  NSUInteger count = 0;
  double sampleRate = 0;
  double readSeconds = 0;
  std::vector<float> scratch;
  CFAbsoluteTime lastFlush = CFAbsoluteTimeGetCurrent();
  BOOL chunks = chunk != nil && _chunkLevels > 0;
  auto flush = [&](void) {
    if (pending.count == 0) return;
    count += pending.count;
    double fraction = duration > 0 && std::isfinite(duration) ? MIN(1.0, readSeconds / duration) : -1;
    chunk([pending copy], fraction);
    [pending removeAllObjects];
    lastFlush = CFAbsoluteTimeGetCurrent();
  };
  while (true) {
    if (_cancelled) {
      [reader cancelReading];
      return AstryxLevelsFailure(@"cancelled", @"");
    }
    BOOL more = YES;
    @autoreleasepool {
      CMSampleBufferRef buffer = [output copyNextSampleBuffer];
      if (buffer == NULL) {
        more = NO;
      } else {
        CMAudioFormatDescriptionRef format = CMSampleBufferGetFormatDescription(buffer);
        const AudioStreamBasicDescription *description = format ? CMAudioFormatDescriptionGetStreamBasicDescription(format) : NULL;
        CMBlockBufferRef block = CMSampleBufferGetDataBuffer(buffer);
        if (description != NULL && block != NULL && description->mChannelsPerFrame > 0) {
          NSUInteger channels = description->mChannelsPerFrame;
          sampleRate = description->mSampleRate;
          size_t length = CMBlockBufferGetDataLength(block);
          char *bytes = NULL;
          size_t contiguous = 0;
          // The block's own bytes when contiguous; otherwise one scratch buffer, reused (grown only to the largest buffer).
          if (CMBlockBufferGetDataPointer(block, 0, &contiguous, NULL, &bytes) != kCMBlockBufferNoErr || contiguous < length) {
            scratch.resize((length + sizeof(float) - 1) / sizeof(float));
            CMBlockBufferCopyDataBytes(block, 0, length, scratch.data());
            bytes = (char *)scratch.data();
          }
          NSUInteger frames = length / (sizeof(float) * channels);
          [reducer addFrames:(const float *)bytes frameCount:frames channels:channels into:pending];
          CMTime end = CMTimeAdd(CMSampleBufferGetPresentationTimeStamp(buffer), CMSampleBufferGetDuration(buffer));
          double seconds = CMTimeGetSeconds(end);
          if (std::isfinite(seconds)) readSeconds = seconds;
        }
        CFRelease(buffer);
      }
    }
    if (!more) break;
    if (chunks && (pending.count >= _chunkLevels || CFAbsoluteTimeGetCurrent() - lastFlush >= 0.25)) flush();
  }
  if (_cancelled) return AstryxLevelsFailure(@"cancelled", @"");
  if (reader.status == AVAssetReaderStatusFailed) return AstryxLevelsFailure(@"decode", reader.error.localizedDescription);
  [reducer finishInto:pending];
  AstryxAudioLevelsResult *result = [AstryxAudioLevelsResult new];
  result.reason = @"";
  result.message = @"";
  result.levels = [pending copy];
  result.count = count + pending.count;
  result.sampleRate = sampleRate;
  return result;
}

@end
