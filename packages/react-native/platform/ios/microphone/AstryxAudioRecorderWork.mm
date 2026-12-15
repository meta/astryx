// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxAudioRecorder on iOS: the microphone recorded to a file (the microphone
// capability; spec src/specs/microphone/NativeAstryxAudioRecorder.ts; the Android twin is
// android/…/microphone/AstryxAudioRecorderModule.kt).
//
// - Engine: an AVAudioEngine whose input node's tap hands each buffer to AstryxAudioRecordingWriter (AAC in .m4a, or
//   16-bit linear PCM in .wav for `format: 'wav'`, converted from the input's format to the requested rate and channels). Pause stops the engine and drops buffers;
//   resume starts it again. The engine's configuration change (the input route changed: a headset in or out) re-installs
//   the tap with the new input format and starts the engine again if it was recording; the state event says `route`.
// - Session: PlayAndRecord (mode default; default to the speaker; Bluetooth input allowed) for the recording; the
//   category, mode and options it found are put back when the recording ends, and the session is deactivated with
//   notify-others (other apps' audio may resume).
// - Permission: AVAudioApplication's record permission (iOS 17+; AVAudioSession's before). `undetermined` / `granted` /
//   `blocked` (iOS has no ask-again state). Without NSMicrophoneUsageDescription nothing is asked (`not-declared`): the
//   system terminates an app that asks without it.
// - Levels: a timer on this module's queue every `levelIntervalMs` reads the writer's window (RMS and peak since the last
//   read) and emits `onLevel`; nothing runs from JavaScript.
// - Interruptions: began → the engine stops, the writer pauses, `paused` + `interruption`; ended → `paused` +
//   `interruption-ended` (the app may resume). Media services reset → the file is finished, `stopped` +
//   `media-services-reset`. The app entering the background → the file is finished and kept, `stopped` + `background`
//   (no background recording in revision 1). A write the disk refuses → finished, `stopped` + `no-space` (else `error`).
// - One recording per process (the audio session is one); a finished recording's result is kept for a later `stop` until
//   `cancel` or the module goes away. Invalidation (a reload) finishes the running recording and keeps its file.
// - A hosted project's runtime: served and self-gated (the project host's tables' "" group, as the crash reports): its
//   `permission` and `start` answer `not-allowed` (the microphone is the app's; no consent point in revision 1).
// - The work is AstryxAudioRecorderWork, which adopts the engine-neutral AstryxAudioRecorderModule
//   (platform/seam/README.md); the Turbo Native Module (AstryxAudioRecorder.mm) converts React Native's requests to the
//   seam's records, forwards them on the work's queue and sends the work's events and results back unchanged.
#import "AstryxAudioRecorderWork.h"
#import "AstryxAudioRecordingWriter.h"

#import <AstryxPlatform/AstryxFilesCache.h>
#import <AstryxPlatform/AstryxStorageNamespace.h>
#import <AVFoundation/AVFoundation.h>
#import <UIKit/UIKit.h>
#import <os/log.h>

static const double kModuleVersion = 1;

static os_log_t AstryxAudioRecorderLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "audio-recorder");
  });
  return log;
}

static NSDictionary *AstryxRecorderFailure(NSString *reason, NSString *message)
{
  return @{@"status" : @"error", @"reason" : reason, @"message" : message ?: @""};
}

static NSDictionary *AstryxRecorderDone(void)
{
  return @{@"status" : @"ok", @"reason" : @"", @"message" : @""};
}

static AstryxAudioRecorderSeamRecorderResult *AstryxRecorderResultOf(NSDictionary *answer)
{
  return [[AstryxAudioRecorderSeamRecorderResult alloc] initWithStatus:answer[@"status"] ?: @"" reason:answer[@"reason"] ?: @"" message:answer[@"message"] ?: @""];
}

