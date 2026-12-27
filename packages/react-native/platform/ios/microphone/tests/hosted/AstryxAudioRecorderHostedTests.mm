// Copyright (c) Meta Platforms, Inc. and affiliates.

// Hosted XCTests of the audio recorder's file writer (ios/microphone/AstryxAudioRecordingWriter.h), run in the
// simulator's app host: one second of a tone and of silence written as AAC in .m4a and read back, pause and resume
// (paused buffers leave no time in the file), cancel deleting the file, the meter's numbers. The input itself (the
// microphone) is the system's: a live test records from it only where the host already holds the record permission and
// an input exists (else skipped: the test host declares no NSMicrophoneUsageDescription, so it never asks).
#import <XCTest/XCTest.h>

#import <AVFoundation/AVFoundation.h>

#import "../../AstryxAudioRecordingWriter.h"

static const double kRate = 48000;

/** `seconds` of a sine at `hz` and `amplitude` (0 = silence), float non-interleaved, `channels` channels. */
static AVAudioPCMBuffer *Tone(double seconds, double hz, double amplitude, AVAudioChannelCount channels, AVAudioFramePosition *phase)
{
  AVAudioFormat *format = [[AVAudioFormat alloc] initWithCommonFormat:AVAudioPCMFormatFloat32 sampleRate:kRate channels:channels interleaved:NO];
  AVAudioFrameCount frames = (AVAudioFrameCount)llround(seconds * kRate);
  AVAudioPCMBuffer *buffer = [[AVAudioPCMBuffer alloc] initWithPCMFormat:format frameCapacity:frames];
  buffer.frameLength = frames;
  for (AVAudioChannelCount channel = 0; channel < channels; channel++) {
    float *data = buffer.floatChannelData[channel];
    for (AVAudioFrameCount i = 0; i < frames; i++) data[i] = (float)(amplitude * sin(2 * M_PI * hz * (double)(*phase + i) / kRate));
  }
  *phase += frames;
  return buffer;
}

/** Feeds `seconds` in 0.1 s chunks (as a tap does). */
static void Feed(AstryxAudioRecordingWriter *writer, double seconds, double amplitude, AVAudioChannelCount channels, AVAudioFramePosition *phase)
{
  for (double done = 0; done < seconds - 1e-9; done += 0.1) [writer appendBuffer:Tone(0.1, 440, amplitude, channels, phase)];
}

@interface AstryxAudioRecorderHostedTests : XCTestCase
@end

@implementation AstryxAudioRecorderHostedTests {
  NSURL *_folder;
}

- (void)setUp
{
  _folder = [NSURL fileURLWithPath:[NSTemporaryDirectory() stringByAppendingPathComponent:[NSUUID UUID].UUIDString] isDirectory:YES];
  [NSFileManager.defaultManager createDirectoryAtURL:_folder withIntermediateDirectories:YES attributes:nil error:nil];
}

- (void)tearDown
{
  [NSFileManager.defaultManager removeItemAtURL:_folder error:nil];
}

- (AstryxAudioRecordingWriter *)writerNamed:(NSString *)name
{
  NSError *error = nil;
  AstryxAudioRecordingWriter *writer = [[AstryxAudioRecordingWriter alloc] initWithURL:[_folder URLByAppendingPathComponent:name] sampleRate:44100 channels:1 bitRate:64000 error:&error];
  XCTAssertNotNil(writer, @"%@", error);
  return writer;
}

/** The file's length in seconds as AVFoundation reads it back (AAC's priming frames aside). */
- (double)secondsOf:(NSURL *)url
{
  NSError *error = nil;
  AVAudioFile *file = [[AVAudioFile alloc] initForReading:url error:&error];
  XCTAssertNotNil(file, @"%@", error);
  return (double)file.length / file.processingFormat.sampleRate;
}

- (void)testOneSecondOfToneIsAnAacFileOfOneSecond
{
  AstryxAudioRecordingWriter *writer = [self writerNamed:@"tone.m4a"];
  AVAudioFramePosition phase = 0;
  // Stereo 48 kHz in, mono 44.1 kHz out: the writer converts.
  Feed(writer, 1.0, 0.5, 2, &phase);
  XCTAssertEqualWithAccuracy(writer.durationMs, 1000, 25);
  long long size = [writer finish];
  XCTAssertGreaterThan(size, 1000);
  XCTAssertTrue([NSFileManager.defaultManager fileExistsAtPath:writer.url.path]);
  XCTAssertEqualWithAccuracy([self secondsOf:writer.url], 1.0, 0.1);
  AVAudioFile *file = [[AVAudioFile alloc] initForReading:writer.url error:nil];
  XCTAssertEqual(file.fileFormat.streamDescription->mFormatID, kAudioFormatMPEG4AAC);
  XCTAssertEqual(file.fileFormat.channelCount, 1u);
  XCTAssertEqualWithAccuracy(file.fileFormat.sampleRate, 44100, 1);
  // Finishing twice answers the same file.
  XCTAssertEqual([writer finish], size);
  // A buffer after the finish is dropped.
  double finished = writer.durationMs;
  [writer appendBuffer:Tone(0.1, 440, 0.5, 2, &phase)];
  XCTAssertEqual(writer.durationMs, finished);
}

- (void)testOneSecondOfSilenceIsAFileWithZeroLevels
{
  AstryxAudioRecordingWriter *writer = [self writerNamed:@"silence.m4a"];
  AVAudioFramePosition phase = 0;
  Feed(writer, 1.0, 0, 1, &phase);
  AstryxAudioRecorderLevels levels = [writer takeLevels];
  XCTAssertTrue(levels.fresh);
  XCTAssertEqual(AstryxAudioRecorderUnitLevel(levels.averageDb), 0);
  XCTAssertEqual(AstryxAudioRecorderUnitLevel(levels.peakDb), 0);
  XCTAssertGreaterThan([writer finish], 0);
  XCTAssertEqualWithAccuracy([self secondsOf:writer.url], 1.0, 0.1);
}

