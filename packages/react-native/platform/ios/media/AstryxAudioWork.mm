// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxAudio: the audio TurboModule behind the library's media seam (`useAudioPlayer`,
// `AudioPlayer`). Lab code: not a support claim. Spec: src/specs/NativeAstryxAudio.ts; JavaScript engine:
// src/media/audio.ts.
//
// - The work is AstryxAudioWork, which adopts the engine-neutral AstryxAudioModule (platform/seam/README.md); the Turbo
//   Native Module (AstryxAudio.mm) converts React Native's requests to the seam's records, forwards them and
//   sends the work's events and results back as the payloads below.
// - One AVPlayer per player id. State reaches JavaScript through the `onState` event: on every change (the item's
//   status, the player's timeControlStatus, the end, a seek, a rate change) and every 0.25 s while playing.
// - The shared AVAudioSession takes the playback category on the first open (sound with the silent switch on, as a
//   media app does) and becomes active on the first play.
// - Interruptions (a call, another app's audio): the system pauses the player; this reports `reason: interruption`
//   and resumes when the interruption ends with AVAudioSessionInterruptionOptionShouldResume (unless the player was
//   opened with `resumesAfterInterruption: false`). A route change that loses the output (headphones unplugged,
//   AVAudioSessionRouteChangeReasonOldDeviceUnavailable): AVPlayer pauses; this reports `reason: route` and does not
//   resume (Apple's guidance).
// - Audio mode (feature `audio-mode`): `setAudioMode` sets the process's session policy, kept process-wide (last call
//   wins) and applied at once and on every later open: play-and-record when recording or the earpiece is asked for
//   (default-to-speaker unless the earpiece is, Bluetooth A2DP output allowed), else playback when it plays in silent
//   mode, else solo-ambient (`doNotMix`) or ambient; `duckOthers` / `mixWithOthers` are the category's options (the
//   ambient category always mixes and cannot duck). `onSession` reports interruptions (began, ended with
//   shouldResume), route changes (a device in or out, an override) with the new output, and a media-services reset,
//   after which every player of this runtime is rebuilt from its open request, paused where it was. `getOutput`
//   answers the current output.
// - Queue (feature `queue`): a player holds an ordered list of items on its one AVPlayer (so the Now Playing claim,
//   the video view and the registry keep the same player): an item that ends moves to the next (with `repeatMode: all`
//   the first after the last; `one` is the item loop, `isLooping`), `skipTo` / `next` / `previous` (back to the start
//   when more than 3 s in, as the system players do) replace the current item and keep playing if it played, and
//   `setNowPlaying` rewrites the current item's words. Now Playing shows the queue index and count; `remoteControls`
//   picks the card's ±skip buttons or its previous / next track buttons (`auto`: track buttons when the queue has more
//   than one item).
// - Background: with `background` the host's UIBackgroundModes `audio` (Info.plist) keeps the player going locked or in
//   the background; a player opened without it pauses when the app enters the background (`reason: background`).
// - Now Playing: the `nowPlaying` player that last started (in any runtime) owns MPNowPlayingInfoCenter (title, artist,
//   album, artwork, duration, elapsed time, rate) and receives MPRemoteCommandCenter's play, pause, toggle, skip
//   ±skipInterval, scrubbing and rate commands (lock screen, Control Center, Dynamic Island, headphones, CarPlay).
//   Closing it hands the card to the `nowPlaying` player that started last among those still open, else clears it.
// - Runtimes: one module instance serves each runtime (the app's, and each project an embedder runs), but the players'
//   index, the Now Playing card, the remote-command targets and the audio session are one per process
//   (AstryxAudioRegistry.h). The targets are installed once per process and dispatch through the registry to the
//   current claim's module; a module's invalidation closes only its own players and claims, and the session is
//   deactivated only when no runtime has an open player — so a namespaced runtime's teardown never takes the app's
//   lock-screen controls away.
// - Video (version 2, `video`): AstryxVideoView renders the player by id (AstryxAudioRegistry.h); while picture in
//   picture shows it, leaving the app does not pause it.
// - Volume, mute and loop (version 3): `volume` (0–1, held inside) and `isMuted` are AVPlayer's own, kept
//   apart so unmuting restores the volume; `isLooping` sets the action at the item's end to none and seeks the item back
//   to the start when it ends, so a looping player never reports `ended` (AstryxMediaControls.h holds the rules). Each
//   arrives with the open request and through `setVolume`/`setMuted`/`setLooping`; every state event carries the three.
// - Peak levels (version 4): `levels` reads a local file off the main thread (a utility queue;
//   AstryxAudioLevels.h: AVAssetReader to float PCM, each frame at its loudest channel, one peak per `perSamples` frames, no size cap,
//   memory in proportion to the output); `progress` streams chunks through `onLevels`; `cancelLevels` and the module's
//   invalidation stop reads. Remote URLs are refused `bad-source`; a namespaced runtime reads only files it may read
//   (AstryxNamespaceMayReadFile), as `open` plays them.
// - Levels of in-memory bytes (version 5): `appendLevelsBytes` decodes each base64 slice into this
//   module's memory under its request id (never a file); `levels` with `bytes: true` hands those slices to the reader
//   (an AVURLAsset whose resource loader serves them) and lets go of them; `cancelLevels` and invalidation free staged
//   slices too. A namespaced runtime stages only bytes it already holds (each runtime has its own module and staging).
#import "AstryxAudioLevels.h"
#import "AstryxAudioWork.h"
#import "AstryxAudioRegistry.h"
#import "AstryxMediaControls.h"
#import "AstryxMediaTracks.h"
#import "AstryxMediaCache.h"
#import "AstryxFairPlay.h"
#import <AstryxPlatform/AstryxLogRedaction.h>
#import <AstryxPlatform/AstryxProjectNetworking.h>
#import <AstryxPlatform/AstryxStorageNamespace.h>

#import <AVFoundation/AVFoundation.h>
#import <ImageIO/ImageIO.h>
#import <MediaPlayer/MediaPlayer.h>
#import <UIKit/UIKit.h>
#import <os/log.h>

static const int kModuleVersion = 1;

/** Levels per `onLevels` chunk (or every 0.25 s, whichever comes first). */
static const NSUInteger kLevelsChunk = 2048;

static void *const kAstryxAudioKVO = (void *)&kAstryxAudioKVO;

/** Installs the process's remote-command targets once (see "Now Playing and remote commands"). */
static void AstryxAudioInstallRemoteCommands(void);

static os_log_t AstryxAudioLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "audio");
  });
  return log;
}

static double AstryxSeconds(CMTime time)
{
  double seconds = CMTimeGetSeconds(time);
  return isfinite(seconds) && seconds > 0 ? seconds : 0;
}

@interface AstryxAudioEntry : NSObject
@property (nonatomic, copy) NSString *playerId;
@property (nonatomic, strong) AVPlayer *player;
@property (nonatomic, strong, nullable) id timeObserver;
@property (nonatomic, copy) NSString *title;
@property (nonatomic, copy) NSString *artist;
@property (nonatomic, copy) NSString *album;
@property (nonatomic, strong, nullable) UIImage *artwork;
@property (nonatomic) BOOL background;
@property (nonatomic) BOOL nowPlaying;
@property (nonatomic) BOOL video;
@property (nonatomic) double rate;
@property (nonatomic) double skipInterval;
/** Version 3: the player's volume (0–1), mute and loop, as applied to `player` (AstryxMediaApplyControls). */
@property (nonatomic) double volume;
@property (nonatomic) BOOL muted;
@property (nonatomic) BOOL looping;
@property (nonatomic) BOOL hasPlayed;
@property (nonatomic) BOOL ended;
@property (nonatomic) BOOL resumeAfterInterruption;
/** Feature `audio-mode`: resume on its own when an interruption ends and the system allows it (default YES). */
@property (nonatomic) BOOL resumesAfterInterruption;
/** The request it was opened with: a media-services reset rebuilds the player from it. */
@property (nonatomic, strong) AstryxAudioSeamOpenRequest *openRequest;
/** Feature `queue`: the items in order (one for a single source) and the current one's index. */
@property (nonatomic, copy) NSArray<AstryxAudioSeamQueueItem *> *queue;
@property (nonatomic) NSInteger index;
/** Feature `queue`: back to the first item after the last (`repeatMode: all`; `one` is `looping`). */
@property (nonatomic) BOOL repeatAll;
/** Feature `queue`: `seek`, `track` or `auto`. */
@property (nonatomic, copy) NSString *remoteControls;
/** The artwork URI being shown or loaded (a late load for an item no longer current is dropped). */
@property (nonatomic, copy, nullable) NSString *artworkUri;
/** Playing was asked for (play, a remote play, a resume) and not since paused, ended or torn down. */
@property (nonatomic) BOOL wantsPlay;
@property (nonatomic, copy) NSString *reason;
@property (nonatomic, copy) NSString *lastSent;
/** A mid-stream failure (AVPlayerItemFailedToPlayToEndTime): `error` until the next play. */
@property (nonatomic, copy, nullable) NSString *failure;
/** What Now Playing last showed (status, duration, rate, artwork): rewritten only when it changes. */
@property (nonatomic, copy, nullable) NSString *nowPlayingKey;
/** Feature `stream-type`: the open request's contentType (`hls` overrides the type on iOS 17+). */
@property (nonatomic, copy, nullable) NSString *contentType;
/** Feature `max-bitrate`: the current item's preferredPeakBitRate (0: none). */
@property (nonatomic) double maxBitrate;
/** Feature `tracks`: the current item's caption and audio tracks. */
@property (nonatomic, strong, nullable) AstryxMediaTracks *tracks;
/** Feature `cache`: items come from the app's media cache (app runtime only). */
@property (nonatomic) BOOL cache;
/** Feature `forward-buffer`: preferredForwardBufferDuration (0: the platform's choice). */
@property (nonatomic) double forwardBuffer;
/** Feature `drm`: FairPlay for this player's items (iOS has no Widevine or ClearKey). */
@property (nonatomic, strong, nullable) AstryxFairPlay *fairPlay;
@end