static AstryxAudioRecorderSeamRecorderStopResult *AstryxRecorderStopOf(NSDictionary *answer)
{
  return [[AstryxAudioRecorderSeamRecorderStopResult alloc] initWithStatus:answer[@"status"] ?: @""
                                                                    reason:answer[@"reason"] ?: @""
                                                                   message:answer[@"message"] ?: @""
                                                                       uri:answer[@"uri"] ?: @""
                                                                durationMs:[answer[@"durationMs"] doubleValue]
                                                               contentType:answer[@"contentType"] ?: @""
                                                                      size:[answer[@"size"] doubleValue]];
}

static BOOL AstryxMicrophoneUsageDeclared(void)
{
  id purpose = NSBundle.mainBundle.infoDictionary[@"NSMicrophoneUsageDescription"];
  return [purpose isKindOfClass:NSString.class] && [[purpose stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceAndNewlineCharacterSet] length] > 0;
}

#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
static NSString *AstryxMicrophoneState(void)
{
  if (@available(iOS 17.0, *)) {
    switch (AVAudioApplication.sharedInstance.recordPermission) {
      case AVAudioApplicationRecordPermissionGranted: return @"granted";
      case AVAudioApplicationRecordPermissionUndetermined: return @"undetermined";
      case AVAudioApplicationRecordPermissionDenied:
      default: return @"blocked";
    }
  }
  switch (AVAudioSession.sharedInstance.recordPermission) {
    case AVAudioSessionRecordPermissionGranted: return @"granted";
    case AVAudioSessionRecordPermissionUndetermined: return @"undetermined";
    case AVAudioSessionRecordPermissionDenied:
    default: return @"blocked";
  }
}

static void AstryxRequestMicrophone(void (^done)(BOOL granted))
{
  if (@available(iOS 17.0, *)) {
    [AVAudioApplication requestRecordPermissionWithCompletionHandler:done];
    return;
  }
  [AVAudioSession.sharedInstance requestRecordPermission:done];
}

/** PlayAndRecord's options: the speaker (not the earpiece) and Bluetooth headset input. */
static AVAudioSessionCategoryOptions AstryxRecordOptions(void)
{
  return AVAudioSessionCategoryOptionDefaultToSpeaker | AVAudioSessionCategoryOptionAllowBluetooth;
}
#pragma clang diagnostic pop

/** The input in use (`iPhone Microphone`, a headset's name), or ''. */
static NSString *AstryxCurrentInput(void)
{
  return AVAudioSession.sharedInstance.currentRoute.inputs.firstObject.portName ?: @"";
}

/** A recording id as a file-name part: letters, digits, `-` and `_` only (anything else becomes `_`). */
static NSString *AstryxSafeName(NSString *recordingId)
{
  NSMutableString *out = [NSMutableString stringWithCapacity:recordingId.length];
  NSCharacterSet *allowed = [NSCharacterSet characterSetWithCharactersInString:@"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_"];
  for (NSUInteger i = 0; i < recordingId.length; i++) {
    unichar c = [recordingId characterAtIndex:i];
    [out appendString:[allowed characterIsMember:c] ? [NSString stringWithCharacters:&c length:1] : @"_"];
  }
  return out;
}

/** One recording: running (engine set) or finished (result set). */
@interface AstryxRecordingEntry : NSObject
@property (nonatomic, copy) NSString *recordingId;
@property (nonatomic, strong, nullable) AstryxAudioRecordingWriter *writer;
@property (nonatomic, strong, nullable) AVAudioEngine *engine;
@property (nonatomic, strong, nullable) dispatch_source_t levelTimer;
@property (nonatomic) BOOL paused;
@property (nonatomic, copy, nullable) NSDictionary *result;
/** `audio/mp4` (aac) or `audio/wav`. */
@property (nonatomic, copy) NSString *contentType;
@end

@implementation AstryxRecordingEntry
@end