- (void)testPausedBuffersLeaveNoTimeInTheFile
{
  AstryxAudioRecordingWriter *writer = [self writerNamed:@"paused.m4a"];
  AVAudioFramePosition phase = 0;
  Feed(writer, 0.5, 0.5, 1, &phase);
  writer.paused = YES;
  Feed(writer, 0.5, 0.5, 1, &phase);
  XCTAssertEqualWithAccuracy(writer.durationMs, 500, 25);
  writer.paused = NO;
  Feed(writer, 0.5, 0.5, 1, &phase);
  XCTAssertEqualWithAccuracy(writer.durationMs, 1000, 25);
  [writer finish];
  XCTAssertEqualWithAccuracy([self secondsOf:writer.url], 1.0, 0.1);
}

- (void)testCancelDeletesTheFile
{
  AstryxAudioRecordingWriter *writer = [self writerNamed:@"cancel.m4a"];
  AVAudioFramePosition phase = 0;
  Feed(writer, 0.3, 0.5, 1, &phase);
  XCTAssertTrue([NSFileManager.defaultManager fileExistsAtPath:writer.url.path]);
  [writer cancel];
  XCTAssertFalse([NSFileManager.defaultManager fileExistsAtPath:writer.url.path]);
  [writer cancel];
}

- (void)testAnExistingFileIsNeverReplaced
{
  NSURL *url = [_folder URLByAppendingPathComponent:@"taken.m4a"];
  [@"keep" writeToURL:url atomically:YES encoding:NSUTF8StringEncoding error:nil];
  NSError *error = nil;
  XCTAssertNil([[AstryxAudioRecordingWriter alloc] initWithURL:url sampleRate:44100 channels:1 bitRate:64000 error:&error]);
  XCTAssertNotNil(error);
  XCTAssertEqualObjects([NSString stringWithContentsOfURL:url encoding:NSUTF8StringEncoding error:nil], @"keep");
}

- (void)testTheMeterReadsRmsAndPeakOnTheMinusFiftyScale
{
  AstryxAudioRecordingWriter *writer = [self writerNamed:@"meter.m4a"];
  AVAudioFramePosition phase = 0;
  Feed(writer, 0.2, 0.5, 1, &phase);
  AstryxAudioRecorderLevels levels = [writer takeLevels];
  // A sine of amplitude 0.5: RMS 0.354 (−9.0 dBFS), peak 0.5 (−6.0 dBFS).
  XCTAssertEqualWithAccuracy(levels.averageDb, -9.03, 0.2);
  XCTAssertEqualWithAccuracy(levels.peakDb, -6.02, 0.2);
  XCTAssertEqualWithAccuracy(AstryxAudioRecorderUnitLevel(levels.averageDb), (50 - 9.03) / 50, 0.01);
  // The window resets on read.
  XCTAssertFalse([writer takeLevels].fresh);
  XCTAssertEqual(AstryxAudioRecorderUnitLevel(-80), 0);
  XCTAssertEqual(AstryxAudioRecorderUnitLevel(3), 1);
  XCTAssertEqual(AstryxAudioRecorderDecibels(0), -160);
  [writer cancel];
}

- (void)testTheLiveInputRecordsWhereThePermissionIsAlreadyHeld
{
  AVAudioSession *session = AVAudioSession.sharedInstance;
  BOOL granted = NO;
  if (@available(iOS 17.0, *)) granted = AVAudioApplication.sharedInstance.recordPermission == AVAudioApplicationRecordPermissionGranted;
  if (!granted || !session.isInputAvailable) {
    XCTSkip(@"No record permission or no input in this host (it never asks: no NSMicrophoneUsageDescription)");
  }
  NSError *error = nil;
  XCTAssertTrue([session setCategory:AVAudioSessionCategoryPlayAndRecord error:&error], @"%@", error);
  XCTAssertTrue([session setActive:YES error:&error], @"%@", error);
  AstryxAudioRecordingWriter *writer = [self writerNamed:@"live.m4a"];
  AVAudioEngine *engine = [AVAudioEngine new];
  AVAudioFormat *format = [engine.inputNode outputFormatForBus:0];
  // A host with no input device (a simulator in a VM) reports a 0 Hz / 0-channel input: installing a tap on it throws.
  // The module answers `no-input` there (AstryxAudioRecorder.mm startEngineFor:); here it is a skip.
  if (format.sampleRate <= 0 || format.channelCount == 0) {
    [session setActive:NO withOptions:AVAudioSessionSetActiveOptionNotifyOthersOnDeactivation error:nil];
    [writer cancel];
    XCTSkip(@"This host's input has no format (no audio input device)");
  }
  [engine.inputNode installTapOnBus:0 bufferSize:4096 format:format block:^(AVAudioPCMBuffer *buffer, AVAudioTime *when) {
    [writer appendBuffer:buffer];
  }];
  XCTAssertTrue([engine startAndReturnError:&error], @"%@", error);
  [NSThread sleepForTimeInterval:1.2];
  [engine.inputNode removeTapOnBus:0];
  [engine stop];
  XCTAssertGreaterThan(writer.durationMs, 500);
  XCTAssertGreaterThan([writer finish], 0);
  XCTAssertGreaterThan([self secondsOf:writer.url], 0.5);
  [session setActive:NO withOptions:AVAudioSessionSetActiveOptionNotifyOthersOnDeactivation error:nil];
}

@end