@implementation AstryxAudioEntry
@end

static AstryxAudioSeamResult *AstryxAudioResult(BOOL ok, NSString *reason, NSString *message)
{
  return [[AstryxAudioSeamResult alloc] initWithOk:ok reason:reason ?: @"" message:message ?: @""];
}

static AstryxAudioSeamLevelsResult *AstryxAudioLevelsAnswer(NSDictionary *answer)
{
  return [[AstryxAudioSeamLevelsResult alloc] initWithStatus:answer[@"status"] ?: @""
                                                      reason:answer[@"reason"] ?: @""
                                                     message:answer[@"message"] ?: @""
                                                      levels:answer[@"levels"] ?: @[]
                                                  sampleRate:[answer[@"sampleRate"] doubleValue]
                                                       count:[answer[@"count"] doubleValue]];
}

static AstryxAudioSeamLevelsBytesResult *AstryxAudioBytesAnswer(NSString *status, NSString *reason, NSString *message)
{
  return [[AstryxAudioSeamLevelsBytesResult alloc] initWithStatus:status reason:reason message:message];
}

/** Feature `audio-mode`: the process's audio policy (main queue; nil = the playback category with no options). */
static AstryxAudioSeamModeRequest *_Nullable gAstryxAudioMode;
/** Bumped on each `setAudioMode`, so every runtime's work applies the new policy at its next open. */
static NSUInteger gAstryxAudioModeGeneration;

/** The session category and options a mode asks for; NO for an unknown interruption mode. */
static BOOL AstryxAudioSessionFor(AstryxAudioSeamModeRequest *_Nullable mode, AVAudioSessionCategory *category, AVAudioSessionCategoryOptions *options)
{
  *category = AVAudioSessionCategoryPlayback;
  *options = 0;
  if (mode == nil) return YES;
  NSString *interruption = mode.interruptionMode ?: @"";
  AVAudioSessionCategoryOptions mixing = 0;
  if ([interruption isEqualToString:@"duckOthers"]) {
    mixing = AVAudioSessionCategoryOptionDuckOthers;
  } else if ([interruption isEqualToString:@"mixWithOthers"]) {
    mixing = AVAudioSessionCategoryOptionMixWithOthers;
  } else if (![interruption isEqualToString:@"doNotMix"]) {
    return NO;
  }
  if (mode.allowsRecording || mode.routesThroughEarpiece) {
    *category = AVAudioSessionCategoryPlayAndRecord;
    *options = mixing | AVAudioSessionCategoryOptionAllowBluetoothA2DP | (mode.routesThroughEarpiece ? 0 : AVAudioSessionCategoryOptionDefaultToSpeaker);
  } else if (mode.playsInSilentMode) {
    *options = mixing;
  } else {
    // The Ring/Silent switch silences these; ambient always mixes with other audio and takes no ducking option.
    *category = mixing == 0 ? AVAudioSessionCategorySoloAmbient : AVAudioSessionCategoryAmbient;
  }
  return YES;
}

/** `kind` of an output port (AudioOutput.kind). */
static NSString *AstryxAudioOutputKind(AVAudioSessionPort port)
{
  if ([port isEqualToString:AVAudioSessionPortBuiltInSpeaker]) return @"speaker";
  if ([port isEqualToString:AVAudioSessionPortBuiltInReceiver]) return @"earpiece";
  if ([port isEqualToString:AVAudioSessionPortHeadphones] || [port isEqualToString:AVAudioSessionPortHeadsetMic] || [port isEqualToString:AVAudioSessionPortLineOut]) return @"headphones";
  if ([port isEqualToString:AVAudioSessionPortBluetoothA2DP] || [port isEqualToString:AVAudioSessionPortBluetoothHFP] || [port isEqualToString:AVAudioSessionPortBluetoothLE]) return @"bluetooth";
  if ([port isEqualToString:AVAudioSessionPortAirPlay]) return @"airplay";
  if ([port isEqualToString:AVAudioSessionPortUSBAudio]) return @"usb";
  if ([port isEqualToString:AVAudioSessionPortHDMI]) return @"hdmi";
  if ([port isEqualToString:AVAudioSessionPortCarAudio]) return @"car";
  return @"other";
}

/** The current output: `getOutput`'s answer, whose kind and name also ride every route event. */
static AstryxAudioSeamOutputResult *AstryxAudioCurrentOutput(void)
{
  AVAudioSessionPortDescription *output = AVAudioSession.sharedInstance.currentRoute.outputs.firstObject;
  return [[AstryxAudioSeamOutputResult alloc] initWithStatus:@"ok" reason:@"" message:@"" kind:output != nil ? AstryxAudioOutputKind(output.portType) : @"other" name:output.portName ?: @""];
}

static AstryxAudioSeamModeResult *AstryxAudioModeAnswer(NSString *reason, NSString *message)
{
  return [[AstryxAudioSeamModeResult alloc] initWithStatus:reason.length > 0 ? @"error" : @"ok" reason:reason message:message];
}

/** The repeat mode an entry's loop and repeat-all say (`off`, `one`, `all`). */
static NSString *AstryxAudioRepeatMode(BOOL looping, BOOL repeatAll)
{
  return looping ? @"one" : (repeatAll ? @"all" : @"off");
}

/** Whether the lock screen shows previous / next track buttons for this queue (`remoteControls`). */
static BOOL AstryxAudioTrackControls(NSString *remoteControls, NSUInteger count)
{
  if ([remoteControls isEqualToString:@"track"]) return YES;
  if ([remoteControls isEqualToString:@"seek"]) return NO;
  return count > 1;
}

@interface AstryxAudioWork () <AstryxAudioNowPlayingOwner>
@end

@implementation AstryxAudioWork {
  NSString * (^_storageNamespace)(void);
  NSMutableDictionary<NSString *, AstryxAudioEntry *> *_entries;
  BOOL _sessionConfigured;
  /** The mode generation this work last applied (gAstryxAudioModeGeneration). */
  NSUInteger _sessionGeneration;
  /** Version 4: the reads in flight by request id (main queue). */
  NSMutableDictionary<NSString *, AstryxAudioLevelsReader *> *_levelReads;
  /** Version 5: the bytes staged for a read, by request id, in slices (main queue; memory only). */
  NSMutableDictionary<NSString *, NSMutableArray<NSData *> *> *_levelBytes;
}

@synthesize eventSink = _eventSink;

- (instancetype)initWithStorageNamespace:(NSString * (^)(void))storageNamespace
{
  if (self = [super init]) {
    _storageNamespace = [storageNamespace copy];
    _entries = [NSMutableDictionary new];
    _levelReads = [NSMutableDictionary new];
    _levelBytes = [NSMutableDictionary new];
    NSNotificationCenter *center = NSNotificationCenter.defaultCenter;
    [center addObserver:self selector:@selector(onInterruption:) name:AVAudioSessionInterruptionNotification object:nil];
    [center addObserver:self selector:@selector(onRouteChange:) name:AVAudioSessionRouteChangeNotification object:nil];
    [center addObserver:self selector:@selector(onMediaServicesReset:) name:AVAudioSessionMediaServicesWereResetNotification object:nil];
    [center addObserver:self selector:@selector(onEnterBackground:) name:UIApplicationDidEnterBackgroundNotification object:nil];
    [center addObserver:self selector:@selector(onItemEnded:) name:AVPlayerItemDidPlayToEndTimeNotification object:nil];
    [center addObserver:self selector:@selector(onItemFailedToEnd:) name:AVPlayerItemFailedToPlayToEndTimeNotification object:nil];
    [center addObserver:self selector:@selector(onItemStalled:) name:AVPlayerItemPlaybackStalledNotification object:nil];
  }
  return self;
}

- (void)invalidate
{
  dispatch_async(dispatch_get_main_queue(), ^{
    // Only this runtime's players and claims go (each teardown releases its claim); the remote-command targets are the
    // process's (AstryxAudioInstallRemoteCommands) and another runtime's players keep them.
    for (NSString *playerId in self->_entries.allKeys) {
      [self teardown:playerId];
    }
    for (AstryxAudioLevelsReader *reader in self->_levelReads.allValues) [reader cancel];
    [self->_levelReads removeAllObjects];
    [self->_levelBytes removeAllObjects];
    AstryxAudioRegistry *registry = AstryxAudioRegistry.shared;
    if ([registry releaseNowPlayingOwner:self] && registry.nowPlayingPlayerId == nil) MPNowPlayingInfoCenter.defaultCenter.nowPlayingInfo = nil;
  });
}

- (void)dealloc
{
  [NSNotificationCenter.defaultCenter removeObserver:self];
}

#pragma mark - Seam

- (AstryxAudioSeamConstants *)constants
{
  return [[AstryxAudioSeamConstants alloc] initWithVersion:kModuleVersion];
}

- (BOOL)isBackgroundAvailable
{
  NSArray *modes = [NSBundle.mainBundle objectForInfoDictionaryKey:@"UIBackgroundModes"];
  return [modes isKindOfClass:[NSArray class]] && [modes containsObject:@"audio"];
}