@implementation AstryxAudioRecorderWork {
  NSString * (^_storageNamespace)(void);
  dispatch_queue_t _queue;
  NSMutableDictionary<NSString *, AstryxRecordingEntry *> *_entries;
  /** The running recording (one per process: the audio session is one). */
  AstryxRecordingEntry *_Nullable _active;
  /** The session state found before the recording (put back after it). */
  AVAudioSessionCategory _Nullable _savedCategory;
  AVAudioSessionMode _Nullable _savedMode;
  AVAudioSessionCategoryOptions _savedOptions;
  BOOL _prompting;
}

@synthesize eventSink = _eventSink;

- (instancetype)initWithStorageNamespace:(NSString * (^)(void))storageNamespace
{
  if (self = [super init]) {
    _storageNamespace = [storageNamespace copy];
    _queue = dispatch_queue_create("org.astryx.platform.microphone", DISPATCH_QUEUE_SERIAL);
    _entries = [NSMutableDictionary dictionary];
    NSNotificationCenter *center = NSNotificationCenter.defaultCenter;
    [center addObserver:self selector:@selector(onInterruption:) name:AVAudioSessionInterruptionNotification object:nil];
    [center addObserver:self selector:@selector(onRouteChange:) name:AVAudioSessionRouteChangeNotification object:nil];
    [center addObserver:self selector:@selector(onMediaServicesReset:) name:AVAudioSessionMediaServicesWereResetNotification object:nil];
    [center addObserver:self selector:@selector(onBackground:) name:UIApplicationDidEnterBackgroundNotification object:nil];
  }
  return self;
}

- (dispatch_queue_t)queue
{
  return _queue;
}

- (AstryxAudioRecorderSeamConstants *)constants
{
  return [[AstryxAudioRecorderSeamConstants alloc] initWithVersion:kModuleVersion];
}

- (void)invalidate
{
  // On the work's queue (React Native's method queue for the module).
  [NSNotificationCenter.defaultCenter removeObserver:self];
  if (_active != nil) [self finishActiveWithReason:@"" message:@"" emit:NO];
  [_entries removeAllObjects];
}

#pragma mark - Permission

- (BOOL)isProjectRuntime
{
  return ![_storageNamespace() isEqualToString:@"app"];
}

- (void)permission:(AstryxAudioRecorderSeamRecorderPermissionRequest *)request resolve:(void (^)(AstryxAudioRecorderSeamRecorderPermissionResult *))resolveResult reject:(AstryxSeamReject)reject
{
  void (^resolve)(NSDictionary *) = ^(NSDictionary *answer) {
    resolveResult([[AstryxAudioRecorderSeamRecorderPermissionResult alloc] initWithStatus:answer[@"status"] state:answer[@"state"] hasHardware:[answer[@"hasHardware"] boolValue] reason:answer[@"reason"] message:answer[@"message"]]);
  };
  BOOL ask = request.ask;
  BOOL hasHardware = AVAudioSession.sharedInstance.isInputAvailable;
  NSDictionary * (^answer)(NSString *) = ^NSDictionary *(NSString *state) {
    return @{@"status" : @"ok", @"state" : state, @"hasHardware" : @(hasHardware), @"reason" : @"", @"message" : @""};
  };
  NSDictionary * (^failure)(NSString *, NSString *) = ^NSDictionary *(NSString *reason, NSString *message) {
    return @{@"status" : @"error", @"state" : @"", @"hasHardware" : @(hasHardware), @"reason" : reason, @"message" : message};
  };
  if ([self isProjectRuntime]) return resolve(failure(@"not-allowed", @"A hosted project may not use the microphone"));
  if (!AstryxMicrophoneUsageDeclared()) return resolve(failure(@"not-declared", @"NSMicrophoneUsageDescription is not declared; opt the microphone capability in"));
  NSString *state = AstryxMicrophoneState();
  if (!ask || ![state isEqualToString:@"undetermined"]) return resolve(answer(state));
  if (_prompting) return resolve(failure(@"busy", @"A permission prompt is already showing"));
  _prompting = YES;
  __weak __typeof(self) weakSelf = self;
  AstryxRequestMicrophone(^(BOOL granted) {
    __typeof(self) strongSelf = weakSelf;
    if (strongSelf != nil) {
      dispatch_async(strongSelf->_queue, ^{
        strongSelf->_prompting = NO;
      });
    }
    resolve(answer(granted ? @"granted" : @"blocked"));
  });
}

