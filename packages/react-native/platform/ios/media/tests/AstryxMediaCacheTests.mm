// Copyright (c) Meta Platforms, Inc. and affiliates.

// Behavioural test of AstryxMediaCache (ios/media/AstryxMediaCache.mm) against a local HTTP server that answers byte
// ranges (scripts/media-test-native-ios.sh starts it and passes its base URL): reading a generated file through the
// cache's asset fetches it once and leaves a complete file, the next asset plays from that file, `preload` fills the
// cache without a player, `size` counts the files, the limit evicts the least recently opened, and `clear` keeps what an
// asset still reads. A plain program on the Mac.
#import "../AstryxMediaCache.h"

#import <AVFoundation/AVFoundation.h>
#import <Foundation/Foundation.h>

static int failures = 0;

#define EXPECT(condition, ...)                                                   \
  do {                                                                           \
    if (!(condition)) {                                                          \
      failures++;                                                                \
      NSLog(@"FAIL %s:%d: %@", __FILE__, __LINE__, [NSString stringWithFormat:__VA_ARGS__]); \
    }                                                                            \
  } while (0)

/** `seconds` of noise as AAC in an .m4a at `url` (noise, so the file is large enough for several range requests). */
static BOOL WriteTone(NSURL *url, double seconds)
{
  AVAssetWriter *writer = [AVAssetWriter assetWriterWithURL:url fileType:AVFileTypeAppleM4A error:nil];
  NSDictionary *settings = @{AVFormatIDKey : @(kAudioFormatMPEG4AAC), AVSampleRateKey : @44100, AVNumberOfChannelsKey : @1, AVEncoderBitRateKey : @128000};
  AudioStreamBasicDescription asbd = {44100, kAudioFormatLinearPCM, kLinearPCMFormatFlagIsSignedInteger | kLinearPCMFormatFlagIsPacked, 2, 1, 2, 1, 16, 0};
  CMAudioFormatDescriptionRef format = NULL;
  CMAudioFormatDescriptionCreate(kCFAllocatorDefault, &asbd, 0, NULL, 0, NULL, NULL, &format);
  AVAssetWriterInput *input = [AVAssetWriterInput assetWriterInputWithMediaType:AVMediaTypeAudio outputSettings:settings sourceFormatHint:format];
  [writer addInput:input];
  [writer startWriting];
  [writer startSessionAtSourceTime:kCMTimeZero];
  const size_t frames = 4410;
  for (size_t written = 0; written < (size_t)(seconds * 44100); written += frames) {
    CMBlockBufferRef block = NULL;
    CMBlockBufferCreateWithMemoryBlock(kCFAllocatorDefault, NULL, frames * 2, kCFAllocatorDefault, NULL, 0, frames * 2, kCMBlockBufferAssureMemoryNowFlag, &block);
    NSMutableData *noise = [NSMutableData dataWithLength:frames * 2];
    arc4random_buf(noise.mutableBytes, noise.length);
    CMBlockBufferReplaceDataBytes(noise.bytes, block, 0, noise.length);
    CMSampleBufferRef sample = NULL;
    CMAudioSampleBufferCreateReadyWithPacketDescriptions(kCFAllocatorDefault, block, format, frames, CMTimeMake((int64_t)written, 44100), NULL, &sample);
    while (!input.readyForMoreMediaData) [NSThread sleepForTimeInterval:0.005];
    [input appendSampleBuffer:sample];
    CFRelease(sample);
    CFRelease(block);
  }
  [input markAsFinished];
  dispatch_semaphore_t done = dispatch_semaphore_create(0);
  [writer finishWritingWithCompletionHandler:^{
    dispatch_semaphore_signal(done);
  }];
  dispatch_semaphore_wait(done, DISPATCH_TIME_FOREVER);
  CFRelease(format);
  return writer.status == AVAssetWriterStatusCompleted;
}

/** Reads every audio sample of `asset` (through its resource loader); the count of samples, or -1. */
static long ReadAll(AVURLAsset *asset)
{
  __block NSArray<AVAssetTrack *> *tracks = nil;
  dispatch_semaphore_t loaded = dispatch_semaphore_create(0);
  [asset loadTracksWithMediaType:AVMediaTypeAudio completionHandler:^(NSArray<AVAssetTrack *> *result, NSError *error) {
    tracks = result;
    dispatch_semaphore_signal(loaded);
  }];
  if (dispatch_semaphore_wait(loaded, dispatch_time(DISPATCH_TIME_NOW, 20 * NSEC_PER_SEC)) != 0 || tracks.count == 0) return -1;
  AVAssetReader *reader = [AVAssetReader assetReaderWithAsset:asset error:nil];
  AVAssetReaderTrackOutput *output = [AVAssetReaderTrackOutput assetReaderTrackOutputWithTrack:tracks[0] outputSettings:nil];
  [reader addOutput:output];
  if (![reader startReading]) return -1;
  long samples = 0;
  CMSampleBufferRef buffer;
  while ((buffer = [output copyNextSampleBuffer])) {
    samples += (long)CMSampleBufferGetNumSamples(buffer);
    CFRelease(buffer);
  }
  return reader.status == AVAssetReaderStatusCompleted ? samples : -1;
}

static NSArray<NSString *> *Names(NSURL *dir)
{
  return [[NSFileManager.defaultManager contentsOfDirectoryAtPath:dir.path error:nil] sortedArrayUsingSelector:@selector(compare:)];
}