/**
 * `uri` as a URL this runtime may play, or nil with `reason`/`message`: a URL with a scheme, and in a namespaced runtime a
 * file it may read (its temporary directory, its AstryxFiles cache, the app's package: AstryxNamespaceMayReadFile), as on
 * Android (AstryxProjectNetworking.isAllowedLocalUri) and as its file:// fetches.
 */
- (nullable NSURL *)playableURL:(NSString *)uri message:(NSString *_Nullable *_Nonnull)message
{
  NSURL *url = uri.length > 0 ? [NSURL URLWithString:uri] : nil;
  if (url == nil || url.scheme.length == 0) {
    *message = [NSString stringWithFormat:@"Not a URL: %@", uri ?: @""];
    return nil;
  }
  NSString *ns = _storageNamespace();
  if (url.isFileURL && ![ns isEqualToString:@"app"] && !AstryxNamespaceMayReadFile(ns, url)) {
    *message = @"A namespaced runtime plays only its own files";
    return nil;
  }
  return url;
}

/** The queue a request names: its `queue` when it has items, else one item of its own source and words. */
static NSArray<AstryxAudioSeamQueueItem *> *AstryxAudioQueueOf(AstryxAudioSeamOpenRequest *request)
{
  if (request.queue.count > 0) return request.queue;
  return @[ [[AstryxAudioSeamQueueItem alloc] initWithUri:request.uri ?: @"" title:request.title ?: @"" artist:request.artist ?: @"" album:request.album ?: @"" artworkUri:request.artworkUri ?: @""] ];
}

- (void)open:(AstryxAudioSeamOpenRequest *)request
     resolve:(void (^)(AstryxAudioSeamResult *))resolve
      reject:(AstryxSeamReject)reject
{
  NSString *playerId = request.playerId;
  NSArray<AstryxAudioSeamQueueItem *> *queue = AstryxAudioQueueOf(request);
  NSInteger startIndex = request.startIndex != nil ? (NSInteger)request.startIndex.doubleValue : 0;
  if (startIndex < 0 || startIndex >= (NSInteger)queue.count) {
    resolve(AstryxAudioResult(NO, @"error", @"startIndex is outside the queue"));
    return;
  }
  NSString *refusal = nil;
  for (AstryxAudioSeamQueueItem *each in queue) {
    if ([self playableURL:each.uri message:&refusal] == nil) {
      resolve(AstryxAudioResult(NO, @"bad-source", refusal));
      return;
    }
  }
  // Feature `drm`: FairPlay only, with its license and certificate URLs.
  NSString *drmType = request.drmType ?: @"";
  NSURL *licenseURL = request.drmLicenseUri.length > 0 ? [NSURL URLWithString:request.drmLicenseUri] : nil;
  NSURL *certificateURL = request.drmCertificateUri.length > 0 ? [NSURL URLWithString:request.drmCertificateUri] : nil;
  if (drmType.length > 0 && ![drmType isEqualToString:@"fairplay"]) {
    resolve(AstryxAudioResult(NO, @"bad-source", [NSString stringWithFormat:@"%@ plays on Android; iOS plays FairPlay", drmType]));
    return;
  }
  if (drmType.length > 0 && (licenseURL == nil || certificateURL == nil)) {
    resolve(AstryxAudioResult(NO, @"bad-source", @"FairPlay needs drmLicenseUri and drmCertificateUri"));
    return;
  }
  AstryxAudioSeamQueueItem *first = queue[(NSUInteger)startIndex];
  NSString *uri = first.uri;
  NSURL *url = [self playableURL:uri message:&refusal];
  NSString *ns = _storageNamespace();
  [self teardown:playerId];
  // Ids are JavaScript's: one held by another runtime's player (the app's, from a project) is refused, never shadowed.
  if ([AstryxAudioRegistry.shared playerForId:playerId] != nil) {
    resolve(AstryxAudioResult(NO, @"busy", @"That playerId is in use by another runtime"));
    return;
  }
  [self configureSession];

  AstryxAudioEntry *entry = [AstryxAudioEntry new];
  entry.playerId = playerId;
  entry.queue = queue;
  entry.index = startIndex;
  entry.title = first.title ?: @"";
  entry.artist = first.artist ?: @"";
  entry.album = first.album ?: @"";
  entry.background = request.background;
  entry.nowPlaying = request.nowPlaying;
  entry.rate = request.rate > 0 ? request.rate : 1;
  entry.skipInterval = request.skipInterval > 0 ? request.skipInterval : 15;
  entry.video = request.video.boolValue;
  // Version 3's keys; a version-2 JavaScript sends none: full volume, unmuted, once.
  entry.volume = AstryxMediaVolumeClamped(request.volume != nil ? request.volume.doubleValue : 1);
  entry.muted = request.isMuted.boolValue;
  entry.looping = request.isLooping.boolValue || [request.repeatMode isEqualToString:@"one"];
  entry.repeatAll = [request.repeatMode isEqualToString:@"all"];
  entry.remoteControls = request.remoteControls.length > 0 ? request.remoteControls : @"auto";
  entry.resumesAfterInterruption = request.resumesAfterInterruption != nil ? request.resumesAfterInterruption.boolValue : YES;
  entry.openRequest = request;
  entry.reason = @"";
  entry.lastSent = @"";
  entry.contentType = request.contentType;
  entry.maxBitrate = MAX(0, request.maxBitrate.doubleValue);
  // The media cache is the app's: a namespaced runtime's `cache` is ignored.
  entry.cache = request.cache.boolValue && [ns isEqualToString:@"app"];
  entry.forwardBuffer = MAX(0, request.forwardBuffer.doubleValue);
  if (drmType.length > 0) {
    NSMutableDictionary<NSString *, NSString *> *headers = [NSMutableDictionary dictionary];
    for (AstryxAudioSeamHeader *header in request.drmHeaders ?: @[]) headers[header.name] = header.value;
    __weak AstryxAudioWork *weakSelf = self;
    __weak AstryxAudioEntry *weakEntry = entry;
    entry.fairPlay = [[AstryxFairPlay alloc] initWithLicenseURL:licenseURL
                                                 certificateURL:certificateURL
                                                      contentId:request.drmContentId
                                                        headers:headers
                                                         failed:^(NSString *message) {
                                                           AstryxAudioEntry *failed = weakEntry;
                                                           if (failed == nil) return;
                                                           failed.failure = message;
                                                           [weakSelf emit:failed.playerId force:YES];
                                                         }];
  }
  AVPlayerItem *item = [self itemFor:url entry:entry];
  // Spoken word and music alike: the time-pitch algorithm keeps voices natural at 0.75–2×.
  item.audioTimePitchAlgorithm = AVAudioTimePitchAlgorithmTimeDomain;
  entry.player = [AVPlayer playerWithPlayerItem:item];
  entry.player.automaticallyWaitsToMinimizeStalling = YES;
  AstryxMediaApplyControls(entry.player, entry.volume, entry.muted, entry.looping);
  _entries[playerId] = entry;
  [AstryxAudioRegistry.shared addPlayer:entry.player forId:playerId owner:self namespace:ns];

  [entry.player addObserver:self forKeyPath:@"timeControlStatus" options:NSKeyValueObservingOptionNew context:kAstryxAudioKVO];
  [item addObserver:self forKeyPath:@"status" options:NSKeyValueObservingOptionNew context:kAstryxAudioKVO];
  __weak AstryxAudioWork *weakSelf = self;
  entry.timeObserver = [entry.player addPeriodicTimeObserverForInterval:CMTimeMakeWithSeconds(0.25, NSEC_PER_SEC)
                                                                  queue:dispatch_get_main_queue()
                                                             usingBlock:^(CMTime time) {
                                                               [weakSelf emit:playerId force:NO];
                                                             }];
  NSString *artworkUri = first.artworkUri;
  entry.artworkUri = artworkUri;
  if (artworkUri.length > 0) [self loadArtwork:artworkUri forPlayer:playerId namespace:ns];
  // The source as scheme and host only: a media URL may be signed (AstryxLogRedaction.h).
  os_log_debug(AstryxAudioLog(), "open %{public}@ %{public}@ (background %d, nowPlaying %d)", playerId, AstryxLogURL(uri), entry.background, entry.nowPlaying);
  [self emit:playerId force:YES];
  resolve(AstryxAudioResult(YES, @"", @""));
}