#pragma mark - Recording

- (void)start:(AstryxAudioRecorderSeamRecorderStartRequest *)request resolve:(void (^)(AstryxAudioRecorderSeamRecorderStartResult *))resolveResult reject:(AstryxSeamReject)reject
{
  void (^resolve)(NSDictionary *) = ^(NSDictionary *answer) {
    resolveResult([[AstryxAudioRecorderSeamRecorderStartResult alloc] initWithStatus:answer[@"status"] reason:answer[@"reason"] message:answer[@"message"] uri:answer[@"uri"] contentType:answer[@"contentType"] input:answer[@"input"]]);
  };
  NSString *recordingId = request.recordingId ?: @"";
  NSString *format = request.format ?: @"";
  double sampleRate = request.sampleRate;
  double channels = request.channels;
  double bitRate = request.bitRate;
  double interval = request.levelIntervalMs;
  NSDictionary * (^failed)(NSString *, NSString *) = ^NSDictionary *(NSString *reason, NSString *message) {
    return @{@"status" : @"error", @"reason" : reason, @"message" : message, @"uri" : @"", @"contentType" : @"", @"input" : @""};
  };
  if ([self isProjectRuntime]) return resolve(failed(@"not-allowed", @"A hosted project may not use the microphone"));
  if (recordingId.length == 0) return resolve(failed(@"invalid-option", @"A recordingId"));
  BOOL wav = [format isEqualToString:@"wav"];
  if (!wav && ![format isEqualToString:@"aac"]) return resolve(failed(@"invalid-option", @"format: aac or wav"));
  if (!(sampleRate >= 8000 && sampleRate == floor(sampleRate))) return resolve(failed(@"invalid-option", @"sampleRate: a whole number of Hz from 8000"));
  if (channels != 1 && channels != 2) return resolve(failed(@"invalid-option", @"channels: 1 or 2"));
  if (!wav && !(bitRate >= 8000 && bitRate == floor(bitRate))) return resolve(failed(@"invalid-option", @"bitRate: a whole number from 8000"));
  if (!(interval == 0 || interval >= 16)) return resolve(failed(@"invalid-option", @"levelIntervalMs: 0, or 16 or more"));
  if (_entries[recordingId] != nil) return resolve(failed(@"invalid-option", @"That recordingId was used"));
  if (_active != nil) return resolve(failed(@"busy", @"Another recording is running"));
  if (!AstryxMicrophoneUsageDeclared()) return resolve(failed(@"not-declared", @"NSMicrophoneUsageDescription is not declared; opt the microphone capability in"));
  if (![AstryxMicrophoneState() isEqualToString:@"granted"]) return resolve(failed(@"not-granted", @"The microphone permission is not granted"));
  AVAudioSession *session = AVAudioSession.sharedInstance;
  if (!session.isInputAvailable) return resolve(failed(@"no-input", @"No microphone"));

  NSString *ns = _storageNamespace();
  NSURL *directory = AstryxFilesCacheDirectoryForNamespace(ns);
  NSError *error = nil;
  if (![NSFileManager.defaultManager createDirectoryAtURL:directory withIntermediateDirectories:YES attributes:nil error:&error]) {
    return resolve(failed(AstryxAudioRecorderIsNoSpace(error) ? @"no-space" : @"io", error.localizedDescription ?: @"The cache folder could not be created"));
  }
  NSURL *url = [directory URLByAppendingPathComponent:[NSString stringWithFormat:@"recording-%@.%@", AstryxSafeName(recordingId), wav ? @"wav" : @"m4a"]];
  NSString *contentType = wav ? @"audio/wav" : @"audio/mp4";

  // The session: PlayAndRecord for the recording; what was there is put back when it ends.
  _savedCategory = session.category;
  _savedMode = session.mode;
  _savedOptions = session.categoryOptions;
  if (![session setCategory:AVAudioSessionCategoryPlayAndRecord mode:AVAudioSessionModeDefault options:AstryxRecordOptions() error:&error] || ![session setActive:YES error:&error]) {
    [self restoreSession];
    return resolve(failed(@"no-input", error.localizedDescription ?: @"The audio session could not record"));
  }

  AstryxAudioRecordingWriter *writer = [[AstryxAudioRecordingWriter alloc] initWithURL:url format:wav ? @"wav" : @"aac" sampleRate:sampleRate channels:(NSUInteger)channels bitRate:(NSUInteger)bitRate error:&error];
  if (writer == nil) {
    [self restoreSession];
    return resolve(failed(AstryxAudioRecorderIsNoSpace(error) ? @"no-space" : @"io", error.localizedDescription ?: @"The file could not be created"));
  }
  AstryxRecordingEntry *entry = [AstryxRecordingEntry new];
  entry.recordingId = recordingId;
  entry.contentType = contentType;
  entry.writer = writer;
  entry.engine = [AVAudioEngine new];
  if (![self startEngineFor:entry error:&error]) {
    [writer cancel];
    [self restoreSession];
    return resolve(failed(@"no-input", error.localizedDescription ?: @"The input could not start"));
  }
  [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(onEngineConfigurationChange:) name:AVAudioEngineConfigurationChangeNotification object:entry.engine];
  _entries[recordingId] = entry;
  _active = entry;
  if (interval > 0) [self startLevelsFor:entry intervalMs:interval];
  resolve(@{@"status" : @"ok", @"reason" : @"", @"message" : @"", @"uri" : url.absoluteString, @"contentType" : contentType, @"input" : AstryxCurrentInput()});
}

