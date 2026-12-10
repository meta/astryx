// Copyright (c) Meta Platforms, Inc. and affiliates.

// Behavioural test of AstryxMediaTracks (ios/media/AstryxMediaTracks.mm): a generated MP4 with two audio tracks in one
// alternate group (English, Spanish) lists both in the audible group with one selected, selection moves by id, unknown
// ids and kinds are refused, and a file with no captions has no caption rows and refuses "captions off". With a local
// server's base URL (argv[1], range_server.py) and its folder (argv[2]): an HLS master playlist with two audio
// renditions and two subtitle renditions lists both groups, selects a caption by id and turns captions off. A plain
// program on the Mac (scripts/media-test-native-ios.sh).
#import "../AstryxMediaTracks.h"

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

/** Half a second of silence as AAC in `count` audio tracks of one alternate group, languages in order. */
static NSURL *WriteAlternateAudio(NSArray<NSString *> *languages)
{
  NSURL *url = [NSURL fileURLWithPath:[NSTemporaryDirectory() stringByAppendingPathComponent:[NSString stringWithFormat:@"astryx-tracks-%@.m4a", NSUUID.UUID.UUIDString]]];
  NSError *error = nil;
  AVAssetWriter *writer = [AVAssetWriter assetWriterWithURL:url fileType:AVFileTypeAppleM4A error:&error];
  NSDictionary *settings = @{AVFormatIDKey : @(kAudioFormatMPEG4AAC), AVSampleRateKey : @44100, AVNumberOfChannelsKey : @1, AVEncoderBitRateKey : @64000};
  AudioStreamBasicDescription asbd = {44100, kAudioFormatLinearPCM, kLinearPCMFormatFlagIsSignedInteger | kLinearPCMFormatFlagIsPacked, 2, 1, 2, 1, 16, 0};
  CMAudioFormatDescriptionRef format = NULL;
  CMAudioFormatDescriptionCreate(kCFAllocatorDefault, &asbd, 0, NULL, 0, NULL, NULL, &format);
  NSMutableArray<AVAssetWriterInput *> *inputs = [NSMutableArray array];
  for (NSString *language in languages) {
    AVAssetWriterInput *input = [AVAssetWriterInput assetWriterInputWithMediaType:AVMediaTypeAudio outputSettings:settings sourceFormatHint:format];
    input.languageCode = language;
    input.expectsMediaDataInRealTime = NO;
    [writer addInput:input];
    [inputs addObject:input];
  }
  if (inputs.count > 1) [writer addInputGroup:[AVAssetWriterInputGroup assetWriterInputGroupWithInputs:inputs defaultInput:inputs[0]]];
  [writer startWriting];
  [writer startSessionAtSourceTime:kCMTimeZero];
  const size_t frames = 22050;
  for (AVAssetWriterInput *input in inputs) {
    CMBlockBufferRef block = NULL;
    CMBlockBufferCreateWithMemoryBlock(kCFAllocatorDefault, NULL, frames * 2, kCFAllocatorDefault, NULL, 0, frames * 2, kCMBlockBufferAssureMemoryNowFlag, &block);
    CMBlockBufferFillDataBytes(0, block, 0, frames * 2);
    CMSampleBufferRef sample = NULL;
    CMAudioSampleBufferCreateReadyWithPacketDescriptions(kCFAllocatorDefault, block, format, frames, kCMTimeZero, NULL, &sample);
    while (!input.readyForMoreMediaData) [NSThread sleepForTimeInterval:0.01];
    [input appendSampleBuffer:sample];
    [input markAsFinished];
    CFRelease(sample);
    CFRelease(block);
  }
  dispatch_semaphore_t done = dispatch_semaphore_create(0);
  [writer finishWritingWithCompletionHandler:^{
    dispatch_semaphore_signal(done);
  }];
  dispatch_semaphore_wait(done, DISPATCH_TIME_FOREVER);
  CFRelease(format);
  return writer.status == AVAssetWriterStatusCompleted ? url : nil;
}

/** Runs the main queue until `condition` holds or 5 s pass. */
static BOOL Spin(BOOL (^condition)(void))
{
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:5];
  while (!condition() && deadline.timeIntervalSinceNow > 0) [NSRunLoop.mainRunLoop runMode:NSDefaultRunLoopMode beforeDate:[NSDate dateWithTimeIntervalSinceNow:0.02]];
  return condition();
}