- (void)levels:(AstryxAudioSeamLevelsRequest *)request
       resolve:(void (^)(AstryxAudioSeamLevelsResult *))resolveResult
        reject:(AstryxSeamReject)reject
{
  void (^resolve)(NSDictionary *) = ^(NSDictionary *answer) {
    resolveResult(AstryxAudioLevelsAnswer(answer));
  };
  NSString *requestId = [request.requestId copy] ?: @"";
  NSString *uri = request.uri ?: @"";
  double perSamples = request.perSamples;
  BOOL progress = request.progress;
  NSDictionary *(^failure)(NSString *, NSString *) = ^NSDictionary *(NSString *reason, NSString *message) {
    BOOL cancelled = [reason isEqualToString:@"cancelled"];
    return @{@"status" : cancelled ? @"cancelled" : @"error", @"reason" : cancelled ? @"" : reason, @"message" : message ?: @"", @"levels" : @[], @"sampleRate" : @0, @"count" : @0};
  };
  if (!(perSamples >= 1) || perSamples != floor(perSamples) || perSamples > (double)NSUIntegerMax) {
    resolve(failure(@"invalid-option", @"perSamples must be a whole number of 1 or more"));
    return;
  }
  if (_levelReads[requestId] != nil) {
    resolve(failure(@"error", @"That requestId is already reading"));
    return;
  }
  AstryxAudioLevelsReader *reader = nil;
  if (request.bytes.boolValue) {
    // Version 5: the bytes `appendLevelsBytes` staged, handed to the reader (memory only) and let go of here.
    NSArray<NSData *> *slices = [_levelBytes[requestId] copy];
    [_levelBytes removeObjectForKey:requestId];
    if (slices.count == 0) {
      resolve(failure(@"bad-source", @"No bytes were staged for this read"));
      return;
    }
    reader = [[AstryxAudioLevelsReader alloc] initWithSlices:slices contentType:request.contentType ?: @"" perSamples:(NSUInteger)perSamples chunkLevels:progress ? kLevelsChunk : 0];
  }
  NSURL *url = uri.length > 0 ? [NSURL URLWithString:uri] : nil;
  // Local files only (a bundled asset is a file in the app's package): never a remote URL.
  if (reader == nil && (url == nil || !url.isFileURL)) {
    resolve(failure(@"bad-source", @"Levels read only local files and bundled assets"));
    return;
  }
  NSString *ns = _storageNamespace();
  if (reader == nil && ![ns isEqualToString:@"app"] && !AstryxNamespaceMayReadFile(ns, url)) {
    resolve(failure(@"bad-source", @"A namespaced runtime reads only its own files"));
    return;
  }
  if (reader == nil) reader = [[AstryxAudioLevelsReader alloc] initWithURL:url perSamples:(NSUInteger)perSamples chunkLevels:progress ? kLevelsChunk : 0];
  _levelReads[requestId] = reader;
  __weak AstryxAudioWork *weakSelf = self;
  static dispatch_queue_t queue;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    queue = dispatch_queue_create("org.astryx.platform.audio-levels", dispatch_queue_attr_make_with_qos_class(DISPATCH_QUEUE_CONCURRENT, QOS_CLASS_UTILITY, 0));
  });
  dispatch_async(queue, ^{
    AstryxAudioLevelsChunk chunk = nil;
    if (progress) {
      chunk = ^(NSArray<NSNumber *> *levels, double fraction) {
        // Events leave from the main queue, in order (the module's method queue).
        dispatch_async(dispatch_get_main_queue(), ^{
          AstryxAudioWork *strongSelf = weakSelf;
          if (strongSelf == nil || strongSelf->_levelReads[requestId] != reader) return;
          [strongSelf.eventSink onLevels:requestId levels:levels fraction:fraction];
        });
      };
    }
    AstryxAudioLevelsResult *result = [reader readWithChunk:chunk];
    dispatch_async(dispatch_get_main_queue(), ^{
      AstryxAudioWork *strongSelf = weakSelf;
      if (strongSelf != nil && strongSelf->_levelReads[requestId] == reader) [strongSelf->_levelReads removeObjectForKey:requestId];
      if (result.reason.length > 0) {
        resolve(failure(result.reason, result.message));
        return;
      }
      os_log_debug(AstryxAudioLog(), "levels %{public}@: %lu at %.0f Hz", requestId, (unsigned long)result.count, result.sampleRate);
      resolve(@{@"status" : @"ok", @"reason" : @"", @"message" : @"", @"levels" : result.levels, @"sampleRate" : @(result.sampleRate), @"count" : @(result.count)});
    });
  });
}

- (void)cancelLevels:(AstryxAudioSeamLevelsCancelRequest *)request
{
  NSString *requestId = request.requestId;
  if (requestId == nil) return;
  [_levelBytes removeObjectForKey:requestId];
  [_levelReads[requestId] cancel];
}

- (void)appendLevelsBytes:(AstryxAudioSeamLevelsBytesRequest *)request
                  resolve:(void (^)(AstryxAudioSeamLevelsBytesResult *))resolve
                   reject:(AstryxSeamReject)reject
{
  NSString *requestId = [request.requestId copy] ?: @"";
  NSString *base64 = [request.base64 copy] ?: @"";
  __weak AstryxAudioWork *weakSelf = self;
  // The decode runs off the main queue; the staging dictionary is touched on it (the module's method queue).
  dispatch_async(dispatch_get_global_queue(QOS_CLASS_UTILITY, 0), ^{
    NSData *slice = [[NSData alloc] initWithBase64EncodedString:base64 options:0];
    dispatch_async(dispatch_get_main_queue(), ^{
      AstryxAudioWork *strongSelf = weakSelf;
      if (slice == nil || requestId.length == 0 || strongSelf == nil) {
        resolve(AstryxAudioBytesAnswer(@"error", @"bad-source", slice == nil ? @"The slice is not base64" : @"No requestId"));
        return;
      }
      if (strongSelf->_levelReads[requestId] != nil) {
        resolve(AstryxAudioBytesAnswer(@"error", @"bad-source", @"That requestId is already reading"));
        return;
      }
      NSMutableArray<NSData *> *slices = strongSelf->_levelBytes[requestId];
      if (slices == nil) strongSelf->_levelBytes[requestId] = slices = [NSMutableArray new];
      [slices addObject:slice];
      resolve(AstryxAudioBytesAnswer(@"ok", @"", @""));
    });
  });
}

- (void)setAudioMode:(AstryxAudioSeamModeRequest *)request
             resolve:(void (^)(AstryxAudioSeamModeResult *))resolve
              reject:(AstryxSeamReject)reject
{
  // The policy is the process's: only the app's own runtime sets it (a namespaced runtime plays inside the app's policy).
  if (![_storageNamespace() isEqualToString:@"app"]) {
    resolve(AstryxAudioModeAnswer(@"not-allowed", @"A namespaced runtime may not change the app's audio mode"));
    return;
  }
  AVAudioSessionCategory category = nil;
  AVAudioSessionCategoryOptions options = 0;
  if (!AstryxAudioSessionFor(request, &category, &options)) {
    resolve(AstryxAudioModeAnswer(@"invalid-option", @"interruptionMode: doNotMix, duckOthers or mixWithOthers"));
    return;
  }
  NSError *error = nil;
  if (![[AVAudioSession sharedInstance] setCategory:category mode:AVAudioSessionModeDefault options:options error:&error]) {
    resolve(AstryxAudioModeAnswer(@"error", error.localizedDescription ?: @"The audio session refused the mode"));
    return;
  }
  gAstryxAudioMode = request;
  gAstryxAudioModeGeneration += 1;
  _sessionGeneration = gAstryxAudioModeGeneration;
  _sessionConfigured = YES;
  os_log_debug(AstryxAudioLog(), "mode %{public}@ silent %d record %d earpiece %d", request.interruptionMode, request.playsInSilentMode, request.allowsRecording, request.routesThroughEarpiece);
  resolve(AstryxAudioModeAnswer(@"", @""));
}

- (void)getOutput:(void (^)(AstryxAudioSeamOutputResult *))resolve reject:(AstryxSeamReject)reject
{
  resolve(AstryxAudioCurrentOutput());
}

#pragma mark - Queue (feature `queue`)

- (void)setQueue:(AstryxAudioSeamQueueRequest *)request
         resolve:(void (^)(AstryxAudioSeamQueueResult *))resolve
          reject:(AstryxSeamReject)reject
{
  AstryxAudioSeamQueueResult * (^answer)(NSString *, NSString *) = ^(NSString *reason, NSString *message) {
    return [[AstryxAudioSeamQueueResult alloc] initWithStatus:reason.length > 0 ? @"error" : @"ok" reason:reason message:message];
  };
  AstryxAudioEntry *entry = _entries[request.playerId];
  if (entry == nil) return resolve(answer(@"not-found", @"No such player"));
  NSInteger start = (NSInteger)request.startIndex;
  if (request.items.count == 0 || start < 0 || start >= (NSInteger)request.items.count || request.startIndex != floor(request.startIndex)) {
    return resolve(answer(@"invalid-option", @"items: at least one; startIndex: one of them"));
  }
  NSString *refusal = nil;
  for (AstryxAudioSeamQueueItem *each in request.items) {
    if ([self playableURL:each.uri message:&refusal] == nil) return resolve(answer(@"bad-source", refusal));
  }
  entry.queue = request.items;
  [self loadIndex:start forEntry:entry position:request.startPosition];
  resolve(answer(@"", @""));
}

- (void)skipTo:(AstryxAudioSeamSkipRequest *)request
{
  AstryxAudioEntry *entry = _entries[request.playerId];
  NSInteger index = (NSInteger)request.index;
  if (entry == nil || index < 0 || index >= (NSInteger)entry.queue.count) return;
  [self loadIndex:index forEntry:entry position:0];
}

- (void)next:(AstryxAudioSeamPlayerRequest *)request
{
  [self nextOf:_entries[request.playerId]];
}

- (void)previous:(AstryxAudioSeamPlayerRequest *)request
{
  [self previousOf:_entries[request.playerId]];
}

- (void)setRepeatMode:(AstryxAudioSeamRepeatRequest *)request
{
  AstryxAudioEntry *entry = _entries[request.playerId];
  if (entry == nil) return;
  NSString *mode = request.repeatMode ?: @"";
  if (![mode isEqualToString:@"off"] && ![mode isEqualToString:@"one"] && ![mode isEqualToString:@"all"]) return;
  entry.looping = [mode isEqualToString:@"one"];
  entry.repeatAll = [mode isEqualToString:@"all"];
  [self applyControls:entry];
}