/** Installs the tap at the input's current format and starts the engine. */
- (BOOL)startEngineFor:(AstryxRecordingEntry *)entry error:(NSError **)error
{
  AVAudioEngine *engine = entry.engine;
  AVAudioInputNode *input = engine.inputNode;
  AVAudioFormat *format = [input outputFormatForBus:0];
  if (format.sampleRate <= 0 || format.channelCount == 0) {
    if (error != NULL) *error = [NSError errorWithDomain:NSOSStatusErrorDomain code:-1 userInfo:@{NSLocalizedDescriptionKey : @"The input has no format (no microphone?)"}];
    return NO;
  }
  [input removeTapOnBus:0];
  AstryxAudioRecordingWriter *writer = entry.writer;
  __weak __typeof(self) weakSelf = self;
  NSString *recordingId = entry.recordingId;
  [input installTapOnBus:0
              bufferSize:4096
                  format:format
                   block:^(AVAudioPCMBuffer *buffer, AVAudioTime *when) {
                     if (![writer appendBuffer:buffer]) {
                       __typeof(self) strongSelf = weakSelf;
                       if (strongSelf == nil) return;
                       dispatch_async(strongSelf->_queue, ^{
                         [strongSelf writeFailedFor:recordingId];
                       });
                     }
                   }];
  [engine prepare];
  if (![engine startAndReturnError:error]) {
    [input removeTapOnBus:0];
    return NO;
  }
  return YES;
}