int main(int argc, const char *argv[])
{
  @autoreleasepool {
    if (argc < 3) {
      NSLog(@"usage: AstryxMediaCacheTests <base url> <served dir>");
      return 2;
    }
    NSURL *base = [NSURL URLWithString:@(argv[1])];
    NSURL *served = [NSURL fileURLWithPath:@(argv[2])];
    EXPECT(WriteTone([served URLByAppendingPathComponent:@"a.m4a"], 30), @"wrote a.m4a");
    EXPECT(WriteTone([served URLByAppendingPathComponent:@"b.m4a"], 2), @"wrote b.m4a");
    NSURL *cacheDir = [NSURL fileURLWithPath:[NSTemporaryDirectory() stringByAppendingPathComponent:[@"astryx-media-cache-" stringByAppendingString:NSUUID.UUID.UUIDString]]];
    AstryxMediaCache *cache = [AstryxMediaCache new];
    cache.directory = cacheDir;

    NSURL *a = [base URLByAppendingPathComponent:@"a.m4a"];
    AVURLAsset *second = nil;
    unsigned long long servedSize = 0;
    long direct = 0;
    @autoreleasepool {
    direct = ReadAll([AVURLAsset URLAssetWithURL:[served URLByAppendingPathComponent:@"a.m4a"] options:nil]);
    EXPECT(direct > 0, @"the file reads directly");
    AVURLAsset *first = [cache assetForURL:a];
    EXPECT([first.URL.scheme isEqualToString:@"astryxcache-http"], @"an uncached URL goes through the loader: %@", first.URL);
    EXPECT(ReadAll(first) == direct, @"through the cache: every sample (%ld vs %ld)", ReadAll(first), direct);
    servedSize = [NSData dataWithContentsOfURL:[served URLByAppendingPathComponent:@"a.m4a"]].length;
    NSData *cached = nil;
    for (NSString *name in Names(cacheDir)) if ([name hasSuffix:@".m4a"]) cached = [NSData dataWithContentsOfURL:[cacheDir URLByAppendingPathComponent:name]];
    EXPECT(cached.length == servedSize && [cached isEqualToData:[NSData dataWithContentsOfURL:[served URLByAppendingPathComponent:@"a.m4a"]]], @"the cached file is the served file (%lu of %llu bytes)", (unsigned long)cached.length, servedSize);
    first = nil;

    second = [cache assetForURL:a];
    EXPECT(second.URL.isFileURL, @"a complete file plays from disk: %@", second.URL);
    EXPECT(ReadAll(second) == direct, @"from disk: every sample");
    }

    NSURL *b = [base URLByAppendingPathComponent:@"b.m4a"];
    @autoreleasepool {
    dispatch_semaphore_t preloaded = dispatch_semaphore_create(0);
    __block NSError *preloadError = [NSError errorWithDomain:@"unset" code:0 userInfo:nil];
    [cache preloadURL:b done:^(NSError *error) {
      preloadError = error;
      dispatch_semaphore_signal(preloaded);
    }];
    NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:20];
    while (dispatch_semaphore_wait(preloaded, DISPATCH_TIME_NOW) != 0 && deadline.timeIntervalSinceNow > 0) [NSRunLoop.mainRunLoop runMode:NSDefaultRunLoopMode beforeDate:[NSDate dateWithTimeIntervalSinceNow:0.02]];
    EXPECT(preloadError == nil, @"preload succeeds: %@", preloadError);
    EXPECT([cache assetForURL:b].URL.isFileURL, @"a preloaded file plays from disk");
    unsigned long long size = cache.size;
    EXPECT(size >= servedSize, @"size counts the files: %llu", size);
    }

    // Clear empties the cache; an asset already reading a removed file keeps its open file.
    [cache clear];
    EXPECT(Names(cacheDir).count == 0, @"clear empties the cache: %@", Names(cacheDir));
    EXPECT(ReadAll(second) == direct, @"an asset opened before clear still reads");
    second = nil;
    EXPECT(![cache assetForURL:a].URL.isFileURL, @"after clear the next open fetches again");

    [cache preloadURL:a done:^(NSError *error) {}];
    [cache preloadURL:b done:^(NSError *error) {}];
    NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:20];
    while (Names(cacheDir).count < 4 && deadline.timeIntervalSinceNow > 0) [NSRunLoop.mainRunLoop runMode:NSDefaultRunLoopMode beforeDate:[NSDate dateWithTimeIntervalSinceNow:0.05]];
    [NSThread sleepForTimeInterval:0.2];
    unsigned long long total = cache.size;
    cache.limit = total - 1; // one byte short: the least recently opened file goes
    deadline = [NSDate dateWithTimeIntervalSinceNow:5];
    while (Names(cacheDir).count > 2 && deadline.timeIntervalSinceNow > 0) [NSRunLoop.mainRunLoop runMode:NSDefaultRunLoopMode beforeDate:[NSDate dateWithTimeIntervalSinceNow:0.05]];
    EXPECT(Names(cacheDir).count == 2 && cache.size < total, @"the limit evicts down to one file: %@ (%llu of %llu)", Names(cacheDir), cache.size, total);

    [NSFileManager.defaultManager removeItemAtURL:cacheDir error:nil];
    if (failures == 0) {
      NSLog(@"AstryxMediaCacheTests: every scenario passed");
      return 0;
    }
    NSLog(@"AstryxMediaCacheTests: %d failure(s)", failures);
    return 1;
  }
}