- (void)setNowPlaying:(AstryxAudioSeamNowPlayingRequest *)request
{
  AstryxAudioEntry *entry = _entries[request.playerId];
  if (entry == nil) return;
  entry.title = request.title ?: @"";
  entry.artist = request.artist ?: @"";
  entry.album = request.album ?: @"";
  NSMutableArray<AstryxAudioSeamQueueItem *> *queue = [entry.queue mutableCopy];
  AstryxAudioSeamQueueItem *current = queue[(NSUInteger)entry.index];
  queue[(NSUInteger)entry.index] = [[AstryxAudioSeamQueueItem alloc] initWithUri:current.uri title:entry.title artist:entry.artist album:entry.album artworkUri:request.artworkUri ?: @""];
  entry.queue = queue;
  if (![entry.artworkUri ?: @"" isEqualToString:request.artworkUri ?: @""]) {
    entry.artwork = nil;
    entry.artworkUri = request.artworkUri;
    if (request.artworkUri.length > 0) [self loadArtwork:request.artworkUri forPlayer:entry.playerId namespace:_storageNamespace()];
  }
  entry.nowPlayingKey = nil;
  [self emit:entry.playerId force:YES];
}

/** The next item; after the last, the first with repeat-all, else nothing. */
- (void)nextOf:(nullable AstryxAudioEntry *)entry
{
  if (entry == nil) return;
  NSInteger next = entry.index + 1;
  if (next >= (NSInteger)entry.queue.count) {
    if (!entry.repeatAll) return;
    next = 0;
  }
  [self loadIndex:next forEntry:entry position:0];
}

/** Back to the current item's start when more than 3 s in (the system players' rule), else the previous item. */
- (void)previousOf:(nullable AstryxAudioEntry *)entry
{
  if (entry == nil) return;
  NSInteger previous = entry.index - 1;
  if (AstryxSeconds(entry.player.currentTime) > 3 || (previous < 0 && !entry.repeatAll) || entry.queue.count < 2) {
    [self seekEntry:entry to:0];
    return;
  }
  [self loadIndex:previous < 0 ? (NSInteger)entry.queue.count - 1 : previous forEntry:entry position:0];
}

/**
 * Item `index` of the entry's queue on its one AVPlayer (the item's status observer moves with it), its words and
 * artwork on the card, at `position`; it plays on if playing was asked for.
 */
- (void)loadIndex:(NSInteger)index forEntry:(AstryxAudioEntry *)entry position:(double)position
{
  AstryxAudioSeamQueueItem *item = entry.queue[(NSUInteger)index];
  NSString *refusal = nil;
  NSURL *url = [self playableURL:item.uri message:&refusal];
  if (url == nil) return;
  AVPlayerItem *old = entry.player.currentItem;
  if (old != nil) [old removeObserver:self forKeyPath:@"status" context:kAstryxAudioKVO];
  AVPlayerItem *next = [self itemFor:url entry:entry];
  next.audioTimePitchAlgorithm = AVAudioTimePitchAlgorithmTimeDomain;
  [next addObserver:self forKeyPath:@"status" options:NSKeyValueObservingOptionNew context:kAstryxAudioKVO];
  [entry.player replaceCurrentItemWithPlayerItem:next];
  entry.index = index;
  entry.ended = NO;
  entry.failure = nil;
  entry.title = item.title ?: @"";
  entry.artist = item.artist ?: @"";
  entry.album = item.album ?: @"";
  entry.artwork = nil;
  entry.artworkUri = item.artworkUri;
  entry.nowPlayingKey = nil;
  if (item.artworkUri.length > 0) [self loadArtwork:item.artworkUri forPlayer:entry.playerId namespace:_storageNamespace()];
  if (position > 0) [entry.player seekToTime:CMTimeMakeWithSeconds(position, NSEC_PER_SEC) toleranceBefore:kCMTimeZero toleranceAfter:kCMTimeZero];
  if (entry.wantsPlay) [entry.player playImmediatelyAtRate:(float)entry.rate];
  [self emit:entry.playerId force:YES];
}

/**
 * The player item for `url` as the entry asks for it: HLS by declaration (feature `stream-type`; iOS 17+ overrides the
 * type, earlier versions go by the URL and the server's type), the media cache (`cache`: progressive http(s) only),
 * FairPlay (`drm`), its bitrate cap (`max-bitrate`), its forward buffer (`forward-buffer`) and its tracks (`tracks`).
 */
- (AVPlayerItem *)itemFor:(NSURL *)url entry:(AstryxAudioEntry *)entry
{
  NSDictionary *options = nil;
  BOOL hls = [entry.contentType isEqualToString:@"hls"] || [url.pathExtension.lowercaseString isEqualToString:@"m3u8"];
  if ([entry.contentType isEqualToString:@"hls"]) {
    if (@available(iOS 17.0, *)) options = @{AVURLAssetOverrideMIMETypeKey : @"application/vnd.apple.mpegurl"};
  }
  AVURLAsset *asset = entry.cache && !hls && entry.fairPlay == nil ? [AstryxMediaCache.shared assetForURL:url] : [AVURLAsset URLAssetWithURL:url options:options];
  [entry.fairPlay attachAsset:asset];
  AVPlayerItem *item = [AVPlayerItem playerItemWithAsset:asset];
  item.preferredPeakBitRate = entry.maxBitrate;
  item.preferredForwardBufferDuration = entry.forwardBuffer;
  __weak AstryxAudioWork *weakSelf = self;
  NSString *playerId = entry.playerId;
  entry.tracks = [[AstryxMediaTracks alloc] initWithItem:item
                                                 changed:^{
                                                   [weakSelf emitTracks:playerId];
                                                 }];
  return item;
}

static NSArray<AstryxAudioSeamTrack *> *AstryxAudioSeamTracks(NSArray<NSDictionary *> *rows)
{
  NSMutableArray<AstryxAudioSeamTrack *> *tracks = [NSMutableArray arrayWithCapacity:rows.count];
  for (NSDictionary *row in rows) [tracks addObject:[[AstryxAudioSeamTrack alloc] initWithTrackId:row[@"id"] label:row[@"label"] language:row[@"language"] selected:[row[@"selected"] boolValue]]];
  return tracks;
}

- (void)emitTracks:(NSString *)playerId
{
  AstryxMediaTracks *tracks = _entries[playerId].tracks;
  if (tracks == nil) return;
  NSDictionary *payload = [tracks payload];
  [_eventSink onTracks:playerId text:AstryxAudioSeamTracks(payload[@"text"]) audio:AstryxAudioSeamTracks(payload[@"audio"])];
}

- (void)selectTrack:(AstryxAudioSeamTrackRequest *)request
{
  [_entries[request.playerId].tracks selectKind:request.kind trackId:request.trackId];
}

- (void)setMaxBitrate:(AstryxAudioSeamBitrateRequest *)request
{
  AstryxAudioEntry *entry = _entries[request.playerId];
  if (entry == nil) return;
  entry.maxBitrate = MAX(0, request.bitrate);
  entry.player.currentItem.preferredPeakBitRate = entry.maxBitrate;
}

static AstryxAudioSeamCacheResult *AstryxCacheResult(NSString *status, NSString *reason, NSString *message)
{
  return [[AstryxAudioSeamCacheResult alloc] initWithStatus:status reason:reason message:message];
}

- (void)preload:(AstryxAudioSeamPreloadRequest *)request resolve:(void (^)(AstryxAudioSeamCacheResult *))resolve reject:(AstryxSeamReject)reject
{
  NSURL *url = [NSURL URLWithString:request.uri];
  NSString *scheme = url.scheme.lowercaseString;
  if (![_storageNamespace() isEqualToString:@"app"]) {
    resolve(AstryxCacheResult(@"error", @"not-allowed", @"The media cache is the app's; a namespaced runtime does not fill it"));
    return;
  }
  if (![scheme isEqualToString:@"https"] && ![scheme isEqualToString:@"http"]) {
    resolve(AstryxCacheResult(@"error", @"bad-source", @"preload takes an http(s) URL"));
    return;
  }
  [AstryxMediaCache.shared preloadURL:url
                                 done:^(NSError *error) {
                                   resolve(error == nil ? AstryxCacheResult(@"ok", @"", @"") : AstryxCacheResult(@"error", @"error", AstryxResultText(error.localizedDescription ?: @"")));
                                 }];
}

- (void)cacheInfo:(void (^)(AstryxAudioSeamCacheInfo *))resolve reject:(AstryxSeamReject)reject
{
  resolve([[AstryxAudioSeamCacheInfo alloc] initWithStatus:@"ok" reason:@"" message:@"" bytes:(double)AstryxMediaCache.shared.size]);
}

- (void)clearCache:(void (^)(AstryxAudioSeamCacheResult *))resolve reject:(AstryxSeamReject)reject
{
  if (![_storageNamespace() isEqualToString:@"app"]) {
    resolve(AstryxCacheResult(@"error", @"not-allowed", @"The media cache is the app's"));
    return;
  }
  [AstryxMediaCache.shared clear];
  resolve(AstryxCacheResult(@"ok", @"", @""));
}

- (void)setCacheLimit:(AstryxAudioSeamCacheLimitRequest *)request
{
  if ([_storageNamespace() isEqualToString:@"app"]) AstryxMediaCache.shared.limit = request.bytes > 0 ? (unsigned long long)request.bytes : 0;
}

- (void)play:(AstryxAudioSeamPlayerRequest *)request
{
  [self playEntry:_entries[request.playerId]];
}

- (void)pause:(AstryxAudioSeamPlayerRequest *)request
{
  AstryxAudioEntry *entry = _entries[request.playerId];
  if (entry == nil) return;
  entry.reason = @"";
  entry.wantsPlay = NO;
  [entry.player pause];
  [self emit:entry.playerId force:YES];
}

- (void)seek:(AstryxAudioSeamSeekRequest *)request
{
  [self seekEntry:_entries[request.playerId] to:request.position];
}