- (void)startLevelsFor:(AstryxRecordingEntry *)entry intervalMs:(double)interval
{
  dispatch_source_t timer = dispatch_source_create(DISPATCH_SOURCE_TYPE_TIMER, 0, 0, _queue);
  uint64_t nanos = (uint64_t)(interval * NSEC_PER_MSEC);
  dispatch_source_set_timer(timer, dispatch_time(DISPATCH_TIME_NOW, (int64_t)nanos), nanos, nanos / 10);
  __weak __typeof(self) weakSelf = self;
  __weak AstryxRecordingEntry *weakEntry = entry;
  dispatch_source_set_event_handler(timer, ^{
    __typeof(self) strongSelf = weakSelf;
    AstryxRecordingEntry *current = weakEntry;
    if (strongSelf == nil || current == nil || current.paused || current.writer == nil) return;
    AstryxAudioRecorderLevels levels = [current.writer takeLevels];
    if (!levels.fresh) return;
    [strongSelf.eventSink onLevel:current.recordingId
                            level:AstryxAudioRecorderUnitLevel(levels.averageDb)
                             peak:AstryxAudioRecorderUnitLevel(levels.peakDb)
                               db:levels.averageDb
                       durationMs:current.writer.durationMs];
  });
  entry.levelTimer = timer;
  dispatch_resume(timer);
}

- (void)emitState:(NSString *)state for:(AstryxRecordingEntry *)entry reason:(NSString *)reason message:(NSString *)message
{
  NSDictionary *result = entry.result;
  BOOL stopped = [state isEqualToString:@"stopped"] && result != nil;
  [_eventSink onState:entry.recordingId
                state:state
               reason:reason
              message:message ?: @""
           durationMs:result != nil ? [result[@"durationMs"] doubleValue] : entry.writer.durationMs
                input:AstryxCurrentInput()
                  uri:stopped ? result[@"uri"] : @""
          contentType:stopped ? entry.contentType : @""
                 size:stopped ? [result[@"size"] doubleValue] : 0];
}

/** Stops the engine and the levels (the writer stays open). On the queue. */
- (void)haltEngineFor:(AstryxRecordingEntry *)entry
{
  if (entry.levelTimer != nil) {
    dispatch_source_cancel(entry.levelTimer);
    entry.levelTimer = nil;
  }
  if (entry.engine != nil) {
    [NSNotificationCenter.defaultCenter removeObserver:self name:AVAudioEngineConfigurationChangeNotification object:entry.engine];
    [entry.engine.inputNode removeTapOnBus:0];
    [entry.engine stop];
    entry.engine = nil;
  }
}

/** Finishes the running recording, keeps its file and result, puts the session back; emits `stopped` with `reason` unless `emit` is NO. */
- (NSDictionary *)finishActiveWithReason:(NSString *)reason message:(NSString *)message emit:(BOOL)emit
{
  AstryxRecordingEntry *entry = _active;
  if (entry == nil) return nil;
  [self haltEngineFor:entry];
  double durationMs = entry.writer.durationMs;
  long long size = [entry.writer finish];
  entry.result = @{@"status" : @"ok", @"reason" : @"", @"message" : @"", @"uri" : entry.writer.url.absoluteString, @"durationMs" : @(durationMs), @"contentType" : entry.contentType, @"size" : @(MAX(size, 0LL))};
  entry.writer = nil;
  _active = nil;
  [self restoreSession];
  if (emit) [self emitState:@"stopped" for:entry reason:reason message:message];
  return entry.result;
}

- (void)restoreSession
{
  AVAudioSession *session = AVAudioSession.sharedInstance;
  NSError *error = nil;
  if (_savedCategory != nil) {
    if (![session setCategory:_savedCategory mode:_savedMode ?: AVAudioSessionModeDefault options:_savedOptions error:&error]) {
      os_log_error(AstryxAudioRecorderLog(), "restoring the session category: %{public}@", error.localizedDescription);
    }
  }
  _savedCategory = nil;
  _savedMode = nil;
  [session setActive:NO withOptions:AVAudioSessionSetActiveOptionNotifyOthersOnDeactivation error:nil];
}

