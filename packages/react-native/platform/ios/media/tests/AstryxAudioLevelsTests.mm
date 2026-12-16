// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxAudio version 4's peak levels (AstryxAudioLevels.mm) as a plain program:
// generated tone files
// (WAV, 16-bit PCM, written with AVAudioFile) → the expected peaks, the mono mix, chunks, cancel, a missing file, a file
// with no audio, and a long file whose read keeps the process footprint flat. Run by scripts/media-test-native-ios.sh.
#import "../AstryxAudioLevels.h"

#import <AVFoundation/AVFoundation.h>
#import <libproc.h>
#import <mach/mach.h>
#import <sys/fcntl.h>
#import <vector>
#import <cmath>

static int failures = 0;

#define CHECK(condition, ...)                                                    \
  do {                                                                          \
    if (!(condition)) {                                                         \
      failures++;                                                               \
      fprintf(stderr, "FAIL %s:%d: %s\n", __FILE__, __LINE__, #condition);       \
      fprintf(stderr, "  " __VA_ARGS__);                                         \
      fprintf(stderr, "\n");                                                    \
    }                                                                           \
  } while (0)

static NSURL *TempURL(NSString *name)
{
  NSString *dir = [NSTemporaryDirectory() stringByAppendingPathComponent:[NSString stringWithFormat:@"astryx-levels-%d", getpid()]];
  [NSFileManager.defaultManager createDirectoryAtPath:dir withIntermediateDirectories:YES attributes:nil error:nil];
  return [NSURL fileURLWithPath:[dir stringByAppendingPathComponent:name]];
}

/** Writes `frames` frames of `channels` channels at `rate`, each sample from `sample(frame, channel)`, in 4,096-frame blocks. */
static NSURL *WriteTone(NSString *name, double rate, AVAudioChannelCount channels, AVAudioFramePosition frames, float (^sample)(AVAudioFramePosition, AVAudioChannelCount))
{
  NSURL *url = TempURL(name);
  [NSFileManager.defaultManager removeItemAtURL:url error:nil];
  NSDictionary *settings = @{
    AVFormatIDKey : @(kAudioFormatLinearPCM),
    AVSampleRateKey : @(rate),
    AVNumberOfChannelsKey : @(channels),
    AVLinearPCMBitDepthKey : @16,
    AVLinearPCMIsFloatKey : @NO,
    AVLinearPCMIsBigEndianKey : @NO,
  };
  // The file is finished (its header written) when the AVAudioFile is freed: the pool makes that happen here.
  @autoreleasepool {
  NSError *error = nil;
  AVAudioFile *file = [[AVAudioFile alloc] initForWriting:url settings:settings commonFormat:AVAudioPCMFormatFloat32 interleaved:NO error:&error];
  if (file == nil) {
    fprintf(stderr, "cannot write %s: %s\n", name.UTF8String, error.localizedDescription.UTF8String);
    exit(2);
  }
  const AVAudioFrameCount block = 4096;
  AVAudioPCMBuffer *buffer = [[AVAudioPCMBuffer alloc] initWithPCMFormat:file.processingFormat frameCapacity:block];
  for (AVAudioFramePosition start = 0; start < frames; start += block) {
    @autoreleasepool {
      AVAudioFrameCount count = (AVAudioFrameCount)MIN((AVAudioFramePosition)block, frames - start);
      for (AVAudioChannelCount channel = 0; channel < channels; channel++) {
        float *data = buffer.floatChannelData[channel];
        for (AVAudioFrameCount i = 0; i < count; i++) data[i] = sample(start + i, channel);
      }
      buffer.frameLength = count;
      if (![file writeFromBuffer:buffer error:&error]) {
        fprintf(stderr, "write failed: %s\n", error.localizedDescription.UTF8String);
        exit(2);
      }
    }
  }
  }
  return url;
}

static uint64_t Footprint(void)
{
  task_vm_info_data_t info;
  mach_msg_type_number_t count = TASK_VM_INFO_COUNT;
  if (task_info(mach_task_self(), TASK_VM_INFO, (task_info_t)&info, &count) != KERN_SUCCESS) return 0;
  return info.phys_footprint;
}

static void TestTonePeaks(void)
{
  // A 440 Hz sine at 0.5 for 4,096 frames, then at 0.25 for 4,096 more (8 kHz, mono): 1,024-frame windows → 4 × 0.5, 4 × 0.25.
  NSURL *url = WriteTone(@"steps.wav", 8000, 1, 8192, ^float(AVAudioFramePosition frame, AVAudioChannelCount channel) {
    float amplitude = frame < 4096 ? 0.5f : 0.25f;
    return amplitude * (float)sin(2 * M_PI * 440.0 * (double)frame / 8000.0);
  });
  AstryxAudioLevelsResult *result = [[[AstryxAudioLevelsReader alloc] initWithURL:url perSamples:1024 chunkLevels:0] readWithChunk:nil];
  CHECK(result.reason.length == 0, "reason %s %s", result.reason.UTF8String, result.message.UTF8String);
  CHECK(result.levels.count == 8, "count %lu", (unsigned long)result.levels.count);
  CHECK(result.sampleRate == 8000, "rate %f", result.sampleRate);
  for (NSUInteger i = 0; i < result.levels.count; i++) {
    float expected = i < 4 ? 0.5f : 0.25f;
    CHECK(std::fabs(result.levels[i].floatValue - expected) < 0.01, "level %lu = %f, expected %f", (unsigned long)i, result.levels[i].floatValue, expected);
  }
  // A partial last window gives one more level: 8,192 frames / 3,000 → 3 levels (2 full windows + 2,192 frames).
  AstryxAudioLevelsResult *partial = [[[AstryxAudioLevelsReader alloc] initWithURL:url perSamples:3000 chunkLevels:0] readWithChunk:nil];
  CHECK(partial.levels.count == 3, "partial count %lu", (unsigned long)partial.levels.count);
}

static void TestMonoMix(void)
{
  // Left 0.8 sine, right the same inverted: the loudest channel still reads 0.8 (a mean would cancel to silence).
  // Left 0.8, right 0.4 in phase: 0.8.
  NSURL *cancelling = WriteTone(@"cancelling.wav", 8000, 2, 4096, ^float(AVAudioFramePosition frame, AVAudioChannelCount channel) {
    float s = 0.8f * (float)sin(2 * M_PI * 300.0 * (double)frame / 8000.0);
    return channel == 0 ? s : -s;
  });
  AstryxAudioLevelsResult *silent = [[[AstryxAudioLevelsReader alloc] initWithURL:cancelling perSamples:1024 chunkLevels:0] readWithChunk:nil];
  CHECK(silent.levels.count == 4, "count %lu", (unsigned long)silent.levels.count);
  for (NSNumber *level in silent.levels) CHECK(std::fabs(level.floatValue - 0.8f) < 0.01, "out-of-phase level %f", level.floatValue);
  NSURL *mixed = WriteTone(@"mixed.wav", 8000, 2, 4096, ^float(AVAudioFramePosition frame, AVAudioChannelCount channel) {
    float s = (float)sin(2 * M_PI * 300.0 * (double)frame / 8000.0);
    return channel == 0 ? 0.8f * s : 0.4f * s;
  });
  AstryxAudioLevelsResult *mix = [[[AstryxAudioLevelsReader alloc] initWithURL:mixed perSamples:1024 chunkLevels:0] readWithChunk:nil];
  CHECK(mix.levels.count == 4, "mixed count %lu", (unsigned long)mix.levels.count);
  for (NSNumber *level in mix.levels) CHECK(std::fabs(level.floatValue - 0.8f) < 0.01, "mixed level %f", level.floatValue);
}

static void TestChunksAndCancel(void)
{
  NSURL *url = WriteTone(@"chunks.wav", 8000, 1, 8000 * 10, ^float(AVAudioFramePosition frame, AVAudioChannelCount channel) {
    return 0.3f * (float)sin(2 * M_PI * 200.0 * (double)frame / 8000.0);
  });
  NSMutableArray<NSNumber *> *seen = [NSMutableArray new];
  __block double lastFraction = -2;
  __block BOOL ordered = YES;
  AstryxAudioLevelsResult *result = [[[AstryxAudioLevelsReader alloc] initWithURL:url perSamples:256 chunkLevels:16] readWithChunk:^(NSArray<NSNumber *> *levels, double fraction) {
    [seen addObjectsFromArray:levels];
    if (fraction < lastFraction) ordered = NO;
    lastFraction = fraction;
  }];
  NSUInteger expected = (8000 * 10 + 255) / 256;
  CHECK(result.count == expected, "count %lu, expected %lu", (unsigned long)result.count, (unsigned long)expected);
  CHECK(seen.count + result.levels.count == expected, "chunks %lu + tail %lu", (unsigned long)seen.count, (unsigned long)result.levels.count);
  CHECK(seen.count > 0 && ordered && lastFraction > 0 && lastFraction <= 1, "chunks %lu, fraction %f", (unsigned long)seen.count, lastFraction);

  AstryxAudioLevelsReader *reader = [[AstryxAudioLevelsReader alloc] initWithURL:url perSamples:256 chunkLevels:1];
  __block AstryxAudioLevelsReader *weakReader = reader;
  AstryxAudioLevelsResult *cancelled = [reader readWithChunk:^(NSArray<NSNumber *> *levels, double fraction) {
    [weakReader cancel];
  }];
  CHECK([cancelled.reason isEqualToString:@"cancelled"], "reason %s", cancelled.reason.UTF8String);
}

static void TestBadSources(void)
{
  AstryxAudioLevelsResult *missing = [[[AstryxAudioLevelsReader alloc] initWithURL:TempURL(@"missing.wav") perSamples:1024 chunkLevels:0] readWithChunk:nil];
  CHECK([missing.reason isEqualToString:@"bad-source"], "missing %s", missing.reason.UTF8String);
  AstryxAudioLevelsResult *remote = [[[AstryxAudioLevelsReader alloc] initWithURL:[NSURL URLWithString:@"https://example.com/a.wav"] perSamples:1024 chunkLevels:0] readWithChunk:nil];
  CHECK([remote.reason isEqualToString:@"bad-source"], "remote %s", remote.reason.UTF8String);
  NSURL *text = TempURL(@"not-audio.wav");
  [@"not audio" writeToURL:text atomically:YES encoding:NSUTF8StringEncoding error:nil];
  AstryxAudioLevelsResult *garbage = [[[AstryxAudioLevelsReader alloc] initWithURL:text perSamples:1024 chunkLevels:0] readWithChunk:nil];
  CHECK([garbage.reason isEqualToString:@"no-audio"] || [garbage.reason isEqualToString:@"decode"], "garbage %s", garbage.reason.UTF8String);
}

static void TestLongFileFlatMemory(void)
{
  // 60 minutes at 8 kHz mono (~58 MB of PCM, ~230 MB as float): the read keeps only the levels.
  const AVAudioFramePosition frames = (AVAudioFramePosition)8000 * 60 * 60;
  NSURL *url = WriteTone(@"long.wav", 8000, 1, frames, ^float(AVAudioFramePosition frame, AVAudioChannelCount channel) {
    return (frame / 8000) % 2 == 0 ? 0.6f * (float)sin(2 * M_PI * 220.0 * (double)frame / 8000.0) : 0.0f;
  });
  uint64_t before = Footprint();
  __block uint64_t peak = before;
  AstryxAudioLevelsResult *result = [[[AstryxAudioLevelsReader alloc] initWithURL:url perSamples:1024 chunkLevels:4096] readWithChunk:^(NSArray<NSNumber *> *levels, double fraction) {
    peak = MAX(peak, Footprint());
  }];
  peak = MAX(peak, Footprint());
  NSUInteger expected = (NSUInteger)((frames + 1023) / 1024);
  CHECK(result.reason.length == 0 && result.count == expected, "long count %lu, expected %lu (%s)", (unsigned long)result.count, (unsigned long)expected, result.reason.UTF8String);
  double growthMB = (double)(peak > before ? peak - before : 0) / (1024.0 * 1024.0);
  fprintf(stderr, "long file: %lu levels, footprint growth %.1f MB\n", (unsigned long)result.count, growthMB);
  CHECK(growthMB < 24, "footprint grew %.1f MB reading a 60-minute file", growthMB);
  [NSFileManager.defaultManager removeItemAtURL:url error:nil];
}

/** The file's bytes in `parts` slices (the shape `appendLevelsBytes` stages). */
static NSArray<NSData *> *Slices(NSURL *url, NSUInteger parts)
{
  NSData *data = [NSData dataWithContentsOfURL:url];
  NSMutableArray<NSData *> *slices = [NSMutableArray new];
  NSUInteger size = (data.length + parts - 1) / parts;
  for (NSUInteger offset = 0; offset < data.length; offset += size) [slices addObject:[data subdataWithRange:NSMakeRange(offset, MIN(size, data.length - offset))]];
  return slices;
}

/** Every file under `dir` with its size and modification time (recursive). */
static NSSet<NSString *> *Tree(NSString *dir)
{
  NSMutableSet<NSString *> *entries = [NSMutableSet new];
  NSDirectoryEnumerator *walk = [NSFileManager.defaultManager enumeratorAtPath:dir];
  for (NSString *path in walk) {
    NSDictionary *attributes = walk.fileAttributes;
    [entries addObject:[NSString stringWithFormat:@"%@|%@|%@", path, attributes[NSFileSize], attributes[NSFileModificationDate]]];
  }
  return entries;
}

static NSString *DarwinDir(int name)
{
  char buffer[PATH_MAX];
  size_t length = confstr(name, buffer, sizeof buffer);
  return length > 0 && length <= sizeof buffer ? @(buffer) : @"";
}

/** Paths this process holds open for writing right now (its own file descriptors; libproc). */
static NSSet<NSString *> *WritableOpenFiles(void)
{
  NSMutableSet<NSString *> *paths = [NSMutableSet new];
  int size = proc_pidinfo(getpid(), PROC_PIDLISTFDS, 0, NULL, 0);
  if (size <= 0) return paths;
  std::vector<struct proc_fdinfo> fds((size_t)size / sizeof(struct proc_fdinfo) + 16);
  size = proc_pidinfo(getpid(), PROC_PIDLISTFDS, 0, fds.data(), (int)(fds.size() * sizeof(struct proc_fdinfo)));
  for (int i = 0; i < size / (int)sizeof(struct proc_fdinfo); i++) {
    if (fds[i].proc_fdtype != PROX_FDTYPE_VNODE) continue;
    struct vnode_fdinfowithpath info;
    if (proc_pidfdinfo(getpid(), fds[i].proc_fd, PROC_PIDFDVNODEPATHINFO, &info, sizeof info) != (int)sizeof info) continue;
    if ((info.pfi.fi_openflags & FWRITE) != 0) [paths addObject:@(info.pvip.vip_path)];
  }
  return paths;
}

/**
 * What a read could leave on disk that this test can see without walking other processes' files: the per-user temp
 * and cache directories' and ~/Library/Caches' top-level entries named for this process (name or pid), recursively.
 */
static NSSet<NSString *> *DiskState(void)
{
  NSMutableSet<NSString *> *state = [NSMutableSet new];
  NSString *name = NSProcessInfo.processInfo.processName;
  NSString *pid = [NSString stringWithFormat:@"%d", getpid()];
  NSString *caches = NSSearchPathForDirectoriesInDomains(NSCachesDirectory, NSUserDomainMask, YES).firstObject ?: @"";
  for (NSString *dir in @[ DarwinDir(_CS_DARWIN_USER_TEMP_DIR), DarwinDir(_CS_DARWIN_USER_CACHE_DIR), caches ]) {
    if (dir.length == 0) continue;
    for (NSString *entry in [NSFileManager.defaultManager contentsOfDirectoryAtPath:dir error:nil] ?: @[]) {
      // Only what this process would name for itself (never a walk of other processes' caches: they are huge).
      if ([entry containsString:name] || [entry containsString:pid]) {
        [state addObject:[NSString stringWithFormat:@"%@/%@", dir, entry]];
        for (NSString *inner in Tree([dir stringByAppendingPathComponent:entry])) [state addObject:[NSString stringWithFormat:@"%@/%@/%@", dir, entry, inner]];
      }
    }
  }
  return state;
}

static void TestBytesFromMemory(void)
{
  // Version 5: the same steps tone as TestTonePeaks, read from memory in 3 slices after its file is deleted.
  NSURL *url = WriteTone(@"memory-steps.wav", 8000, 1, 8192, ^float(AVAudioFramePosition frame, AVAudioChannelCount channel) {
    float amplitude = frame < 4096 ? 0.5f : 0.25f;
    return amplitude * (float)sin(2 * M_PI * 440.0 * (double)frame / 8000.0);
  });
  NSArray<NSData *> *slices = Slices(url, 3);
  [NSFileManager.defaultManager removeItemAtURL:url error:nil];
  CHECK(slices.count == 3, "slices %lu", (unsigned long)slices.count);
  AstryxAudioLevelsResult *result = [[[AstryxAudioLevelsReader alloc] initWithSlices:slices contentType:@"audio/wav" perSamples:1024 chunkLevels:0] readWithChunk:nil];
  CHECK(result.reason.length == 0, "memory reason %s %s", result.reason.UTF8String, result.message.UTF8String);
  CHECK(result.levels.count == 8 && result.sampleRate == 8000, "memory count %lu rate %f", (unsigned long)result.levels.count, result.sampleRate);
  for (NSUInteger i = 0; i < result.levels.count; i++) {
    float expected = i < 4 ? 0.5f : 0.25f;
    CHECK(std::fabs(result.levels[i].floatValue - expected) < 0.01, "memory level %lu = %f, expected %f", (unsigned long)i, result.levels[i].floatValue, expected);
  }
  // No content type: sniffed from the bytes (RIFF/WAVE).
  AstryxAudioLevelsResult *sniffed = [[[AstryxAudioLevelsReader alloc] initWithSlices:slices contentType:@"" perSamples:1024 chunkLevels:0] readWithChunk:nil];
  CHECK(sniffed.reason.length == 0 && sniffed.levels.count == 8, "sniffed %s %lu", sniffed.reason.UTF8String, (unsigned long)sniffed.levels.count);

  // A compressed file (AAC in MPEG-4), 3 s, sniffed: a level per 1,024 frames as from its file.
  NSURL *aac = TempURL(@"memory-tone.m4a");
  [NSFileManager.defaultManager removeItemAtURL:aac error:nil];
  @autoreleasepool {
    NSError *error = nil;
    AVAudioFile *file = [[AVAudioFile alloc] initForWriting:aac
                                                   settings:@{AVFormatIDKey : @(kAudioFormatMPEG4AAC), AVSampleRateKey : @44100, AVNumberOfChannelsKey : @1}
                                               commonFormat:AVAudioPCMFormatFloat32
                                                interleaved:NO
                                                      error:&error];
    CHECK(file != nil, "aac writer %s", error.localizedDescription.UTF8String);
    AVAudioPCMBuffer *buffer = [[AVAudioPCMBuffer alloc] initWithPCMFormat:file.processingFormat frameCapacity:44100];
    for (int second = 0; second < 3; second++) {
      for (AVAudioFrameCount i = 0; i < 44100; i++) buffer.floatChannelData[0][i] = 0.5f * (float)sin(2 * M_PI * 440.0 * (double)i / 44100.0);
      buffer.frameLength = 44100;
      [file writeFromBuffer:buffer error:&error];
    }
  }
  AstryxAudioLevelsResult *fromFile = [[[AstryxAudioLevelsReader alloc] initWithURL:aac perSamples:1024 chunkLevels:0] readWithChunk:nil];
  NSArray<NSData *> *aacSlices = Slices(aac, 4);
  [NSFileManager.defaultManager removeItemAtURL:aac error:nil];
  NSSet<NSString *> *before = DiskState();
  NSSet<NSString *> *openBefore = WritableOpenFiles();
  NSMutableSet<NSString *> *openedForWrite = [NSMutableSet new];
  NSMutableArray<NSNumber *> *chunked = [NSMutableArray new];
  AstryxAudioLevelsResult *fromMemory = [[[AstryxAudioLevelsReader alloc] initWithSlices:aacSlices contentType:@"" perSamples:1024 chunkLevels:1] readWithChunk:^(NSArray<NSNumber *> *levels, double fraction) {
    [chunked addObjectsFromArray:levels];
    [openedForWrite unionSet:WritableOpenFiles()];
  }];
  [openedForWrite unionSet:WritableOpenFiles()];
  [openedForWrite minusSet:openBefore];
  NSSet<NSString *> *after = DiskState();
  CHECK(fromFile.reason.length == 0 && fromMemory.reason.length == 0, "aac %s / %s %s", fromFile.reason.UTF8String, fromMemory.reason.UTF8String, fromMemory.message.UTF8String);
  [chunked addObjectsFromArray:fromMemory.levels];
  CHECK(fromMemory.count == fromFile.count && chunked.count == fromFile.levels.count && fromFile.count > 100, "aac memory %lu vs file %lu", (unsigned long)fromMemory.count, (unsigned long)fromFile.count);
  BOOL same = chunked.count == fromFile.levels.count;
  for (NSUInteger i = 0; same && i < chunked.count; i++) same = std::fabs(chunked[i].floatValue - fromFile.levels[i].floatValue) < 0.0001;
  CHECK(same, "aac levels from memory differ from the file's");
  // No temp file: nothing appeared or changed on disk while the memory read ran.
  NSMutableSet<NSString *> *added = [after mutableCopy];
  [added minusSet:before];
  CHECK(added.count == 0, "no temp file: the memory read wrote %s", added.description.UTF8String);
  CHECK(openedForWrite.count == 0, "no temp file: the memory read opened %s for writing", openedForWrite.description.UTF8String);
  fprintf(stderr, "no temp file: no file opened for writing during the read (sampled at each of %lu chunks), %lu own cache/temp entries unchanged\n", (unsigned long)chunked.count, (unsigned long)after.count);
}

static void TestBytesLargeNoSecondCopy(void)
{
  // A 40 MB WAV (about 42 minutes at 8 kHz mono, 16-bit) read from memory in the wrapper's 768 KiB slices: the read
  // must not buffer a second copy of the file (the loader answers each request with at most a 4 MiB window).
  const AVAudioFramePosition frames = (AVAudioFramePosition)20 * 1000 * 1000;
  NSURL *url = WriteTone(@"memory-large.wav", 8000, 1, frames, ^float(AVAudioFramePosition frame, AVAudioChannelCount channel) {
    return 0.4f * (float)sin(2 * M_PI * 220.0 * (double)frame / 8000.0);
  });
  NSData *whole = [NSData dataWithContentsOfURL:url];
  [NSFileManager.defaultManager removeItemAtURL:url error:nil];
  NSMutableArray<NSData *> *slices = [NSMutableArray new];
  for (NSUInteger offset = 0; offset < whole.length; offset += 768 * 1024) {
    [slices addObject:[whole subdataWithRange:NSMakeRange(offset, MIN((NSUInteger)768 * 1024, whole.length - offset))]];
  }
  whole = nil;
  uint64_t before = Footprint();
  __block uint64_t peak = before;
  AstryxAudioLevelsResult *result = [[[AstryxAudioLevelsReader alloc] initWithSlices:slices contentType:@"audio/wav" perSamples:1024 chunkLevels:256] readWithChunk:^(NSArray<NSNumber *> *levels, double fraction) {
    peak = MAX(peak, Footprint());
  }];
  peak = MAX(peak, Footprint());
  NSUInteger expected = (NSUInteger)((frames + 1023) / 1024);
  CHECK(result.reason.length == 0 && result.count == expected, "large memory count %lu, expected %lu (%s %s)", (unsigned long)result.count, (unsigned long)expected, result.reason.UTF8String, result.message.UTF8String);
  double growthMB = (double)(peak > before ? peak - before : 0) / (1024.0 * 1024.0);
  fprintf(stderr, "large memory read: %lu levels from %lu slices, footprint growth %.1f MB (input %.1f MB)\n", (unsigned long)result.count, (unsigned long)slices.count, growthMB, (double)frames * 2 / (1024.0 * 1024.0));
  CHECK(growthMB < 24, "footprint grew %.1f MB reading 38 MB from memory (a second copy?)", growthMB);
}

static void TestBytesBadAndCancel(void)
{
  AstryxAudioLevelsResult *empty = [[[AstryxAudioLevelsReader alloc] initWithSlices:@[] contentType:@"" perSamples:1024 chunkLevels:0] readWithChunk:nil];
  CHECK([empty.reason isEqualToString:@"bad-source"], "empty %s", empty.reason.UTF8String);
  AstryxAudioLevelsResult *garbage = [[[AstryxAudioLevelsReader alloc] initWithSlices:@[ [@"not audio at all" dataUsingEncoding:NSUTF8StringEncoding] ] contentType:@"audio/mp4" perSamples:1024 chunkLevels:0] readWithChunk:nil];
  CHECK([garbage.reason isEqualToString:@"no-audio"] || [garbage.reason isEqualToString:@"decode"] || [garbage.reason isEqualToString:@"bad-source"], "garbage %s", garbage.reason.UTF8String);
  NSURL *url = WriteTone(@"memory-cancel.wav", 8000, 1, 8000 * 10, ^float(AVAudioFramePosition frame, AVAudioChannelCount channel) {
    return 0.3f * (float)sin(2 * M_PI * 200.0 * (double)frame / 8000.0);
  });
  AstryxAudioLevelsReader *reader = [[AstryxAudioLevelsReader alloc] initWithSlices:Slices(url, 2) contentType:@"" perSamples:256 chunkLevels:1];
  [NSFileManager.defaultManager removeItemAtURL:url error:nil];
  __block AstryxAudioLevelsReader *weakReader = reader;
  AstryxAudioLevelsResult *cancelled = [reader readWithChunk:^(NSArray<NSNumber *> *levels, double fraction) {
    [weakReader cancel];
  }];
  CHECK([cancelled.reason isEqualToString:@"cancelled"], "memory cancel %s", cancelled.reason.UTF8String);
  // Type identifiers: MIME first, then the signature.
  CHECK([AstryxAudioLevelsTypeIdentifier(@"audio/mpeg; charset=x", [NSData data]) isEqualToString:@"public.mp3"], "mime");
  uint8_t ftyp[] = {0, 0, 0, 0x20, 'f', 't', 'y', 'p', 'M', '4', 'A', ' '};
  CHECK([AstryxAudioLevelsTypeIdentifier(@"", [NSData dataWithBytes:ftyp length:sizeof ftyp]) isEqualToString:@"com.apple.m4a-audio"], "ftyp");
  uint8_t adts[] = {0xFF, 0xF1, 0x50};
  CHECK([AstryxAudioLevelsTypeIdentifier(@"", [NSData dataWithBytes:adts length:sizeof adts]) isEqualToString:@"public.aac-audio"], "adts");
  uint8_t mp3[] = {0xFF, 0xFB, 0x90};
  CHECK([AstryxAudioLevelsTypeIdentifier(@"", [NSData dataWithBytes:mp3 length:sizeof mp3]) isEqualToString:@"public.mp3"], "mp3");
  CHECK([AstryxAudioLevelsTypeIdentifier(@"", [@"caff...." dataUsingEncoding:NSASCIIStringEncoding]) isEqualToString:@"com.apple.coreaudio-format"], "caf");
}

int main()
{
  @autoreleasepool {
    TestTonePeaks();
    TestMonoMix();
    TestChunksAndCancel();
    TestBadSources();
    TestLongFileFlatMemory();
    TestBytesFromMemory();
    TestBytesBadAndCancel();
    TestBytesLargeNoSecondCopy();
    // Only this run's own directory (astryx-levels-<pid>), by its exact path.
    [NSFileManager.defaultManager removeItemAtURL:TempURL(@"steps.wav").URLByDeletingLastPathComponent error:nil];
  }
  if (failures > 0) {
    fprintf(stderr, "AstryxAudioLevelsTests: %d failure(s)\n", failures);
    return 1;
  }
  printf("AstryxAudioLevelsTests: all scenarios passed\n");
  return 0;
}