int main(int argc, const char *argv[])
{
  @autoreleasepool {
    NSURL *url = WriteAlternateAudio(@[ @"en", @"es" ]);
    EXPECT(url != nil, @"wrote the two-language file");
    AVPlayerItem *item = [AVPlayerItem playerItemWithURL:url];
    __block int changes = 0;
    AstryxMediaTracks *tracks = [[AstryxMediaTracks alloc] initWithItem:item changed:^{ changes++; }];
    EXPECT(Spin(^{ return (BOOL)([tracks payload][@"audio"].count == 2); }), @"two audio rows, got %@", [tracks payload]);
    NSArray<NSDictionary *> *audio = [tracks payload][@"audio"];
    EXPECT([audio[0][@"id"] isEqual:@"0"] && [audio[1][@"id"] isEqual:@"1"], @"ids are indexes: %@", audio);
    EXPECT([audio[0][@"language"] hasPrefix:@"en"] && [audio[1][@"language"] hasPrefix:@"es"], @"languages: %@", audio);
    EXPECT([audio[0][@"label"] length] > 0, @"a label: %@", audio);
    EXPECT([[audio valueForKey:@"selected"] containsObject:@YES], @"one selected: %@", audio);
    EXPECT([[tracks payload][@"text"] count] == 0, @"no caption rows");
    int before = changes;
    EXPECT([tracks selectKind:@"audio" trackId:@"1"], @"selects Spanish");
    EXPECT([[tracks payload][@"audio"][1][@"selected"] boolValue] && ![[tracks payload][@"audio"][0][@"selected"] boolValue], @"Spanish selected: %@", [tracks payload]);
    EXPECT(changes == before + 1, @"a selection reports a change");
    EXPECT(![tracks selectKind:@"audio" trackId:@"2"], @"unknown id refused");
    EXPECT(![tracks selectKind:@"audio" trackId:@"01"], @"non-canonical id refused");
    EXPECT(![tracks selectKind:@"audio" trackId:@""], @"audio cannot be turned off");
    EXPECT(![tracks selectKind:@"video" trackId:@"0"], @"unknown kind refused");
    EXPECT(![tracks selectKind:@"text" trackId:@""], @"no caption group: captions off refused");
    [NSFileManager.defaultManager removeItemAtURL:url error:nil];

    if (argc >= 3) {
      // HLS: the renditions come from the master playlist's EXT-X-MEDIA tags.
      NSString *dir = @(argv[2]);
      NSDictionary<NSString *, NSString *> *files = @{
        @"master.m3u8" : @"#EXTM3U\n"
                         @"#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID=\"aud\",NAME=\"English\",LANGUAGE=\"en\",DEFAULT=YES,AUTOSELECT=YES,URI=\"audio.m3u8\"\n"
                         @"#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID=\"aud\",NAME=\"Español\",LANGUAGE=\"es\",DEFAULT=NO,AUTOSELECT=YES,URI=\"audio.m3u8\"\n"
                         @"#EXT-X-MEDIA:TYPE=SUBTITLES,GROUP-ID=\"subs\",NAME=\"English\",LANGUAGE=\"en\",DEFAULT=NO,AUTOSELECT=YES,URI=\"subs.m3u8\"\n"
                         @"#EXT-X-MEDIA:TYPE=SUBTITLES,GROUP-ID=\"subs\",NAME=\"Français\",LANGUAGE=\"fr\",DEFAULT=NO,AUTOSELECT=YES,URI=\"subs.m3u8\"\n"
                         @"#EXT-X-STREAM-INF:BANDWIDTH=200000,CODECS=\"mp4a.40.2\",AUDIO=\"aud\",SUBTITLES=\"subs\"\n"
                         @"audio.m3u8\n",
        @"audio.m3u8" : @"#EXTM3U\n#EXT-X-TARGETDURATION:10\n#EXT-X-VERSION:3\n#EXTINF:10.0,\nsilence.aac\n#EXT-X-ENDLIST\n",
        @"subs.m3u8" : @"#EXTM3U\n#EXT-X-TARGETDURATION:10\n#EXT-X-VERSION:3\n#EXTINF:10.0,\nsubs.vtt\n#EXT-X-ENDLIST\n",
        @"subs.vtt" : @"WEBVTT\n\n00:00:00.000 --> 00:00:05.000\nHello\n",
      };
      for (NSString *name in files) [files[name] writeToFile:[dir stringByAppendingPathComponent:name] atomically:YES encoding:NSUTF8StringEncoding error:nil];
      NSURL *master = [[NSURL URLWithString:@(argv[1])] URLByAppendingPathComponent:@"master.m3u8"];
      AVPlayerItem *hls = [AVPlayerItem playerItemWithURL:master];
      AstryxMediaTracks *streamTracks = [[AstryxMediaTracks alloc] initWithItem:hls changed:^{}];
      EXPECT(Spin(^{ return (BOOL)([streamTracks payload][@"audio"].count == 2 && [streamTracks payload][@"text"].count == 2); }), @"HLS: two audio and two caption rows, got %@", [streamTracks payload]);
      NSArray<NSDictionary *> *text = [streamTracks payload][@"text"];
      EXPECT([text[1][@"language"] hasPrefix:@"fr"], @"HLS: the second caption is French: %@", text);
      EXPECT([streamTracks selectKind:@"text" trackId:@"1"], @"HLS: selects the French captions");
      EXPECT([[streamTracks payload][@"text"][1][@"selected"] boolValue], @"HLS: French captions selected: %@", [streamTracks payload]);
      EXPECT([streamTracks selectKind:@"text" trackId:@""], @"HLS: captions off");
      EXPECT(![[[streamTracks payload][@"text"] valueForKey:@"selected"] containsObject:@YES], @"HLS: no caption selected: %@", [streamTracks payload]);
      EXPECT([streamTracks selectKind:@"audio" trackId:@"1"] && [[streamTracks payload][@"audio"][1][@"selected"] boolValue], @"HLS: Spanish audio selected: %@", [streamTracks payload]);
    }

    if (failures == 0) {
      NSLog(@"AstryxMediaTracksTests: every scenario passed");
      return 0;
    }
    NSLog(@"AstryxMediaTracksTests: %d failure(s)", failures);
    return 1;
  }
}