- (void)writeFailedFor:(NSString *)recordingId
{
  if (_active == nil || ![_active.recordingId isEqualToString:recordingId]) return;
  NSError *failure = _active.writer.failure;
  BOOL noSpace = AstryxAudioRecorderIsNoSpace(failure);
  os_log_error(AstryxAudioRecorderLog(), "recording write failed: %{public}@", failure.localizedDescription);
  [self finishActiveWithReason:noSpace ? @"no-space" : @"error" message:failure.localizedDescription ?: @"" emit:YES];
}

- (AstryxRecordingEntry *)entryFor:(NSString *)recordingId
{
  return recordingId.length > 0 ? _entries[recordingId] : nil;
}

- (void)pause:(AstryxAudioRecorderSeamRecorderIdRequest *)request resolve:(void (^)(AstryxAudioRecorderSeamRecorderResult *))resolveResult reject:(AstryxSeamReject)reject
{
  void (^resolve)(NSDictionary *) = ^(NSDictionary *answer) {
    resolveResult(AstryxRecorderResultOf(answer));
  };
  AstryxRecordingEntry *entry = [self entryFor:request.recordingId];
  if (entry == nil) return resolve(AstryxRecorderFailure(@"not-found", @"No such recording"));
  if (entry != _active) return resolve(AstryxRecorderFailure(@"invalid-state", @"The recording ended"));
  if (entry.paused) return resolve(AstryxRecorderFailure(@"invalid-state", @"The recording is paused"));
  entry.paused = YES;
  entry.writer.paused = YES;
  [entry.engine pause];
  resolve(AstryxRecorderDone());
}

- (void)resume:(AstryxAudioRecorderSeamRecorderIdRequest *)request resolve:(void (^)(AstryxAudioRecorderSeamRecorderResult *))resolveResult reject:(AstryxSeamReject)reject
{
  void (^resolve)(NSDictionary *) = ^(NSDictionary *answer) {
    resolveResult(AstryxRecorderResultOf(answer));
  };
  AstryxRecordingEntry *entry = [self entryFor:request.recordingId];
  if (entry == nil) return resolve(AstryxRecorderFailure(@"not-found", @"No such recording"));
  if (entry != _active) return resolve(AstryxRecorderFailure(@"invalid-state", @"The recording ended"));
  if (!entry.paused) return resolve(AstryxRecorderFailure(@"invalid-state", @"The recording is not paused"));
  NSError *error = nil;
  // After an interruption the session was deactivated by the system: activate it again first.
  [AVAudioSession.sharedInstance setActive:YES error:nil];
  if (![entry.engine startAndReturnError:&error]) return resolve(AstryxRecorderFailure(@"no-input", error.localizedDescription ?: @"The input could not start"));
  [entry.writer takeLevels];
  entry.paused = NO;
  entry.writer.paused = NO;
  resolve(AstryxRecorderDone());
}

- (void)stop:(AstryxAudioRecorderSeamRecorderIdRequest *)request resolve:(void (^)(AstryxAudioRecorderSeamRecorderStopResult *))resolveResult reject:(AstryxSeamReject)reject
{
  void (^resolve)(NSDictionary *) = ^(NSDictionary *answer) {
    resolveResult(AstryxRecorderStopOf(answer));
  };
  AstryxRecordingEntry *entry = [self entryFor:request.recordingId];
  if (entry == nil) return resolve(@{@"status" : @"error", @"reason" : @"not-found", @"message" : @"No such recording", @"uri" : @"", @"durationMs" : @0, @"contentType" : @"", @"size" : @0});
  if (entry == _active) [self finishActiveWithReason:@"" message:@"" emit:NO];
  resolve(entry.result);
}