- (void)setRate:(AstryxAudioSeamRateRequest *)request
{
  [self setEntry:_entries[request.playerId] rate:request.rate];
}

- (void)setVolume:(AstryxAudioSeamVolumeRequest *)request
{
  AstryxAudioEntry *entry = _entries[request.playerId];
  if (entry == nil) return;
  entry.volume = AstryxMediaVolumeClamped(request.volume);
  [self applyControls:entry];
}

- (void)setMuted:(AstryxAudioSeamMutedRequest *)request
{
  AstryxAudioEntry *entry = _entries[request.playerId];
  if (entry == nil) return;
  entry.muted = request.isMuted;
  [self applyControls:entry];
}

- (void)setLooping:(AstryxAudioSeamLoopingRequest *)request
{
  AstryxAudioEntry *entry = _entries[request.playerId];
  if (entry == nil) return;
  entry.looping = request.isLooping;
  [self applyControls:entry];
}

- (void)close:(AstryxAudioSeamPlayerRequest *)request
{
  [self teardown:request.playerId];
}

#pragma mark - Players

- (void)playEntry:(nullable AstryxAudioEntry *)entry
{
  [self playEntry:entry claimNowPlaying:YES];
}

/**
 * `claim`: a play the person or a remote command asked for makes a `nowPlaying` player the current claim; a resume after
 * an interruption passes NO, so two runtimes resuming in dictionary order keep the claim order from before the call.
 */
- (void)playEntry:(nullable AstryxAudioEntry *)entry claimNowPlaying:(BOOL)claim
{
  if (entry == nil) return;
  NSError *error = nil;
  [[AVAudioSession sharedInstance] setActive:YES error:&error];
  if (error != nil) os_log_error(AstryxAudioLog(), "session active: %{public}@", error.localizedDescription);
  if (entry.ended) {
    [entry.player seekToTime:kCMTimeZero];
    entry.ended = NO;
  }
  entry.reason = @"";
  entry.failure = nil; // a new attempt after a mid-stream failure
  entry.hasPlayed = YES;
  entry.wantsPlay = YES;
  [entry.player playImmediatelyAtRate:(float)entry.rate];
  if (entry.nowPlaying && claim) {
    [AstryxAudioRegistry.shared claimNowPlaying:entry.playerId owner:self];
    AstryxAudioInstallRemoteCommands();
  }
  [self emit:entry.playerId force:YES];
}

- (void)seekEntry:(nullable AstryxAudioEntry *)entry to:(double)position
{
  if (entry == nil) return;
  entry.ended = NO;
  __weak AstryxAudioWork *weakSelf = self;
  NSString *playerId = entry.playerId;
  [entry.player seekToTime:CMTimeMakeWithSeconds(MAX(0, position), NSEC_PER_SEC)
           toleranceBefore:kCMTimeZero
            toleranceAfter:kCMTimeZero
         completionHandler:^(BOOL finished) {
           dispatch_async(dispatch_get_main_queue(), ^{
             [weakSelf emit:playerId force:YES];
           });
         }];
}

- (void)setEntry:(nullable AstryxAudioEntry *)entry rate:(double)rate
{
  if (entry == nil || rate <= 0) return;
  entry.rate = rate;
  if (entry.player.timeControlStatus != AVPlayerTimeControlStatusPaused) entry.player.rate = (float)rate;
  [self emit:entry.playerId force:YES];
}

/** Version 3: the entry's volume, mute and loop onto its player, then the state so JavaScript sees them at once. */
- (void)applyControls:(AstryxAudioEntry *)entry
{
  AstryxMediaApplyControls(entry.player, entry.volume, entry.muted, entry.looping);
  [self emit:entry.playerId force:YES];
}

- (void)teardown:(NSString *)playerId
{
  AstryxAudioEntry *entry = _entries[playerId];
  if (entry == nil) return;
  [entry.player pause];
  if (entry.timeObserver != nil) [entry.player removeTimeObserver:entry.timeObserver];
  [entry.player removeObserver:self forKeyPath:@"timeControlStatus" context:kAstryxAudioKVO];
  [entry.player.currentItem removeObserver:self forKeyPath:@"status" context:kAstryxAudioKVO];
  [_entries removeObjectForKey:playerId];
  AstryxAudioRegistry *registry = AstryxAudioRegistry.shared;
  [registry removePlayerForId:playerId owner:self];
  // The card goes to the claim that started last among those left (its module redraws it), or is cleared.
  if ([registry releaseNowPlaying:playerId owner:self] && registry.nowPlayingPlayerId == nil) MPNowPlayingInfoCenter.defaultCenter.nowPlayingInfo = nil;
  // The session is the process's: another runtime's open player keeps it active.
  if (registry.playerCount == 0) {
    [[AVAudioSession sharedInstance] setActive:NO withOptions:AVAudioSessionSetActiveOptionNotifyOthersOnDeactivation error:nil];
  }
}

- (nullable AstryxAudioEntry *)entryForItem:(AVPlayerItem *)item
{
  for (AstryxAudioEntry *entry in _entries.allValues) {
    if (entry.player.currentItem == item) return entry;
  }
  return nil;
}

- (void)observeValueForKeyPath:(NSString *)keyPath ofObject:(id)object change:(NSDictionary *)change context:(void *)context
{
  if (context != kAstryxAudioKVO) {
    [super observeValueForKeyPath:keyPath ofObject:object change:change context:context];
    return;
  }
  dispatch_async(dispatch_get_main_queue(), ^{
    for (AstryxAudioEntry *entry in self->_entries.allValues) {
      if (entry.player == object || entry.player.currentItem == object) [self emit:entry.playerId force:NO];
    }
  });
}

#pragma mark - State

- (NSString *)statusOf:(AstryxAudioEntry *)entry
{
  AVPlayerItem *item = entry.player.currentItem;
  if (item.status == AVPlayerItemStatusFailed || entry.failure != nil) return @"error";
  if (entry.ended) return @"ended";
  switch (entry.player.timeControlStatus) {
    case AVPlayerTimeControlStatusPlaying:
      return @"playing";
    case AVPlayerTimeControlStatusWaitingToPlayAtSpecifiedRate:
      return @"loading";
    case AVPlayerTimeControlStatusPaused:
    default:
      if (item.status != AVPlayerItemStatusReadyToPlay) return @"loading";
      return entry.hasPlayed ? @"paused" : @"ready";
  }
}

- (double)bufferedOf:(AVPlayerItem *)item
{
  double end = 0;
  for (NSValue *value in item.loadedTimeRanges) {
    CMTimeRange range = value.CMTimeRangeValue;
    end = MAX(end, AstryxSeconds(CMTimeRangeGetEnd(range)));
  }
  return end;
}

- (void)emit:(NSString *)playerId force:(BOOL)force
{
  AstryxAudioEntry *entry = _entries[playerId];
  if (entry == nil) return;
  AVPlayerItem *item = entry.player.currentItem;
  NSString *status = [self statusOf:entry];
  double position = AstryxSeconds(entry.player.currentTime);
  double duration = AstryxSeconds(item.duration);
  NSString *message = item.status == AVPlayerItemStatusFailed ? (AstryxResultText(item.error.localizedDescription ?: @"")) : (entry.failure ?: @"");
  NSString *key = [NSString stringWithFormat:@"%@|%.2f|%.2f|%.2f|%@|%.3f|%d|%d|%ld|%lu|%d", status, position, duration, entry.rate, entry.reason, entry.volume, entry.muted, entry.looping, (long)entry.index, (unsigned long)entry.queue.count, entry.repeatAll];
  if (!force && [key isEqualToString:entry.lastSent]) return;
  entry.lastSent = key;
  // Version 3's volume, mute and loop ride every event (a version-2 JavaScript ignores the three).
  [_eventSink onState:playerId
               status:status
             position:position
             duration:duration
             buffered:[self bufferedOf:item]
                 rate:entry.rate
               reason:entry.reason ?: @""
              message:message
               volume:@(entry.volume)
              isMuted:@(entry.muted)
            isLooping:@(entry.looping)
                index:@(entry.index)
          queueLength:@(entry.queue.count)
           repeatMode:AstryxAudioRepeatMode(entry.looping, entry.repeatAll)];
  if ([AstryxAudioRegistry.shared isNowPlaying:playerId owner:self]) {
    // On changes only (status, duration, rate, artwork) and forced emits: the elapsed time with the rate lets the
    // system extrapolate, so 4 rewrites a second while playing are not needed.
    NSString *shown = [NSString stringWithFormat:@"%@|%.2f|%.2f|%p|%ld", status, duration, entry.rate, entry.artwork, (long)entry.index];
    if (force || ![shown isEqualToString:entry.nowPlayingKey]) {
      entry.nowPlayingKey = shown;
      [self updateNowPlaying:entry status:status position:position duration:duration];
    }
  }
}

#pragma mark - Session and system events

- (void)configureSession
{
  if (_sessionConfigured && _sessionGeneration == gAstryxAudioModeGeneration) return;
  AVAudioSessionCategory category = nil;
  AVAudioSessionCategoryOptions options = 0;
  AstryxAudioSessionFor(gAstryxAudioMode, &category, &options);
  NSError *error = nil;
  [[AVAudioSession sharedInstance] setCategory:category mode:AVAudioSessionModeDefault options:options error:&error];
  if (error != nil) os_log_error(AstryxAudioLog(), "session category: %{public}@", error.localizedDescription);
  _sessionConfigured = error == nil;
  _sessionGeneration = gAstryxAudioModeGeneration;
}