- (void)cancel:(AstryxAudioRecorderSeamRecorderIdRequest *)request resolve:(void (^)(AstryxAudioRecorderSeamRecorderResult *))resolveResult reject:(AstryxSeamReject)reject
{
  void (^resolve)(NSDictionary *) = ^(NSDictionary *answer) {
    resolveResult(AstryxRecorderResultOf(answer));
  };
  AstryxRecordingEntry *entry = [self entryFor:request.recordingId];
  if (entry == nil) return resolve(AstryxRecorderFailure(@"not-found", @"No such recording"));
  if (entry == _active) {
    [self haltEngineFor:entry];
    [entry.writer cancel];
    entry.writer = nil;
    _active = nil;
    [self restoreSession];
  } else if (entry.result != nil) {
    [NSFileManager.defaultManager removeItemAtURL:[NSURL URLWithString:entry.result[@"uri"]] error:nil];
  }
  [_entries removeObjectForKey:entry.recordingId];
  resolve(AstryxRecorderDone());
}

#pragma mark - System events

- (void)onInterruption:(NSNotification *)notification
{
  NSUInteger type = [notification.userInfo[AVAudioSessionInterruptionTypeKey] unsignedIntegerValue];
  dispatch_async(_queue, ^{
    AstryxRecordingEntry *entry = self->_active;
    if (entry == nil) return;
    if (type == AVAudioSessionInterruptionTypeBegan) {
      if (entry.paused) return;
      entry.paused = YES;
      entry.writer.paused = YES;
      [entry.engine pause];
      [self emitState:@"paused" for:entry reason:@"interruption" message:@""];
    } else {
      [self emitState:@"paused" for:entry reason:@"interruption-ended" message:@""];
    }
  });
}

- (void)onRouteChange:(NSNotification *)notification
{
  NSUInteger reason = [notification.userInfo[AVAudioSessionRouteChangeReasonKey] unsignedIntegerValue];
  if (reason != AVAudioSessionRouteChangeReasonNewDeviceAvailable && reason != AVAudioSessionRouteChangeReasonOldDeviceUnavailable && reason != AVAudioSessionRouteChangeReasonOverride) return;
  dispatch_async(_queue, ^{
    AstryxRecordingEntry *entry = self->_active;
    if (entry == nil) return;
    [self emitState:entry.paused ? @"paused" : @"recording" for:entry reason:@"route" message:@""];
  });
}

- (void)onEngineConfigurationChange:(NSNotification *)notification
{
  dispatch_async(_queue, ^{
    AstryxRecordingEntry *entry = self->_active;
    if (entry == nil || entry.engine != notification.object) return;
    // The engine stopped itself: the input's format may have changed. Re-install the tap and go on where it was.
    if (entry.paused) return;
    NSError *error = nil;
    if (![self startEngineFor:entry error:&error]) {
      [self finishActiveWithReason:@"error" message:error.localizedDescription ?: @"The input could not restart" emit:YES];
    }
  });
}

- (void)onMediaServicesReset:(NSNotification *)notification
{
  dispatch_async(_queue, ^{
    if (self->_active != nil) [self finishActiveWithReason:@"media-services-reset" message:@"" emit:YES];
  });
}

- (void)onBackground:(NSNotification *)notification
{
  // Revision 1 records only in the foreground: the file is finished and kept. The work runs inside a background task so
  // the file's last packets and header are written before the app is suspended.
  __block UIBackgroundTaskIdentifier task = [UIApplication.sharedApplication beginBackgroundTaskWithName:@"AstryxAudioRecorder.finish"
                                                                                         expirationHandler:^{
                                                                                           [UIApplication.sharedApplication endBackgroundTask:task];
                                                                                           task = UIBackgroundTaskInvalid;
                                                                                         }];
  dispatch_async(_queue, ^{
    if (self->_active != nil) [self finishActiveWithReason:@"background" message:@"" emit:YES];
    dispatch_async(dispatch_get_main_queue(), ^{
      if (task != UIBackgroundTaskInvalid) [UIApplication.sharedApplication endBackgroundTask:task];
      task = UIBackgroundTaskInvalid;
    });
  });
}

@end