- (void)onInterruption:(NSNotification *)notification
{
  NSUInteger type = [notification.userInfo[AVAudioSessionInterruptionTypeKey] unsignedIntegerValue];
  NSUInteger options = [notification.userInfo[AVAudioSessionInterruptionOptionKey] unsignedIntegerValue];
  dispatch_async(dispatch_get_main_queue(), ^{
    BOOL began = type == AVAudioSessionInterruptionTypeBegan;
    [self->_eventSink onSession:@"interruption" phase:began ? @"began" : @"ended" shouldResume:!began && (options & AVAudioSessionInterruptionOptionShouldResume) != 0 reason:@"" outputKind:@"" outputName:@""];
    for (AstryxAudioEntry *entry in self->_entries.allValues) {
      if (type == AVAudioSessionInterruptionTypeBegan) {
        // The system has usually paused the player already when this arrives (Apple: playback is paused and the session
        // deactivated), so what was asked for counts, not the player's rate.
        BOOL wasPlaying = entry.wantsPlay || entry.player.timeControlStatus != AVPlayerTimeControlStatusPaused;
        if (!wasPlaying) continue;
        entry.resumeAfterInterruption = YES;
        entry.wantsPlay = NO;
        entry.reason = @"interruption";
        [entry.player pause];
        [self emit:entry.playerId force:YES];
      } else if (entry.resumeAfterInterruption) {
        entry.resumeAfterInterruption = NO;
        if ((options & AVAudioSessionInterruptionOptionShouldResume) && entry.resumesAfterInterruption) [self playEntry:entry claimNowPlaying:NO];
      }
    }
  });
}

- (void)onRouteChange:(NSNotification *)notification
{
  NSUInteger reason = [notification.userInfo[AVAudioSessionRouteChangeReasonKey] unsignedIntegerValue];
  // A category change (this module's own mode, a recording) is not a route the app needs to hear about.
  NSString *said = reason == AVAudioSessionRouteChangeReasonNewDeviceAvailable     ? @"device-available"
                   : reason == AVAudioSessionRouteChangeReasonOldDeviceUnavailable ? @"device-unavailable"
                   : reason == AVAudioSessionRouteChangeReasonOverride || reason == AVAudioSessionRouteChangeReasonNoSuitableRouteForCategory || reason == AVAudioSessionRouteChangeReasonWakeFromSleep ? @"other"
                                                                                    : nil;
  if (said == nil) return;
  dispatch_async(dispatch_get_main_queue(), ^{
    AstryxAudioSeamOutputResult *output = AstryxAudioCurrentOutput();
    [self->_eventSink onSession:@"route" phase:@"" shouldResume:NO reason:said outputKind:output.kind outputName:output.name];
    if (reason != AVAudioSessionRouteChangeReasonOldDeviceUnavailable) return;
    for (AstryxAudioEntry *entry in self->_entries.allValues) {
      if (!entry.hasPlayed || [[self statusOf:entry] isEqualToString:@"ended"]) continue;
      if (entry.player.rate == 0 && entry.player.timeControlStatus == AVPlayerTimeControlStatusPaused && ![entry.lastSent hasPrefix:@"playing"]) continue;
      entry.reason = @"route";
      entry.wantsPlay = NO;
      [entry.player pause];
      [self emit:entry.playerId force:YES];
    }
  });
}

/**
 * The media server restarted: every AVFoundation object this runtime held is dead. The session policy is applied again
 * and each player is rebuilt from its open request, paused where it was (Apple's guidance), then the app hears it.
 */
- (void)onMediaServicesReset:(NSNotification *)notification
{
  dispatch_async(dispatch_get_main_queue(), ^{
    self->_sessionConfigured = NO;
    for (AstryxAudioEntry *entry in self->_entries.allValues.copy) {
      AstryxAudioSeamOpenRequest *request = entry.openRequest;
      double position = AstryxSeconds(entry.player.currentTime);
      NSInteger index = entry.index;
      NSArray<AstryxAudioSeamQueueItem *> *queue = entry.queue;
      if (request == nil) continue;
      __weak AstryxAudioWork *weakSelf = self;
      [self open:request
          resolve:^(AstryxAudioSeamResult *result) {
            AstryxAudioWork *strongSelf = weakSelf;
            AstryxAudioEntry *rebuilt = strongSelf != nil ? strongSelf->_entries[request.playerId] : nil;
            if (!result.ok || rebuilt == nil) return;
            rebuilt.queue = queue;
            if (index != rebuilt.index && index < (NSInteger)queue.count) {
              [strongSelf loadIndex:index forEntry:rebuilt position:position];
            } else if (position > 0) {
              [strongSelf seekEntry:rebuilt to:position];
            }
          }
           reject:^(NSString *code, NSString *message) {
           }];
    }
    [self->_eventSink onSession:@"media-services-reset" phase:@"" shouldResume:NO reason:@"" outputKind:@"" outputName:@""];
  });
}

- (void)onEnterBackground:(NSNotification *)notification
{
  BOOL hostAllows = [self isBackgroundAvailable];
  for (AstryxAudioEntry *entry in _entries.allValues) {
    if (entry.player.timeControlStatus == AVPlayerTimeControlStatusPaused) continue;
    if (entry.background && hostAllows) continue;
    // Picture in picture keeps a video playing outside the app.
    if ([AstryxAudioRegistry.shared isPictureInPicture:entry.playerId]) continue;
    entry.reason = @"background";
    entry.wantsPlay = NO;
    [entry.player pause];
    [self emit:entry.playerId force:YES];
  }
}

/** A failure after the item was ready (the network, a decoder): `error` with its text (redacted) until the next play. */
- (void)onItemFailedToEnd:(NSNotification *)notification
{
  AVPlayerItem *item = notification.object;
  NSError *error = notification.userInfo[AVPlayerItemFailedToPlayToEndTimeErrorKey];
  NSString *text = AstryxResultText(error.localizedDescription ?: @"Playback failed");
  dispatch_async(dispatch_get_main_queue(), ^{
    AstryxAudioEntry *entry = [self entryForItem:item];
    if (entry == nil) return;
    entry.failure = text.length > 0 ? text : @"Playback failed";
    entry.wantsPlay = NO;
    [self emit:entry.playerId force:YES];
  });
}

/** A stall: JavaScript sees the buffering at once (status `loading` while the player waits). */
- (void)onItemStalled:(NSNotification *)notification
{
  AVPlayerItem *item = notification.object;
  dispatch_async(dispatch_get_main_queue(), ^{
    AstryxAudioEntry *entry = [self entryForItem:item];
    if (entry != nil) [self emit:entry.playerId force:YES];
  });
}

- (void)onItemEnded:(NSNotification *)notification
{
  AVPlayerItem *item = notification.object;
  dispatch_async(dispatch_get_main_queue(), ^{
    AstryxAudioEntry *entry = [self entryForItem:item];
    if (entry == nil) return;
    if (entry.looping) {
      // Version 3: back to the start and on. The action at the item's end is none (AstryxMediaApplyControls), so the
      // player keeps its rate across the seek; a player the system paused meanwhile is started again only if playing
      // was still asked for. `ended` is never set: a looping player reports `playing` through the wrap.
      NSString *playerId = entry.playerId;
      __weak AstryxAudioWork *weakSelf = self;
      [entry.player seekToTime:kCMTimeZero
               toleranceBefore:kCMTimeZero
                toleranceAfter:kCMTimeZero
             completionHandler:^(BOOL finished) {
               dispatch_async(dispatch_get_main_queue(), ^{
                 AstryxAudioWork *strongSelf = weakSelf;
                 AstryxAudioEntry *looped = strongSelf ? strongSelf->_entries[playerId] : nil;
                 if (looped == nil) return;
                 if (looped.wantsPlay && looped.player.timeControlStatus == AVPlayerTimeControlStatusPaused) [looped.player playImmediatelyAtRate:(float)looped.rate];
                 [strongSelf emit:playerId force:YES];
               });
             }];
      return;
    }
    // Feature `queue`: on to the next item (the first again with repeat-all), playing on.
    if (entry.index + 1 < (NSInteger)entry.queue.count || (entry.repeatAll && entry.queue.count > 0)) {
      [self nextOf:entry];
      return;
    }
    entry.ended = YES;
    entry.wantsPlay = NO;
    [self emit:entry.playerId force:YES];
  });
}

#pragma mark - Now Playing and remote commands

/** `data` decoded as a thumbnail at most 1024 px on its long side (transform applied), or nil when it is no image. */
static UIImage *_Nullable AstryxArtworkThumbnail(NSData *_Nullable data)
{
  if (data.length == 0) return nil;
  CGImageSourceRef source = CGImageSourceCreateWithData((__bridge CFDataRef)data, NULL);
  if (source == NULL) return nil;
  NSDictionary *options = @{
    (id)kCGImageSourceCreateThumbnailFromImageAlways : @YES,
    (id)kCGImageSourceCreateThumbnailWithTransform : @YES,
    (id)kCGImageSourceThumbnailMaxPixelSize : @1024,
  };
  CGImageRef thumbnail = CGImageSourceCreateThumbnailAtIndex(source, 0, (__bridge CFDictionaryRef)options);
  CFRelease(source);
  if (thumbnail == NULL) return nil;
  UIImage *image = [UIImage imageWithCGImage:thumbnail];
  CGImageRelease(thumbnail);
  return image;
}

/**
 * The lock screen's artwork: fetched through the calling runtime's own networking (a namespaced runtime's session, cookie
 * jar and identity — never the app's shared jar), and a project's `file://` artwork only from files it may read; a
 * refused image is skipped, never failing the open. Any size is taken: it is decoded as a
 * thumbnail at most 1024 px on its long side (ImageIO), so memory is bounded structurally, never by refusing a file.
 */
- (void)loadArtwork:(NSString *)uri forPlayer:(NSString *)playerId namespace:(NSString *)ns
{
  NSURL *url = [NSURL URLWithString:uri];
  if (url == nil) return;
  BOOL project = ![ns isEqualToString:@"app"];
  if (url.isFileURL && project && !AstryxNamespaceMayReadFile(ns, url)) {
    os_log_info(AstryxAudioLog(), "artwork skipped: a namespaced runtime shows only its own files");
    return;
  }
  NSURLSession *session = AstryxSessionForNamespace(project ? ns : @"app");
  __weak AstryxAudioWork *weakSelf = self;
  [[session dataTaskWithURL:url
                             completionHandler:^(NSData *data, NSURLResponse *response, NSError *error) {
                               UIImage *image = AstryxArtworkThumbnail(data);
                               if (image == nil) return;
                               dispatch_async(dispatch_get_main_queue(), ^{
                                 AstryxAudioWork *strongSelf = weakSelf;
                                 if (strongSelf == nil) return;
                                 AstryxAudioEntry *entry = strongSelf->_entries[playerId];
                                 if (entry == nil || ![entry.artworkUri isEqualToString:uri]) return;
                                 entry.artwork = image;
                                 [strongSelf emit:playerId force:YES];
                               });
                             }] resume];
}

- (void)updateNowPlaying:(AstryxAudioEntry *)entry status:(NSString *)status position:(double)position duration:(double)duration
{
  NSMutableDictionary *info = [NSMutableDictionary new];
  if (entry.title.length > 0) info[MPMediaItemPropertyTitle] = entry.title;
  if (entry.artist.length > 0) info[MPMediaItemPropertyArtist] = entry.artist;
  if (entry.album.length > 0) info[MPMediaItemPropertyAlbumTitle] = entry.album;
  if (duration > 0) info[MPMediaItemPropertyPlaybackDuration] = @(duration);
  info[MPNowPlayingInfoPropertyElapsedPlaybackTime] = @(position);
  info[MPNowPlayingInfoPropertyPlaybackRate] = @([status isEqualToString:@"playing"] ? entry.rate : 0.0);
  info[MPNowPlayingInfoPropertyDefaultPlaybackRate] = @(entry.rate);
  info[MPNowPlayingInfoPropertyMediaType] = @(entry.video ? MPNowPlayingInfoMediaTypeVideo : MPNowPlayingInfoMediaTypeAudio);
  info[MPNowPlayingInfoPropertyPlaybackQueueIndex] = @(entry.index);
  info[MPNowPlayingInfoPropertyPlaybackQueueCount] = @(entry.queue.count);
  if (entry.artwork != nil) {
    UIImage *image = entry.artwork;
    info[MPMediaItemPropertyArtwork] = [[MPMediaItemArtwork alloc] initWithBoundsSize:image.size
                                                                       requestHandler:^UIImage *(CGSize size) {
                                                                         return image;
                                                                       }];
  }
  MPNowPlayingInfoCenter.defaultCenter.nowPlayingInfo = info;
  MPRemoteCommandCenter *commands = MPRemoteCommandCenter.sharedCommandCenter;
  commands.skipForwardCommand.preferredIntervals = @[ @(entry.skipInterval) ];
  commands.skipBackwardCommand.preferredIntervals = @[ @(entry.skipInterval) ];
  // Feature `queue`: the card shows ±skip or previous / next track for the player that holds it.
  BOOL track = AstryxAudioTrackControls(entry.remoteControls, entry.queue.count);
  commands.skipForwardCommand.enabled = !track;
  commands.skipBackwardCommand.enabled = !track;
  commands.nextTrackCommand.enabled = track;
  commands.previousTrackCommand.enabled = track;
}

- (void)astryxNowPlayingResumed:(NSString *)playerId
{
  [self emit:playerId force:YES];
}

- (BOOL)astryxRemoteCommand:(AstryxAudioRemoteCommand)command value:(double)value player:(NSString *)playerId
{
  AstryxAudioEntry *entry = _entries[playerId];
  if (entry == nil) return NO;
  switch (command) {
    case AstryxAudioRemoteCommandPlay:
      [self playEntry:entry];
      return YES;
    case AstryxAudioRemoteCommandPause:
      [self remotePause:entry];
      return YES;
    case AstryxAudioRemoteCommandTogglePlayPause:
      if (entry.player.timeControlStatus == AVPlayerTimeControlStatusPaused) {
        [self playEntry:entry];
      } else {
        [self remotePause:entry];
      }
      return YES;
    case AstryxAudioRemoteCommandSkipForward: {
      double duration = AstryxSeconds(entry.player.currentItem.duration);
      double target = AstryxSeconds(entry.player.currentTime) + value;
      [self seekEntry:entry to:duration > 0 ? MIN(target, duration) : target];
      return YES;
    }
    case AstryxAudioRemoteCommandSkipBackward:
      [self seekEntry:entry to:MAX(0, AstryxSeconds(entry.player.currentTime) - value)];
      return YES;
    case AstryxAudioRemoteCommandChangePosition:
      [self seekEntry:entry to:value];
      return YES;
    case AstryxAudioRemoteCommandChangeRate:
      [self setEntry:entry rate:value];
      return YES;
    case AstryxAudioRemoteCommandNextTrack:
      [self nextOf:entry];
      return YES;
    case AstryxAudioRemoteCommandPreviousTrack:
      [self previousOf:entry];
      return YES;
  }
  return NO;
}

- (void)remotePause:(AstryxAudioEntry *)entry
{
  entry.reason = @"remote";
  entry.wantsPlay = NO;
  [entry.player pause];
  [self emit:entry.playerId force:YES];
}

/**
 * The remote-command targets, once per process: each dispatches through the registry to the module that owns the
 * current Now Playing claim, so no module instance is a target and a runtime's invalidation removes nothing.
 */
static void AstryxAudioInstallRemoteCommands(void)
{
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    MPRemoteCommandCenter *commands = MPRemoteCommandCenter.sharedCommandCenter;
    MPRemoteCommandHandlerStatus (^dispatch)(AstryxAudioRemoteCommand, double) = ^MPRemoteCommandHandlerStatus(AstryxAudioRemoteCommand command, double value) {
      return [AstryxAudioRegistry.shared dispatchRemoteCommand:command value:value] ? MPRemoteCommandHandlerStatusSuccess : MPRemoteCommandHandlerStatusNoSuchContent;
    };
    [commands.playCommand addTargetWithHandler:^MPRemoteCommandHandlerStatus(MPRemoteCommandEvent *event) {
      return dispatch(AstryxAudioRemoteCommandPlay, 0);
    }];
    [commands.pauseCommand addTargetWithHandler:^MPRemoteCommandHandlerStatus(MPRemoteCommandEvent *event) {
      return dispatch(AstryxAudioRemoteCommandPause, 0);
    }];
    [commands.togglePlayPauseCommand addTargetWithHandler:^MPRemoteCommandHandlerStatus(MPRemoteCommandEvent *event) {
      return dispatch(AstryxAudioRemoteCommandTogglePlayPause, 0);
    }];
    [commands.skipForwardCommand addTargetWithHandler:^MPRemoteCommandHandlerStatus(MPRemoteCommandEvent *event) {
      double interval = [event isKindOfClass:[MPSkipIntervalCommandEvent class]] ? ((MPSkipIntervalCommandEvent *)event).interval : 15;
      return dispatch(AstryxAudioRemoteCommandSkipForward, interval);
    }];
    [commands.skipBackwardCommand addTargetWithHandler:^MPRemoteCommandHandlerStatus(MPRemoteCommandEvent *event) {
      double interval = [event isKindOfClass:[MPSkipIntervalCommandEvent class]] ? ((MPSkipIntervalCommandEvent *)event).interval : 15;
      return dispatch(AstryxAudioRemoteCommandSkipBackward, interval);
    }];
    [commands.changePlaybackPositionCommand addTargetWithHandler:^MPRemoteCommandHandlerStatus(MPRemoteCommandEvent *event) {
      if (![event isKindOfClass:[MPChangePlaybackPositionCommandEvent class]]) return MPRemoteCommandHandlerStatusCommandFailed;
      return dispatch(AstryxAudioRemoteCommandChangePosition, ((MPChangePlaybackPositionCommandEvent *)event).positionTime);
    }];
    commands.changePlaybackRateCommand.supportedPlaybackRates = @[ @0.75, @1, @1.25, @1.5, @2 ];
    [commands.changePlaybackRateCommand addTargetWithHandler:^MPRemoteCommandHandlerStatus(MPRemoteCommandEvent *event) {
      if (![event isKindOfClass:[MPChangePlaybackRateCommandEvent class]]) return MPRemoteCommandHandlerStatusCommandFailed;
      return dispatch(AstryxAudioRemoteCommandChangeRate, ((MPChangePlaybackRateCommandEvent *)event).playbackRate);
    }];
    // Previous / next move through the claim's queue; each card update enables them or the ±skip buttons.
    [commands.nextTrackCommand addTargetWithHandler:^MPRemoteCommandHandlerStatus(MPRemoteCommandEvent *event) {
      return dispatch(AstryxAudioRemoteCommandNextTrack, 0);
    }];
    [commands.previousTrackCommand addTargetWithHandler:^MPRemoteCommandHandlerStatus(MPRemoteCommandEvent *event) {
      return dispatch(AstryxAudioRemoteCommandPreviousTrack, 0);
    }];
    commands.nextTrackCommand.enabled = NO;
    commands.previousTrackCommand.enabled = NO;
  });
}

@end
